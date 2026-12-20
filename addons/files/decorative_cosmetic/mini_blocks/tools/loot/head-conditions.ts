import manifest from '../../packs/more_mob_heads_bp/manifest.json' with { type: 'json' };
import type { ScriptLootCondition } from '@bedrock-core/server-runtime/loot/types';

export class UnmappedDrop extends Error {}

export interface JavaCondition {
  type: string;
  terms?: JavaCondition[];
  chance?: number;
  enchantment?: string;
  enchanted_chance?: {
    type: string;
    base: number;
    per_level_above_first: number;
  };
  unenchanted_chance?: number;
  entity?: string;
  predicate?: Record<string, unknown>;
}

// Indices are minecraft:variant.value in the Bedrock entity definitions.
const variants: Record<string, readonly string[] | undefined> = {
  axolotl: ['lucy', 'cyan', 'gold', 'wild', 'blue'],
  cat: [
    'white',
    'black',
    'red',
    'siamese',
    'british_shorthair',
    'calico',
    'persian',
    'ragdoll',
    'tabby',
    'all_black',
    'jellie',
  ],
  fox: ['red', 'snow'],
  frog: ['temperate', 'cold', 'warm'],
  horse: [
    'white',
    'creamy',
    'chestnut',
    'brown',
    'black',
    'gray',
    'dark_brown',
  ],
  llama: ['creamy', 'white', 'brown', 'gray'],
  mooshroom: ['red', 'brown'],
  parrot: ['red_blue', 'blue', 'green', 'yellow_blue', 'gray'],
  rabbit: ['brown', 'white', 'black', 'white_splotched', 'gold', 'salt'],
  wolf: [
    'pale',
    'ashen',
    'black',
    'chestnut',
    'rusty',
    'snowy',
    'spotted',
    'striped',
    'woods',
  ],
};
const colors = [
  'white',
  'orange',
  'magenta',
  'light_blue',
  'yellow',
  'lime',
  'pink',
  'gray',
  'light_gray',
  'cyan',
  'purple',
  'blue',
  'brown',
  'green',
  'red',
  'black',
];
const professions = [
  'none',
  'farmer',
  'fisherman',
  'shepherd',
  'fletcher',
  'librarian',
  'cartographer',
  'cleric',
  'armorer',
  'weaponsmith',
  'toolsmith',
  'butcher',
  'leatherworker',
  'mason',
  'nitwit',
];
const pandaGenes = [
  'normal',
  'lazy',
  'worried',
  'playful',
  'brown',
  'weak',
  'aggressive',
];

function variant(value: number): ScriptLootCondition {
  return {
    condition: 'core:entity_component_value',
    target: 'this',
    component: 'minecraft:variant',
    value,
  };
}

function property(id: string, value: string | boolean): ScriptLootCondition {
  return {
    condition: 'core:entity_property',
    target: 'this',
    property: `minecraft:${id}`,
    value,
  };
}

function componentCheck(
  entity: string,
  id: string,
  value: unknown,
): ScriptLootCondition {
  const name
    = typeof value === 'string' ? value.replace(/^minecraft:/, '') : undefined;

  if (name !== undefined && id === `minecraft:${entity}/variant`) {
    const index = variants[entity]?.indexOf(name) ?? -1;

    if (index >= 0) {
      return variant(index);
    }

    // The Killer Bunny has no corresponding Bedrock variant.
    if (entity === 'rabbit' && name === 'evil') {
      return { condition: 'core:any_of', terms: [] };
    }

    if (
      ['cow', 'chicken', 'pig'].includes(entity)
      && ['cold', 'temperate', 'warm'].includes(name)
    ) {
      return property('climate_variant', name);
    }

    if (
      entity === 'zombie_nautilus'
      && (name === 'temperate' || name === 'warm')
    ) {
      return property('variant', name === 'warm' ? 'coral' : 'default');
    }
  }

  if (
    entity === 'sheep'
    && id === 'minecraft:sheep/color'
    && name !== undefined
    && colors.includes(name)
  ) {
    return {
      condition: 'core:entity_component_value',
      target: 'this',
      component: 'minecraft:color',
      value: colors.indexOf(name),
    };
  }

  throw new UnmappedDrop(
    `Unknown ${entity} loot component ${id}=${String(value)}`,
  );
}

function nbtChecks(entity: string, nbt: unknown): ScriptLootCondition[] {
  const calm: ScriptLootCondition = {
    condition: 'core:not',
    term: { condition: 'core:entity_has_tag', tag: `${manifest.namespace}:angry` },
  };

  if (typeof nbt === 'string') {
    if (entity === 'creeper' && nbt === '{powered:1b}') {
      return [
        {
          condition: 'core:has_component',
          target: 'this',
          component: 'minecraft:is_charged',
        },
      ];
    }

    if (entity === 'wolf' && nbt === '{anger_end_time:-1L}') {
      return [calm];
    }

    if (entity === 'bee') {
      const match = /^\{(anger_end_time:-1L,)?HasNectar:([01])b\}$/.exec(nbt);

      if (match) {
        return [
          ...(match[1] ? [calm] : []),
          property('has_nectar', match[2] === '1'),
        ];
      }
    }

    if (entity === 'trader_llama' || entity === 'goat') {
      const match = (
        entity === 'goat'
          ? /^\{IsScreamingGoat:([01])b\}$/
          : /^\{Variant:([0-3])\}$/
      ).exec(nbt);

      if (match) {
        return [variant(Number(match[1]))];
      }
    }

    if (entity === 'copper_golem') {
      const match = /^\{weather_state: '(exposed|weathered|oxidized)'\}$/.exec(
        nbt,
      );

      if (match) {
        return [property('oxidation_level', match[1])];
      }
    }

    if (entity === 'panda') {
      const gene = pandaGenes.find(
        gene =>
          nbt
          === (gene === 'weak' || gene === 'brown'
            ? `{MainGene:"${gene}",HiddenGene:"${gene}"}`
            : `{MainGene:"${gene}"}`),
      );

      if (gene) {
        return [variant(pandaGenes.indexOf(gene))];
      }
    }

    if (entity === 'villager' || entity === 'zombie_villager') {
      const profession = professions.find(
        name => nbt === `{VillagerData:{profession:"minecraft:${name}"}}`,
      );

      if (profession) {
        return [variant(professions.indexOf(profession))];
      }
    }
  }

  throw new UnmappedDrop(
    `Unknown ${entity} loot NBT predicate: ${String(nbt)}`,
  );
}

export function conditions(
  entity: string,
  node?: JavaCondition,
): ScriptLootCondition[] {
  if (!node) {
    return [];
  }

  const id = node.type.replace(/^minecraft:/, '');

  if (id === 'all_of' && node.terms) {
    return node.terms.flatMap(term => conditions(entity, term));
  }

  if (id === 'killed_by_player') {
    return [{ condition: 'killed_by_player' }];
  }

  if (id === 'random_chance' && typeof node.chance === 'number') {
    return [{ condition: 'random_chance', chance: node.chance }];
  }

  if (id === 'entity_properties' && node.entity === 'this' && node.predicate) {
    const checks: ScriptLootCondition[] = [];

    for (const [field, value] of Object.entries(node.predicate)) {
      if (field === 'nbt') {
        checks.push(...nbtChecks(entity, value));
      } else if (
        field === 'components'
        && value
        && typeof value === 'object'
        && !Array.isArray(value)
      ) {
        for (const [key, expected] of Object.entries(value)) {
          checks.push(componentCheck(entity, key, expected));
        }
      } else if (!(
        field === 'type_specific'
        && entity === 'sheep'
        && value
        && typeof value === 'object'
        && 'type' in value
        && value.type === 'minecraft:sheep'
        && Object.keys(value).length === 1
      )) {
        throw new UnmappedDrop(
          `Unsupported entity predicate field ${field} on ${entity}`,
        );
      }
    }

    return checks;
  }

  if (
    id === 'random_chance_with_enchanted_bonus'
    && node.enchantment === 'minecraft:looting'
  ) {
    const linear = node.enchanted_chance;

    if (
      linear?.type === 'minecraft:linear'
      && node.unenchanted_chance !== undefined
    ) {
      const { base, per_level_above_first: step } = linear;
      const chances = [
        node.unenchanted_chance,
        base,
        base + step,
        base + 2 * step,
      ];

      if (chances.every(Number.isFinite)) {
        return [
          {
            condition: 'core:table_bonus',
            enchantment: node.enchantment,
            chances: chances.map(c => Math.max(0, Math.min(1, c))),
          },
        ];
      }
    }
  }

  throw new UnmappedDrop(`Java condition requires a Bedrock mapping: ${id}`);
}
