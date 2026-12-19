/// <reference types="node" />

import { Buffer } from 'node:buffer';
import { isDeepStrictEqual } from 'node:util';
import type {
  LootModifier,
  ScriptLootCondition,
  ScriptLootFunction,
} from '@bedrock-core/server-runtime/loot/types';
import manifest from '../../packs/more_mob_heads_bp/manifest.json' with { type: 'json' };
import type { SourceEntry } from '../import-vt.ts';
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
    [key: string]: unknown;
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

export interface JavaLootTable {
  pools: {
    rolls: unknown;
    entries: JavaEntry[];
    condition?: JavaCondition;
    modifier?: JavaModifier[];
  }[];
}

export interface JavaLootSource {
  entities: Record<string, JavaLootTable>;
  referencedTables: Record<string, JavaLootTable>;
}

type EntityDrop = Extract<
  LootModifier,
  { target: { source: 'entity_death' | 'entity_drop' } }
>;
type HeadPool = NonNullable<EntityDrop['pools']>[number];
type HeadEntry = HeadPool['entries'][number];

export interface HeadDrop {
  entity: string;
  target: string;
  itemId: string;
  pools: HeadPool[];
}

interface DropCoverage {
  implemented: string[];
  pending: { entity: string; reason: string }[];
}

const playerHead = 'minecraft:player_head';
const entityAliases: Record<string, string | undefined> = {
  evoker: 'minecraft:evocation_illager',
  tropical_fish: 'minecraft:tropicalfish',
  villager: 'minecraft:villager_v2',
  zombie_villager: 'minecraft:zombie_villager_v2',
  zombified_piglin: 'minecraft:zombie_pigman',
};

function headId(
  entity: string,
  modifier: JavaModifier,
  catalog: SourceEntry[],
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

  return decoration.id;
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
  catalog: SourceEntry[],
  bedrockEntities: ReadonlySet<string>,
  nested: Record<string, JavaLootTable> = {},
): HeadDrop {
  const target = entityAliases[entity] ?? `minecraft:${entity}`;
  let itemId: string | undefined;

  if (!bedrockEntities.has(target)) {
    throw new UnmappedDrop(`No Bedrock entity for Java mob: ${entity}`);
  }

  function item(
    entry: JavaEntry,
    gates: ScriptLootCondition[] = [],
  ): Extract<HeadEntry, { type: 'item' | 'minecraft:item' }> {
    if (entry.name !== playerHead || !entry.modifier?.length) {
      throw new UnmappedDrop(
        `Unsupported head item on ${entity}: ${entry.name}`,
      );
    }

    let name: string = playerHead;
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
      const id = headId(entity, modifier, catalog);
      const replacement = `${manifest.namespace}:${id}`;

      itemId ??= id;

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

  const pools = table.pools.map((pool) => {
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
  });

  if (!itemId) {
    throw new UnmappedDrop(`No head items in the loot table for ${entity}`);
  }

  return { entity, target, itemId, pools };
}

export function compileHeadDrops(
  source: JavaLootSource, catalog: SourceEntry[], bedrockEntities: ReadonlySet<string>,
): { modifiers: HeadDrop[]; coverage: DropCoverage } {
  const { entities, referencedTables } = source;
  const pending: DropCoverage['pending'] = [];
  const modifiers: HeadDrop[] = [];

  for (const [entity, table] of Object.entries(entities)) {
    try {
      modifiers.push(translateDrop(
        entity, table, catalog, bedrockEntities, referencedTables,
      ));
    } catch (error) {
      if (!(error instanceof UnmappedDrop)) {
        throw error;
      }

      pending.push({ entity, reason: error.message });
    }
  }

  return {
    modifiers,
    coverage: { implemented: modifiers.map(drop => drop.entity), pending },
  };
}
