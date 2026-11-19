import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';

export const root = fileURLToPath(new URL('../', import.meta.url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function skin(components) {
  const profile = components?.['minecraft:profile'];
  const encoded = profile?.properties?.find(property => property.name === 'textures')?.value;
  if (!encoded) return;
  const decoded = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  const url = new URL(decoded.textures.SKIN.url);
  if (url.hostname !== 'textures.minecraft.net' || !/^\/texture\/[a-f0-9]+$/.test(url.pathname)) {
    throw new Error(`Unexpected skin URL: ${url}`);
  }
  return url.pathname.split('/').at(-1);
}

function visit(value, callback) {
  if (!value || typeof value !== 'object') return;
  callback(value);
  for (const child of Object.values(value)) visit(child, callback);
}

export function importArchive(bytes) {
  const outer = unzipSync(bytes);
  const entries = new Map();
  const crafting = [];
  const trades = { blocks: [], hermits: [] };
  const mobLoot = {};
  const packs = [];
  const add = (kind, name, texture, source) => {
    if (typeof name !== 'string' || !texture) throw new Error(`Missing head definition: ${source}`);
    let id = kind === 'hermit' ? `hermit_${slug(name)}` : slug(name);
    const previous = entries.get(id);
    if (previous && previous.texture !== texture) id += `_${texture.slice(0, 12)}`;
    const existing = entries.get(id);
    if (existing && existing.texture !== texture) throw new Error(`Conflicting texture for ${id}: ${source}`);
    if (!existing) entries.set(id, { id, kind, name, texture, source });
    return id;
  };

  for (const [archiveName, archiveBytes] of Object.entries(outer).sort(([a], [b]) => a.localeCompare(b))) {
    if (!archiveName.endsWith('.zip')) continue;
    const files = unzipSync(archiveBytes);
    packs.push({ name: archiveName, sha256: digest(archiveBytes) });
    if (archiveName.startsWith('mini blocks ')) {
      for (const [file, content] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
        if (!/^data\/mini_blocks\/recipe\/[^/]+\.json$/.test(file)) continue;
        const recipe = JSON.parse(strFromU8(content));
        if (recipe.type !== 'minecraft:stonecutting' || typeof recipe.ingredient !== 'string') {
          throw new Error(`Unsupported recipe: ${file}`);
        }
        const id = add('miniblock', recipe.result.components['minecraft:item_name'], skin(recipe.result.components), file);
        crafting.push({ id, ingredient: recipe.ingredient, count: recipe.result.count });
      }
    } else if (archiveName.startsWith('more mob heads ')) {
      for (const [file, content] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
        if (!/^data\/more_mob_heads\/loot_table\/entities\/[^/]+\.json$/.test(file)) continue;
        const table = JSON.parse(strFromU8(content));
        mobLoot[file.split('/').at(-1).replace('.json', '')] = table;
        visit(table, value => {
          if (value.components?.['minecraft:profile']) {
            add('mob_head', value.components['minecraft:item_name'], skin(value.components), file);
          }
        });
      }
    } else if (archiveName.startsWith('wandering trades ')) {
      const hermitEdition = archiveName.startsWith('wandering trades hermit edition ');
      const file = 'data/wandering_trades/function/catalog.mcfunction';
      const text = strFromU8(files[file]);
      for (const line of text.split(/\r?\n/)) {
        const match = /^data modify storage wandering_trades:catalog (blocks|hermits) append value (.+)$/.exec(line);
        if (!match) continue;
        const [, pool, offer] = match;
        if (hermitEdition && pool === 'blocks') continue;
        const name = /"minecraft:item_name":("(?:[^"\\]|\\.)*")/.exec(offer);
        const texture = /\{name:"textures",value:"([A-Za-z0-9+/=]+)"\}/.exec(offer);
        const buys = [...offer.matchAll(/buy(?:B)?:\{id:"(minecraft:[a-z0-9_]+)"(?:,count:(\d+))?\}/g)];
        const count = /sell:\{id:"minecraft:player_head",count:(\d+)/.exec(offer);
        const maxUses = /maxUses:(\d+)/.exec(offer);
        if (!name || !texture || !buys.length || !count || !maxUses) throw new Error(`Unsupported trade: ${line}`);
        const id = add(pool === 'blocks' ? 'miniblock' : 'hermit', JSON.parse(name[1]), skin({ 'minecraft:profile': { properties: [{ name: 'textures', value: texture[1] }] } }), file);
        trades[pool].push({ id, wants: buys.map(([, item, quantity]) => ({ item, quantity: Number(quantity ?? 1) })), count: Number(count[1]), maxUses: Number(maxUses[1]) });
      }
    }
  }
  if (packs.length !== 4 || !crafting.length || !Object.keys(mobLoot).length || !trades.blocks.length || !trades.hermits.length) {
    throw new Error('Expected Mini Blocks, More Mob Heads, Wandering Trades, and Hermit Edition in the VT archive');
  }
  return {
    catalog: [...entries.values()].sort((a, b) => a.id.localeCompare(b.id)),
    crafting: crafting.sort((a, b) => a.id.localeCompare(b.id)), trades, mobLoot,
    source: { archiveSha256: digest(bytes), packs },
  };
}

async function main() {
  const archive = process.argv[2];
  if (!archive) throw new Error('Usage: yarn import:vt <VanillaTweaks_UNZIP_ME.zip>');
  const imported = importArchive(await readFile(archive));
  await mkdir(path.join(root, 'data', 'upstream'), { recursive: true });
  for (const [file, value] of Object.entries({
    'catalog.json': imported.catalog, 'crafting.json': imported.crafting,
    'trades.json': imported.trades, 'upstream/mob-loot.java.json': imported.mobLoot,
    'upstream/vanilla-tweaks.json': imported.source,
  })) await writeFile(path.join(root, 'data', file), `${JSON.stringify(value, null, 2)}\n`);
  console.info(JSON.stringify({ entries: imported.catalog.length, crafting: imported.crafting.length, blockTrades: imported.trades.blocks.length, hermitTrades: imported.trades.hermits.length, mobTables: Object.keys(imported.mobLoot).length }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
