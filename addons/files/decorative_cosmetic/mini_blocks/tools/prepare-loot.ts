import { Buffer } from 'node:buffer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { type ParseError, parse, printParseErrorCode } from 'jsonc-parser';

interface JavaCondition {
  type: string;
  terms?: JavaCondition[];
  enchantment?: string;
  enchanted_chance?: { type: string; base: number; per_level_above_first: number };
  unenchanted_chance?: number;
}

interface JavaModifier {
  type: string;
  components?: {
    'minecraft:item_name': string;
    'minecraft:profile': { properties: { name: string; value: string }[] };
  };
}

interface JavaLootTable {
  pools: {
    rolls: unknown;
    entries: {
      type: string;
      name?: string;
      condition?: JavaCondition;
      modifier: JavaModifier[];
    }[];
    condition?: JavaCondition;
  }[];
}

interface Decoration {
  id: string;
  kind: string;
  name: string;
  texture: string;
}

type BedrockCondition = { condition: 'killed_by_player' }
  | {
    condition: 'random_chance_with_looting';
    chance: number;
    looting_multiplier: number;
  };

interface HeadDrop {
  id: string;
  pool: {
    rolls: number;
    entries: { type: 'item'; name: string; weight: number }[];
    conditions: BedrockCondition[];
  };
}

interface DropOverride extends HeadDrop {
  entity: string;
  path: string;
  entityFile: string;
  basePath?: string;
}

interface NativeEntity {
  'minecraft:entity': {
    component_groups?: Record<string, { 'minecraft:loot'?: unknown }>;
    components: { 'minecraft:loot'?: { table: string } };
  };
}

const root = fileURLToPath(new URL('../', import.meta.url));

async function readJson<Value>(file: string): Promise<Value> {
  return JSON.parse(await readFile(file, 'utf8'));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function translateConditions(condition?: JavaCondition): BedrockCondition[] {
  if (!condition) {
    return [];
  }

  const type = condition.type.replace('minecraft:', '');

  if (type === 'all_of') {
    if (!condition.terms) {
      throw new Error('Missing source conditions');
    }

    return condition.terms.flatMap(translateConditions);
  }

  if (type === 'killed_by_player') {
    return [{ condition: 'killed_by_player' }];
  }

  if (
    type === 'random_chance_with_enchanted_bonus'
    && condition.enchantment === 'minecraft:looting'
  ) {
    const linear = condition.enchanted_chance;
    const chance = condition.unenchanted_chance;

    // Bedrock's Looting condition needs the same base chance and per-level increase.
    if (
      linear?.type !== 'minecraft:linear'
      || chance === undefined
      || Math.abs(linear.base - linear.per_level_above_first - chance) > 1e-9
    ) {
      throw new Error('Nonlinear Looting chance');
    }

    return [{
      condition: 'random_chance_with_looting',
      chance,
      looting_multiplier: linear.per_level_above_first,
    }];
  }

  throw new Error(`Java condition requires Bedrock mapping: ${type}`);
}

export function translateDrop(table: JavaLootTable, catalog: Decoration[]): HeadDrop {
  if (table.pools.length !== 1) {
    throw new Error('Multiple source loot pools');
  }

  const pool = table.pools[0];

  if (pool.rolls !== 1 || pool.entries.length !== 1) {
    throw new Error('Weighted or multiple source entries');
  }

  const entry = pool.entries[0];

  if (entry.type !== 'item' || entry.name !== 'minecraft:player_head') {
    throw new Error('Variant-dependent head selection');
  }

  if (entry.condition) {
    throw new Error('Conditional source entry');
  }

  const modifiers = entry.modifier;
  const components = modifiers[0]?.components;

  if (modifiers.length !== 1 || modifiers[0].type !== 'set_components' || !components) {
    throw new Error('Unsupported source modifiers');
  }

  const encoded = components['minecraft:profile'].properties
    .find(value => value.name === 'textures')?.value;

  if (!encoded) {
    throw new Error('Missing source head texture');
  }

  const profile: { textures: { SKIN: { url: string } } } = JSON.parse(
    Buffer.from(encoded, 'base64').toString('utf8'),
  );
  const texture = new URL(profile.textures.SKIN.url).pathname.split('/').at(-1);
  const decoration = catalog.find(value =>
    value.kind === 'mob_head'
    && value.texture === texture
    && value.name === components['minecraft:item_name'],
  );

  if (!decoration) {
    throw new Error('Head is absent from the content catalog');
  }

  return {
    id: decoration.id,
    pool: {
      rolls: 1,
      entries: [{ type: 'item', name: `bt_dc_mob_heads:${decoration.id}`, weight: 1 }],
      conditions: translateConditions(pool.condition),
    },
  };
}

function referencesTradeTable(value: unknown, table: string): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const fields: [string, unknown][] = Object.entries(value);

  return fields.some(([key, child]) => {
    if (
      key === 'minecraft:economy_trade_table'
      && child
      && typeof child === 'object'
      && 'table' in child
      && child.table === table
    ) {
      return true;
    }

    return referencesTradeTable(child, table);
  });
}

async function main(): Promise<void> {
  const source = await readJson<{ bedrock: { commit: string } }>(
    join(root, 'data/upstream/sources.json'),
  );
  const tables = await readJson<Record<string, JavaLootTable>>(
    join(root, 'data/upstream/mob-loot.java.json'),
  );
  const catalog = await readJson<Decoration[]>(join(root, 'data/catalog.json'));
  const pending: { entity: string; reason: string }[] = [];
  const overrides: DropOverride[] = [];
  const snapshots: Record<string, unknown> = {};
  const aliases: Record<string, string | undefined> = {
    snow_golem: 'snow_golem',
    zombified_piglin: 'zombie_pigman',
    mooshroom: 'mooshroom',
  };

  async function fetchJson<Value>(file: string): Promise<Value> {
    // Cache by commit so each snapshot comes from the same vanilla version.
    const cache = join(root, '.cache', 'vanilla', source.bedrock.commit, file);

    try {
      return await readJson<Value>(cache);
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw error;
      }
    }

    const origin = 'https://raw.githubusercontent.com/Mojang/bedrock-samples';
    const response = await fetch(
      `${origin}/${source.bedrock.commit}/behavior_pack/${file}`,
    );

    if (!response.ok) {
      throw new Error(`Missing native source (${response.status}): ${file}`);
    }

    const errors: ParseError[] = [];
    const value: Value = parse(await response.text(), errors, {
      allowTrailingComma: true,
    });

    if (errors.length) {
      const details = errors.map(error => printParseErrorCode(error.error)).join(', ');

      throw new Error(`Invalid native JSONC ${file}: ${details}`);
    }

    await mkdir(dirname(cache), { recursive: true });
    await writeFile(cache, JSON.stringify(value));

    return value;
  }

  for (const [entity, table] of Object.entries(tables)) {
    let converted: HeadDrop;

    try {
      converted = translateDrop(table, catalog);
    } catch (error) {
      pending.push({ entity, reason: errorMessage(error) });
      continue;
    }

    const native = aliases[entity] ?? entity;
    const entityFile = `entities/${native}.json`;
    let document: NativeEntity;

    try {
      document = await fetchJson<NativeEntity>(entityFile);
    } catch (error) {
      pending.push({ entity, reason: errorMessage(error) });
      continue;
    }

    const behavior = document['minecraft:entity'];
    const groups = Object.values(behavior.component_groups ?? {});

    // Component groups can replace the entity's default loot table at runtime.
    if (groups.some(group => group['minecraft:loot'])) {
      pending.push({ entity, reason: 'Native component groups select loot tables' });
      continue;
    }

    const existing = behavior.components['minecraft:loot']?.table;
    const output = `loot_tables/mob_drops/bt_dc_${native}.json`;

    if (!/^loot_tables\/mob_drops\/[^/]+\.json$/.test(output)) {
      throw new Error(`Unsupported native table path: ${output}`);
    }

    let base: unknown;

    try {
      base = existing ? await fetchJson(existing) : { pools: [] };
    } catch (error) {
      const reason = errorMessage(error);

      if (!reason.includes('(404)')) {
        throw error;
      }

      pending.push({ entity, reason });
      continue;
    }

    snapshots[existing ?? output] = base;
    snapshots[entityFile] = document;
    overrides.push({
      entity,
      id: converted.id,
      path: output,
      pool: converted.pool,
      entityFile,
      ...(existing ? { basePath: existing } : {}),
    });
  }

  const traderPath = 'trading/economy_trades/wandering_trader_trades.json';

  snapshots[traderPath] = await fetchJson(traderPath);

  const trader = await fetchJson('entities/wandering_trader.json');

  if (!referencesTradeTable(trader, traderPath)) {
    throw new Error(
      'Native wandering trader no longer references the expected trade table',
    );
  }

  const outputs = {
    'data/vanilla.json': snapshots,
    'data/mob-drops.json': overrides,
    'data/drop-coverage.json': {
      implemented: overrides.map(value => value.entity),
      pending,
    },
  };

  for (const [file, value] of Object.entries(outputs)) {
    const destination = join(root, file);

    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, `${JSON.stringify(value, null, 2)}\n`);
  }

  console.info(
    `Prepared ${overrides.length} native loot overrides. `
    + `${pending.length} mappings remain explicit in data/drop-coverage.json.`,
  );
}

if (argv[1] && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
