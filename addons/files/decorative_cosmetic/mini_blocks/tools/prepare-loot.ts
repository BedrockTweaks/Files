import { Buffer } from 'node:buffer';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import type {
  ScriptLootCondition,
  ScriptLootFunction,
} from '@bedrock-core/server-runtime/loot/types';
import {
  MinecraftEntityTypes,
  MinecraftItemTypes,
} from '@minecraft/vanilla-data';
import { type ParseError, parse, printParseErrorCode } from 'jsonc-parser';
import type { HeadDrop, HeadEntry } from '../data/mob-drop-types.ts';
import manifest from '../packs/mob_heads_bp/manifest.json' with { type: 'json' };
import {
  conditions,
  type JavaCondition,
  UnmappedDrop,
} from './head-conditions.ts';

interface JavaModifier {
  type: string;
  condition?: JavaCondition;
  entity?: string;
  name?: { selector: string };
  components?: {
    'minecraft:item_name'?: string;
    'minecraft:profile'?: { properties: { name: string; value: string }[] };
  };
}

interface JavaEntry {
  type: string;
  name?: string;
  value?: string;
  weight?: number;
  condition?: JavaCondition;
  modifier?: JavaModifier[];
  children?: JavaEntry[];
}

interface JavaLootTable {
  pools: {
    rolls: unknown;
    entries: JavaEntry[];
    condition?: JavaCondition;
    modifier?: JavaModifier[];
  }[];
}

interface Decoration {
  id: string;
  kind: string;
  name: string;
  texture: string;
}

const root = fileURLToPath(new URL('../', import.meta.url));
const bedrockEntities = new Set<string>(Object.values(MinecraftEntityTypes));
const entityAliases: Record<string, string | undefined> = {
  evoker: MinecraftEntityTypes.EvocationIllager,
  tropical_fish: MinecraftEntityTypes.Tropicalfish,
  villager: MinecraftEntityTypes.VillagerV2,
  zombie_villager: MinecraftEntityTypes.ZombieVillagerV2,
  zombified_piglin: MinecraftEntityTypes.ZombiePigman,
};

async function readJson<Value>(file: string): Promise<Value> {
  return JSON.parse(await readFile(file, 'utf8'));
}

function headId(
  entity: string,
  modifier: JavaModifier,
  catalog: Decoration[],
): string {
  const components = modifier.components;
  const encoded = components?.['minecraft:profile']?.properties.find(
    value => value.name === 'textures',
  )?.value;

  if (
    modifier.type.replace(/^minecraft:/, '') !== 'set_components'
    || !encoded
  ) {
    throw new UnmappedDrop(
      `Unsupported head modifier on ${entity}: ${modifier.type}`,
    );
  }

  const profile: { textures: { SKIN: { url: string } } } = JSON.parse(
    Buffer.from(encoded, 'base64').toString('utf8'),
  );
  const texture = new URL(profile.textures.SKIN.url).pathname.split('/').at(-1);
  const decoration = catalog.find(
    value =>
      value.kind === 'mob_head'
      && value.texture === texture
      && value.name === components?.['minecraft:item_name'],
  );

  if (!decoration) {
    throw new Error(`Missing catalog head for ${entity}: ${texture}`);
  }

  return `${manifest.namespace}:${decoration.id}`;
}

function poolNameCheck(
  entity: string,
  modifiers: JavaModifier[] = [],
): ScriptLootCondition[] {
  if (!modifiers.length) {
    return [];
  }

  const name
    = entity === 'rabbit' ? 'Toast' : entity === 'sheep' ? 'jeb_' : undefined;
  const [rename, filter, clear] = modifiers;

  // VT uses a temporary item name to retain either the named or ordinary head.
  if (
    name
    && modifiers.length === 3
    && isDeepStrictEqual(rename, {
      type: 'minecraft:set_name',
      entity: 'this',
      name: { selector: `@s[name=${name}]` },
    })
    && isDeepStrictEqual(clear, {
      type: 'minecraft:set_components',
      components: { '!minecraft:custom_name': {} },
    })
  ) {
    for (const ordinary of [false, true]) {
      if (
        isDeepStrictEqual(filter, {
          type: 'minecraft:filtered',
          item_filter: { components: { 'minecraft:custom_name': '' } },
          on_pass: { type: 'minecraft:set_count', count: Number(ordinary) },
          on_fail: { type: 'minecraft:set_count', count: Number(!ordinary) },
        })
      ) {
        const check: ScriptLootCondition = {
          condition: 'core:entity_name',
          target: 'this',
          name,
        };

        return [ordinary ? { condition: 'core:not', term: check } : check];
      }
    }
  }

  throw new UnmappedDrop(`Unsupported pool modifier on ${entity}`);
}

export function translateDrop(
  entity: string,
  table: JavaLootTable,
  catalog: Decoration[],
  nested: Record<string, JavaLootTable> = {},
): HeadDrop {
  const target = entityAliases[entity] ?? `minecraft:${entity}`;

  if (!bedrockEntities.has(target)) {
    throw new UnmappedDrop(`No Bedrock entity for Java mob: ${entity}`);
  }

  function item(
    entry: JavaEntry,
    gates: ScriptLootCondition[] = [],
  ): Extract<HeadEntry, { type: 'item' | 'minecraft:item' }> {
    if (entry.name !== 'minecraft:player_head' || !entry.modifier?.length) {
      throw new UnmappedDrop(
        `Unsupported head item on ${entity}: ${entry.name}`,
      );
    }

    let name: string = MinecraftItemTypes.PlayerHead;
    const functions: ScriptLootFunction[] = [];

    if (gates.length) {
      functions.push({
        function: 'core:discard',
        conditions: [
          {
            condition: 'core:not',
            term: { condition: 'core:all_of', terms: gates },
          },
        ],
      });
    }

    for (const [index, modifier] of entry.modifier.entries()) {
      const replacement = headId(entity, modifier, catalog);

      if (index === 0 && !modifier.condition) {
        name = replacement;
      } else {
        functions.push({
          function: 'core:set_item',
          item: replacement,
          conditions: conditions(entity, modifier.condition),
        });
      }
    }

    return {
      type: 'item',
      name,
      weight: entry.weight ?? 1,
      ...(functions.length && { functions }),
    };
  }

  function entry(source: JavaEntry): HeadEntry {
    const type = source.type.replace(/^minecraft:/, '');
    const checks = source.condition
      ? { conditions: conditions(entity, source.condition) }
      : {};

    if (
      (type === 'alternatives' || type === 'group')
      && Array.isArray(source.children)
    ) {
      return {
        type: type === 'alternatives' ? 'core:alternatives' : 'core:group',
        children: source.children.map(entry),
        ...checks,
      };
    }

    if (type === 'item') {
      return { ...item(source), ...checks };
    }

    if (type === 'loot_table' && source.value) {
      const subtable = nested[source.value];
      const pool = subtable?.pools[0];
      const leaf = pool?.entries[0];

      if (
        subtable?.pools.length === 1
        && pool.rolls === 1
        && !pool.modifier?.length
        && pool.entries.length === 1
        && leaf.type.replace(/^minecraft:/, '') === 'item'
        && (leaf.weight ?? 1) > 0
      ) {
        // A selected reference can still produce no item on its own roll.
        return {
          ...item(leaf, [
            ...conditions(entity, pool.condition),
            ...conditions(entity, leaf.condition),
          ]),
          weight: source.weight ?? 1,
          ...checks,
        };
      }

      throw new UnmappedDrop(
        `Unsupported referenced head table ${source.value}`,
      );
    }

    throw new UnmappedDrop(
      `Unsupported head entry on ${entity}: ${source.type}`,
    );
  }

  return {
    entity,
    target,
    pools: table.pools.map((pool) => {
      if (
        typeof pool.rolls !== 'number'
        || !Number.isInteger(pool.rolls)
        || pool.rolls < 0
      ) {
        throw new UnmappedDrop('Unsupported Java pool roll count');
      }

      return {
        rolls: pool.rolls,
        conditions: [
          ...conditions(entity, pool.condition),
          ...poolNameCheck(entity, pool.modifier),
        ],
        entries: pool.entries.map(entry),
      };
    }),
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
  const nested = await readJson<Record<string, JavaLootTable>>(
    join(root, 'data/upstream/mob-loot-tables.java.json'),
  );
  const catalog = await readJson<Decoration[]>(join(root, 'data/catalog.json'));
  const pending: { entity: string; reason: string }[] = [];
  const modifiers: HeadDrop[] = [];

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
    try {
      modifiers.push(translateDrop(entity, table, catalog, nested));
    } catch (error) {
      if (!(error instanceof UnmappedDrop)) {
        throw error;
      }

      pending.push({ entity, reason: error.message });
    }
  }

  const traderPath = 'trading/economy_trades/wandering_trader_trades.json';
  const tradeTable = await fetchJson(traderPath);
  const trader = await fetchJson('entities/wandering_trader.json');

  if (!referencesTradeTable(trader, traderPath)) {
    throw new Error(
      'Native wandering trader no longer references the expected trade table',
    );
  }

  const outputs = {
    'data/vanilla.json': { [traderPath]: tradeTable },
    'data/mob-drop-modifiers.json': modifiers,
    'data/drop-coverage.json': {
      implemented: modifiers.map(drop => drop.entity), pending,
    },
  };

  for (const [file, value] of Object.entries(outputs)) {
    const destination = join(root, file);

    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, `${JSON.stringify(value, null, 2)}\n`);
  }

  console.info(
    `Prepared ${modifiers.length} Core head-drop modifiers. `
    + `${pending.length} mappings remain explicit in data/drop-coverage.json.`,
  );
}

if (argv[1] && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
