import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, printParseErrorCode } from 'jsonc-parser';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));

export function translateConditions(condition) {
  if (!condition) return [];
  const type = condition.type.replace('minecraft:', '');
  if (type === 'all_of') return condition.terms.flatMap(translateConditions);
  if (type === 'killed_by_player') return [{ condition: 'killed_by_player' }];
  if (type === 'random_chance_with_enchanted_bonus' && condition.enchantment === 'minecraft:looting') {
    const linear = condition.enchanted_chance;
    if (linear.type !== 'minecraft:linear' || Math.abs(linear.base - linear.per_level_above_first - condition.unenchanted_chance) > 1e-9) throw new Error('Nonlinear Looting chance');
    return [{ condition: 'random_chance_with_looting', chance: condition.unenchanted_chance, looting_multiplier: linear.per_level_above_first }];
  }
  throw new Error(`Java condition requires Bedrock mapping: ${type}`);
}

export function translateDrop(table, catalog) {
  if (table.pools.length !== 1) throw new Error('Multiple source loot pools');
  const pool = table.pools[0];
  if (pool.rolls !== 1 || pool.entries.length !== 1) throw new Error('Weighted or multiple source entries');
  const entry = pool.entries[0];
  if (entry.type !== 'item' || entry.name !== 'minecraft:player_head') throw new Error('Variant-dependent head selection');
  if (entry.condition) throw new Error('Conditional source entry');
  const modifiers = entry.modifier;
  if (modifiers.length !== 1 || modifiers[0].type !== 'set_components') throw new Error('Unsupported source modifiers');
  const components = modifiers[0].components;
  const encoded = components['minecraft:profile'].properties.find(value => value.name === 'textures').value;
  const texture = new URL(JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')).textures.SKIN.url).pathname.split('/').at(-1);
  const decoration = catalog.find(value => value.kind === 'mob_head' && value.texture === texture && value.name === components['minecraft:item_name']);
  if (!decoration) throw new Error('Head is absent from the content catalog');
  return { id: decoration.id, pool: { rolls: 1, entries: [{ type: 'item', name: `bt_dc_mob_heads:${decoration.id}`, weight: 1 }], conditions: translateConditions(pool.condition) } };
}

async function main() {
  const source = await read('data/upstream/sources.json');
  const tables = await read('data/upstream/mob-loot.java.json');
  const catalog = await read('data/catalog.json');
  const pending = [];
  const overrides = [];
  const snapshots = {};
  const aliases = { snow_golem: 'snow_golem', zombified_piglin: 'zombie_pigman', mooshroom: 'mooshroom' };
  const fetchJson = async file => {
    const cache = path.join(root, '.cache', 'vanilla', source.bedrock.commit, file);
    try { return JSON.parse(await readFile(cache, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const response = await fetch(`https://raw.githubusercontent.com/Mojang/bedrock-samples/${source.bedrock.commit}/behavior_pack/${file}`);
    if (!response.ok) throw new Error(`Missing native source (${response.status}): ${file}`);
    const errors = [];
    const value = parse(await response.text(), errors, { allowTrailingComma: true });
    if (errors.length) throw new Error(`Invalid native JSONC ${file}: ${errors.map(error => printParseErrorCode(error.error)).join(', ')}`);
    await mkdir(path.dirname(cache), { recursive: true });
    await writeFile(cache, JSON.stringify(value));
    return value;
  };
  for (const [entity, table] of Object.entries(tables)) {
    let converted;
    try { converted = translateDrop(table, catalog); } catch (error) { pending.push({ entity, reason: error.message }); continue; }
    const native = aliases[entity] ?? entity;
    const entityFile = `entities/${native}.json`;
    let entityDocument;
    try { entityDocument = await fetchJson(entityFile); } catch (error) { pending.push({ entity, reason: error.message }); continue; }
    const behavior = entityDocument['minecraft:entity'];
    if (Object.values(behavior.component_groups ?? {}).some(group => group['minecraft:loot'])) {
      pending.push({ entity, reason: 'Native component groups select loot tables' }); continue;
    }
    const existing = behavior.components['minecraft:loot']?.table;
    const output = `loot_tables/mob_drops/bt_dc_${native}.json`;
    if (!/^loot_tables\/mob_drops\/[^/]+\.json$/.test(output)) throw new Error(`Unsupported native table path: ${output}`);
    let base;
    try { base = existing ? await fetchJson(existing) : { pools: [] }; } catch (error) {
      if (!error.message.includes('(404)')) throw error;
      pending.push({ entity, reason: error.message }); continue;
    }
    snapshots[existing ?? output] = base;
    snapshots[entityFile] = entityDocument;
    overrides.push({ entity, id: converted.id, path: output, pool: converted.pool, entityFile, ...(existing ? { basePath: existing } : {}) });
  }
  const traderPath = 'trading/economy_trades/wandering_trader_trades.json';
  snapshots[traderPath] = await fetchJson(traderPath);
  const traderEntity = await fetchJson('entities/wandering_trader.json');
  const referenced = [];
  const scan = value => { if (value && typeof value === 'object') { for (const [key, child] of Object.entries(value)) { if (key === 'minecraft:economy_trade_table') referenced.push(child.table); scan(child); } } };
  scan(traderEntity);
  if (!referenced.includes(traderPath)) throw new Error('Native wandering trader no longer references the expected trade table');
  for (const [file, value] of Object.entries({ 'data/vanilla.json': snapshots, 'data/mob-drops.json': overrides, 'data/drop-coverage.json': { implemented: overrides.map(value => value.entity), pending } })) {
    const destination = path.join(root, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, `${JSON.stringify(value, null, 2)}\n`);
  }
  console.info(`Prepared ${overrides.length} native loot overrides; ${pending.length} entity mappings remain explicit in data/drop-coverage.json.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
