import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, posix, resolve } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';

type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
type DecorationKind = 'miniblock' | 'mob_head' | 'hermit';
type TradePool = 'blocks' | 'hermits';

interface JsonObject {
  [key: string]: JsonValue;
}

interface Decoration {
  id: string;
  kind: DecorationKind;
  name: string;
  texture: string;
  source: string;
}

interface Recipe {
  id: string;
  ingredient: string;
  count: number | undefined;
}

interface Trade {
  id: string;
  wants: { item: string; quantity: number }[];
  count: number;
  maxUses: number;
}

interface ArchiveSource {
  archiveSha256: string;
  packs: { name: string; sha256: string }[];
}

interface ImportedArchive {
  catalog: Decoration[];
  crafting: Recipe[];
  trades: Record<TradePool, Trade[]>;
  mobLoot: Record<string, JsonValue>;
  nestedLoot: Record<string, JsonValue>;
  source: ArchiveSource;
}

export const root = fileURLToPath(new URL('../', import.meta.url));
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
  const entries = new Map<string, Decoration>();
  const crafting: Recipe[] = [];
  const trades: Record<TradePool, Trade[]> = { blocks: [], hermits: [] };
  const mobLoot: Record<string, JsonValue> = {};
  const nestedLoot: Record<string, JsonValue> = {};
  const packs: ArchiveSource['packs'] = [];

  function add(
    kind: DecorationKind,
    name: JsonValue | undefined,
    texture: string | undefined,
    source: string,
  ): string {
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

    if (!existing) {
      entries.set(id, { id, kind, name, texture, source });
    }

    return id;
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
        const id = add(
          'miniblock',
          components?.['minecraft:item_name'],
          componentTexture(components),
          file,
        );

        crafting.push({
          id,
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

        const table: JsonValue = JSON.parse(strFromU8(content));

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
        const id = add(kind, itemName, skinTexture(texture[1]), file);

        trades[pool].push({
          id,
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

  if (
    packs.length !== 4
    || !crafting.length
    || !Object.keys(mobLoot).length
    || !trades.blocks.length
    || !trades.hermits.length
  ) {
    throw new Error(
      'Expected Mini Blocks, More Mob Heads, Wandering Trades, '
      + 'and Hermit Edition in the VT archive',
    );
  }

  return {
    catalog: [...entries.values()].sort((a, b) => a.id.localeCompare(b.id)),
    crafting: crafting.sort((a, b) => a.id.localeCompare(b.id)),
    trades,
    mobLoot,
    nestedLoot,
    source: { archiveSha256: digest(bytes), packs },
  };
}

async function main(): Promise<void> {
  const archive = argv[2];

  if (!archive) {
    throw new Error('Usage: yarn import:vt <VanillaTweaks_UNZIP_ME.zip>');
  }

  const imported = importArchive(await readFile(archive));

  await mkdir(join(root, 'data', 'upstream'), { recursive: true });

  for (const [file, value] of Object.entries({
    'catalog.json': imported.catalog,
    'crafting.json': imported.crafting,
    'trades.json': imported.trades,
    'upstream/mob-loot.java.json': imported.mobLoot,
    'upstream/mob-loot-tables.java.json': imported.nestedLoot,
    'upstream/vanilla-tweaks.json': imported.source,
  })) {
    await writeFile(join(root, 'data', file), `${JSON.stringify(value, null, 2)}\n`);
  }

  console.info(JSON.stringify({
    entries: imported.catalog.length,
    crafting: imported.crafting.length,
    blockTrades: imported.trades.blocks.length,
    hermitTrades: imported.trades.hermits.length,
    mobTables: Object.keys(imported.mobLoot).length,
  }));
}

if (argv[1] && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
