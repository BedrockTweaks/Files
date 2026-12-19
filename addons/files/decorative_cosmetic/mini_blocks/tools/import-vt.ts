import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import type { Decoration } from '../packs/mini_blocks_bp/lib/catalog.ts';
import type { ContentKind } from '../packs/mini_blocks_bp/lib/identifiers.ts';
import type { JavaLootSource, JavaLootTable } from './loot/head-drops.ts';

type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
type TradePool = 'blocks' | 'hermits';

interface JsonObject {
  [key: string]: JsonValue;
}

export interface SourceEntry extends Omit<Decoration, 'textureSize'> {
  texture: string;
  source: string;
}

interface ArchiveSource {
  archiveSha256: string;
  packs: { name: string; sha256: string }[];
}

export interface ImportedArchive {
  catalog: { source: ArchiveSource; entries: SourceEntry[] };
  loot: JavaLootSource;
}

const digest = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');
const tradeCommand
  = /^data modify storage wandering_trades:catalog (blocks|hermits) append value (.+)$/;

export function slug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function jsonObject(value: JsonValue | undefined): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
}

function skinTexture(encoded: string): string {
  const decoded: JsonValue = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  const textures = jsonObject(jsonObject(decoded)?.textures);
  const skin = jsonObject(textures?.SKIN)?.url;

  if (typeof skin !== 'string') {
    throw new Error('Missing skin URL in head profile');
  }

  const url = new URL(skin);

  // Pack sources retain only the hash from the Minecraft texture service.
  if (
    url.hostname !== 'textures.minecraft.net'
    || !/^\/texture\/[a-f0-9]+$/.test(url.pathname)
  ) {
    throw new Error(`Unexpected skin URL: ${url}`);
  }

  return url.pathname.slice('/texture/'.length);
}

function componentTexture(components: JsonObject | undefined): string | undefined {
  const profile = jsonObject(components?.['minecraft:profile']);
  const properties = profile?.properties;

  if (!Array.isArray(properties)) {
    return undefined;
  }

  const texture = properties.find(property => jsonObject(property)?.name === 'textures');
  const encoded = jsonObject(texture)?.value;

  return typeof encoded === 'string' && encoded ? skinTexture(encoded) : undefined;
}

function visit(value: JsonValue, callback: (entry: JsonObject) => void): void {
  if (!value || typeof value !== 'object') {
    return;
  }

  if (!Array.isArray(value)) {
    callback(value);
  }

  for (const child of Object.values(value)) {
    visit(child, callback);
  }
}

function sortedEntries<Value>(files: Record<string, Value>): [string, Value][] {
  return Object.entries(files).sort(([a], [b]) => a.localeCompare(b));
}

export function importArchive(bytes: Uint8Array): ImportedArchive {
  const outer = unzipSync(bytes);
  const entries = new Map<string, SourceEntry>();
  const offerCounts = { blocks: 0, hermits: 0 };
  const mobLoot: JavaLootSource['entities'] = {};
  const nestedLoot: JavaLootSource['referencedTables'] = {};
  const packs: ArchiveSource['packs'] = [];

  function add(
    kind: ContentKind,
    itemName: JsonValue | undefined,
    texture: string | undefined,
    source: string,
  ): SourceEntry {
    const name = typeof itemName === 'string' ? itemName : jsonObject(itemName)?.fallback;

    if (typeof name !== 'string' || !texture) {
      throw new Error(`Missing head definition: ${source}`);
    }

    let id = kind === 'hermit' ? `hermit_${slug(name)}` : slug(name);
    const previous = entries.get(id);

    // Keep separate IDs when entries share a name but use different textures.
    if (previous && previous.texture !== texture) {
      id += `_${texture.slice(0, 12)}`;
    }

    const existing = entries.get(id);

    if (existing && existing.texture !== texture) {
      throw new Error(`Conflicting texture for ${id}: ${source}`);
    }

    const entry = existing ?? { id, kind, name, texture, source };

    entries.set(id, entry);

    return entry;
  }

  for (const [archiveName, archiveBytes] of sortedEntries(outer)) {
    if (!archiveName.endsWith('.zip')) {
      continue;
    }

    const files = unzipSync(archiveBytes);

    packs.push({ name: archiveName, sha256: digest(archiveBytes) });

    if (archiveName.startsWith('mini blocks ')) {
      for (const [file, content] of sortedEntries(files)) {
        if (!/^data\/mini_blocks\/recipe\/[^/]+\.json$/.test(file)) {
          continue;
        }

        const input: JsonValue = JSON.parse(strFromU8(content));
        const recipe = jsonObject(input);
        const result = jsonObject(recipe?.result);

        if (
          recipe?.type !== 'minecraft:stonecutting'
          || typeof recipe.ingredient !== 'string'
          || !result
        ) {
          throw new Error(`Unsupported recipe: ${file}`);
        }

        const components = jsonObject(result.components);
        const entry = add(
          'miniblock',
          components?.['minecraft:item_name'],
          componentTexture(components),
          file,
        );

        if (entry.recipes?.some(item => item.ingredient === recipe.ingredient)) {
          throw new Error(`Duplicate recipe ingredient for ${entry.id}: ${file}`);
        }

        (entry.recipes ??= []).push({
          ingredient: recipe.ingredient,
          count: typeof result.count === 'number' ? result.count : undefined,
        });
      }
    } else if (archiveName.startsWith('more mob heads ')) {
      const prefix = 'data/more_mob_heads/loot_table/';
      const visited = new Set<string>();

      function importTable(path: string, root: boolean): void {
        const file = prefix + path + '.json';

        if (visited.has(file)) {
          return;
        }

        visited.add(file);
        const content = files[file];

        if (!content) {
          throw new Error(`Missing referenced loot table: ${file}`);
        }

        const table: JavaLootTable & JsonObject = JSON.parse(strFromU8(content));

        if (!Array.isArray(table?.pools)) {
          throw new Error(`Missing loot pools: ${file}`);
        }

        if (root) {
          mobLoot[posix.basename(path)] = table;
        } else {
          nestedLoot['more_mob_heads:' + path] = table;
        }

        visit(table, (value) => {
          const components = jsonObject(value.components);

          if (
            typeof value.type === 'string'
            && value.type.replace('minecraft:', '') === 'loot_table'
            && typeof value.value === 'string'
            && value.value.startsWith('more_mob_heads:')
          ) {
            importTable(value.value.slice('more_mob_heads:'.length), false);
          }

          if (components?.['minecraft:profile']) {
            add(
              'mob_head',
              components['minecraft:item_name'],
              componentTexture(components),
              file,
            );
          }
        });
      }

      for (const [file] of sortedEntries(files)) {
        if (/^data\/more_mob_heads\/loot_table\/entities\/[^/]+\.json$/.test(file)) {
          importTable(file.slice(prefix.length, -5), true);
        }
      }
    } else if (archiveName.startsWith('wandering trades ')) {
      const hermitEdition = archiveName.startsWith('wandering trades hermit edition ');
      const file = 'data/wandering_trades/function/catalog.mcfunction';
      const text = strFromU8(files[file]);

      // Read the storage commands as data. Hermit Edition repeats the Mini Block pool.
      for (const line of text.split(/\r?\n/)) {
        const match = tradeCommand.exec(line);

        if (!match) {
          continue;
        }

        const pool: TradePool = match[1] === 'blocks' ? 'blocks' : 'hermits';
        const offer = match[2];

        if (hermitEdition && pool === 'blocks') {
          continue;
        }

        const name = /"minecraft:item_name":("(?:[^"\\]|\\.)*")/.exec(offer);
        const texture = /\{name:"textures",value:"([A-Za-z0-9+/=]+)"\}/.exec(offer);
        const buys = [...offer.matchAll(
          /buy(?:B)?:\{id:"(minecraft:[a-z0-9_]+)"(?:,count:(\d+))?\}/g,
        )];
        const count = /sell:\{id:"minecraft:player_head",count:(\d+)/.exec(offer);
        const maxUses = /maxUses:(\d+)/.exec(offer);

        if (!name || !texture || !buys.length || !count || !maxUses) {
          throw new Error(`Unsupported trade: ${line}`);
        }

        const itemName: JsonValue = JSON.parse(name[1]);
        const kind = pool === 'blocks' ? 'miniblock' : 'hermit';
        const entry = add(kind, itemName, skinTexture(texture[1]), file);

        (entry.offers ??= []).push({
          order: offerCounts[pool]++,
          wants: buys.map(([, item, quantity]) => ({
            item,
            quantity: Number(quantity ?? 1),
          })),
          count: Number(count[1]),
          maxUses: Number(maxUses[1]),
        });
      }
    }
  }

  const catalogEntries = [...entries.values()].sort((a, b) => a.id.localeCompare(b.id));

  for (const entry of catalogEntries) {
    // Keep the unwaxed copper recipe first to preserve its primary recipe ID.
    entry.recipes?.sort((a, b) => {
      const aWaxed = Number(a.ingredient.startsWith('minecraft:waxed_'));
      const bWaxed = Number(b.ingredient.startsWith('minecraft:waxed_'));

      return aWaxed - bWaxed || a.ingredient.localeCompare(b.ingredient);
    });
  }

  if (
    packs.length !== 4
    || !catalogEntries.some(entry => entry.recipes?.length)
    || !Object.keys(mobLoot).length
    || !offerCounts.blocks
    || !offerCounts.hermits
  ) {
    throw new Error(
      'Expected Mini Blocks, More Mob Heads, Wandering Trades, '
      + 'and Hermit Edition in the VT archive',
    );
  }

  return {
    catalog: { source: { archiveSha256: digest(bytes), packs }, entries: catalogEntries },
    loot: { entities: mobLoot, referencedTables: nestedLoot },
  };
}
