import { Buffer } from 'node:buffer';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'jsonc-parser';
import manifest from '../packs/more_mob_heads_bp/manifest.json' with { type: 'json' };

interface EventNode {
  add?: { component_groups: string[] };
  sequence?: EventNode[];
  randomize?: (EventNode & { weight?: number })[];
  first_valid?: EventNode[];
  trigger?: string;
}
interface NativeEntity {
  description: { identifier: string; properties?: Record<string, unknown> };
  component_groups: Record<string, Record<string, { value?: number }>>;
  events: Record<string, EventNode>;
}
type Tag = { type: 1 | 3 | 5; value: number }
  | { type: 4; value: bigint } | { type: 8; value: string }
  | { type: 9; subtype: number; value: Tag[] }
  | { type: 10; value: Record<string, Tag> };
const int = (value: number): Tag => ({ type: 3, value });
const byte = (value: number): Tag => ({ type: 1, value });
const text = (value: string): Tag => ({ type: 8, value });
const compound = (value: Record<string, Tag>): Tag => ({ type: 10, value });
const list = (subtype: number, value: Tag[]): Tag => ({ type: 9, subtype, value });
const ints = (value: number[]): Tag => list(3, value.map(int));
const floats = (value: number[]): Tag =>
  list(5, value.map(value => ({ type: 5, value })));

function stringBytes(value: string): Buffer {
  const content = Buffer.from(value), length = Buffer.alloc(2);

  length.writeUInt16LE(content.length);

  return Buffer.concat([length, content]);
}

function payload(tag: Tag): Buffer {
  const data = Buffer.alloc(tag.type === 4 ? 8 : 4);

  switch (tag.type) {
    case 1: return Buffer.from([tag.value & 255]);
    case 3: data.writeInt32LE(tag.value);

      return data;
    case 4: data.writeBigInt64LE(tag.value);

      return data;
    case 5: data.writeFloatLE(tag.value);

      return data;
    case 8: return stringBytes(tag.value);
    case 9:
      data.writeInt32LE(tag.value.length);

      return Buffer.concat([
        Buffer.from([tag.subtype]), data, ...tag.value.map(payload),
      ]);
    case 10:
      return Buffer.concat([
        ...Object.entries(tag.value).flatMap(([name, value]) => [
          Buffer.from([value.type]), stringBytes(name), payload(value),
        ]), Buffer.from([0]),
      ]);
  }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const samples = process.argv[2];

if (!samples) {
  throw new Error('Usage: yarn gallery:prepare <bedrock-samples directory>');
}

const catalog: { id: string; kind: string; name: string }[] = JSON.parse(
  await readFile(path.join(root, 'data/catalog.json'), 'utf8'),
);
const upstream: { catalog: { entries: { id: string; source: string }[] } }
  = JSON.parse(await readFile(
    path.join(root, 'data/upstream/vanilla-tweaks.json'), 'utf8',
  ));
const sourceById = new Map(upstream.catalog.entries.map(entry => [entry.id, entry]));
const directory = path.join(
  root, 'packs/more_mob_heads_bp/structures', manifest.namespace, 'gallery',
);
const colors = [
  'white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray',
  'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black',
];
const professions = [
  'villager', 'farmer', 'fisherman', 'shepherd', 'fletcher', 'librarian',
  'cartographer', 'cleric', 'armorer', 'weaponsmith', 'toolsmith', 'butcher',
  'leatherworker', 'mason', 'nitwit',
];
const aliases: Record<string, string> = {
  evoker: 'evocation_illager', illusioner: 'evocation_illager',
  tropical_fish: 'tropicalfish', villager: 'villager_v2',
  zombie_villager: 'zombie_villager_v2', zombified_piglin: 'zombie_pigman',
};
const result = [];
const nativeEntities = new Map<string, NativeEntity>();
const nativeDirectory = path.join(samples, 'behavior_pack/entities');

for (const file of await readdir(nativeDirectory)) {
  if (!file.endsWith('.json')) {
    continue;
  }

  const document: { 'minecraft:entity': NativeEntity } = parse(
    await readFile(path.join(nativeDirectory, file), 'utf8'),
  );
  const entity = document['minecraft:entity'];

  entity.events ??= {};
  nativeEntities.set(entity.description.identifier, entity);
}

await mkdir(directory, { recursive: true });

for (const head of catalog.filter(entry => entry.kind === 'mob_head')) {
  const source = sourceById.get(head.id)?.source;
  const entityName = source?.match(/entities\/([^/.]+)(?:\/[^.]*)?\.json$/)?.[1];

  if (!entityName) {
    throw new Error(`Missing native entity source for ${head.id}`);
  }

  const type = head.id.includes('wither_projectile')
    ? 'wither'
    : aliases[entityName] ?? entityName;
  const native = nativeEntities.get(`minecraft:${type}`);

  if (!native) {
    throw new Error(`Missing vanilla entity: ${type}`);
  }

  const groups = native.component_groups ?? {};
  const appearance = (name: string): boolean => Object.keys(groups[name] ?? {})
    .some(key => /minecraft:(variant|mark_variant|skin_id|color|color2)$/.test(key));

  const collect = (node: EventNode | undefined, depth = 0): string[] => {
    if (!node || depth > 12) {
      return [];
    }

    const choice = node.randomize?.toSorted((a, b) =>
      (b.weight ?? 1) - (a.weight ?? 1))[0];

    return [
      ...node.add?.component_groups ?? [],
      ...(node.sequence ?? []).flatMap(node => collect(node, depth + 1)),
      ...collect(choice, depth + 1),
      ...collect(node.first_valid?.at(-1), depth + 1),
      ...collect(node.trigger ? native.events[node.trigger] : undefined, depth + 1),
    ];
  };

  const base = [...new Set([
    ...collect(native.events['minecraft:entity_spawned']),
    ...collect(native.events['minecraft:ageable_grow_up'] ?? native.events.grow_up),
  ])].filter(name => !appearance(name)
    && !groups[name]?.['minecraft:is_baby']
    && !groups[name]?.['minecraft:transformation']
    && !/baby|jockey|invulnerable|zombification/.test(name));
  const selected: string[] = [];
  const refreshEvents: string[] = [];
  const properties: Record<string, string | boolean> = {};
  let variant: number | undefined;
  let markVariant: number | undefined;
  let skinId: number | undefined;
  let color: number | undefined;
  let customName = '';
  let note = '';
  const bare = head.id.replace(/_head(?:_[0-9a-f]+)?$/, '');

  const event = (id: string): void => {
    if (!native.events[id]) {
      throw new Error(`${type}: missing event ${id}`);
    }

    selected.push(...collect(native.events[id]));
  };

  const group = (name: string): void => {
    if (!groups[name]) {
      throw new Error(`${type}: missing group ${name}`);
    }

    selected.push(name);
  };

  const byVariant = (value: number): void => {
    variant = value;
    const name = Object.keys(groups).find(name =>
      groups[name]['minecraft:variant']?.value === value);

    if (name) {
      selected.push(name);
    }
  };

  if (type === 'wolf') {
    event(`minecraft:spawn_wild_${bare.replace(/^angry_/, '').replace('_wolf', '')}`);

    if (bare.startsWith('angry_')) {
      event('minecraft:become_angry');
      refreshEvents.push('minecraft:become_angry');
    }
  } else if (type === 'cat') {
    const coat: Record<string, string> = {
      black: 'black', tuxedo: 'tuxedo', ginger: 'red', british_shorthair: 'british',
    };
    const name = bare.replace('_cat', '');

    group(`minecraft:cat_${coat[name] ?? name}`);
  } else if (type === 'rabbit') {
    const coats: Record<string, number> = {
      brown: 0, white: 1, black: 2, black_and_white: 3, gold: 4,
      salt_and_pepper: 5, toast: 0, the_killer_bunny: 1,
    };

    byVariant(coats[bare.replace('_rabbit', '')]);

    if (bare === 'toast_rabbit') {
      customName = 'Toast';
    }

    if (bare === 'the_killer_bunny') {
      note = 'Java-only variant; white rabbit reference';
    }
  } else if (type === 'horse') {
    const coat = bare.replace('_horse', '').replace('dark_brown', 'darkbrown');

    event(`minecraft:make_${coat}`);
    markVariant = 0;
  } else if (type === 'llama' || type === 'trader_llama') {
    group(`minecraft:llama_${bare.replace('_trader_llama', '').replace('_llama', '')}`);
    markVariant = type === 'trader_llama' ? 1 : 0;
  } else if (type === 'sheep') {
    group('minecraft:sheep_white');
    color = colors.indexOf(bare.replace('_sheep', ''));

    if (bare === 'jeb_sheep') {
      color = 0;
      customName = 'jeb_';
    }
  } else if (type === 'axolotl') {
    group(`axolotl_${bare.replace('_axolotl', '')}`);
  } else if (type === 'parrot') {
    byVariant(['red', 'blue', 'green', 'light_blue', 'gray']
      .indexOf(bare.replace('_parrot', '')));
  } else if (type === 'panda') {
    if (bare === 'panda') {
      byVariant(0);
    } else {
      event(`minecraft:panda_${bare.replace('_panda', '')}`);
    }
  } else if (['cow', 'chicken', 'pig'].includes(type)) {
    properties['minecraft:climate_variant'] = bare.split('_')[0];
  } else if (type === 'frog') {
    event(`spawn_${bare.replace('_frog', '')}`);
  } else if (type === 'fox') {
    byVariant(bare === 'snow_fox' ? 1 : 0);
  } else if (type === 'mooshroom') {
    event(`minecraft:become_${bare.startsWith('brown_') ? 'brown' : 'red'}_adult`);
  } else if (type === 'villager_v2' || type === 'zombie_villager_v2') {
    const profession = bare.replace(/^zombie_/, '').replace(/_villager$/, '');

    byVariant(professions.indexOf(profession));
    markVariant = 0;
  } else if (type === 'bee') {
    if (bare.includes('pollinated')) {
      event('collected_nectar');
    }

    if (bare.startsWith('angry_')) {
      event('attacked');
      refreshEvents.push('attacked');
    }
  } else if (type === 'copper_golem') {
    properties['minecraft:oxidation_level'] = bare === 'copper_golem'
      ? 'unoxidized'
      : bare.replace('_copper_golem', '');
    properties['minecraft:is_waxed'] = true;
  } else if (type === 'zombie_nautilus') {
    properties['minecraft:variant'] = bare.startsWith('coral_') ? 'coral' : 'default';
  } else if (type === 'strider') {
    event(bare.startsWith('cold_') ? 'start_suffocating' : 'stop_suffocating');
  } else if (type === 'pufferfish') {
    event('minecraft:to_full_puff');
    refreshEvents.push('minecraft:to_full_puff');
  } else if (type === 'slime' || type === 'magma_cube') {
    byVariant(1);
  } else if (type === 'creeper') {
    event('minecraft:become_charged');
  } else if (type === 'snow_golem') {
    event('minecraft:on_sheared');
  } else if (type === 'goat' && bare === 'screaming_goat') {
    event('minecraft:born_screamer');
  } else if (type === 'shulker') {
    byVariant(16);
  }

  if (entityName === 'illusioner') {
    note = 'Java-only mob; evoker reference';
  }

  if (head.id.includes('wither_projectile')) {
    note = 'Projectile head; wither reference';
  }

  for (const name of selected) {
    const components = groups[name];

    variant ??= components['minecraft:variant']?.value;
    markVariant ??= components['minecraft:mark_variant']?.value;
    skinId ??= components['minecraft:skin_id']?.value;
  }

  if (variant !== undefined && variant < 0) {
    throw new Error(`${head.id}: invalid variant`);
  }

  if (color !== undefined && color < 0) {
    throw new Error(`${head.id}: invalid color`);
  }

  const values: Record<string, Tag> = {
    identifier: text(`minecraft:${type}`),
    Pos: floats([0.5, 0, 0.5]), Rotation: floats([180, 0]),
    UniqueID: { type: 4, value: -1n }, IsBaby: byte(0), Persistent: byte(1),
    Silent: byte(1), Invulnerable: byte(1),
    Variant: int(variant ?? 0), MarkVariant: int(markVariant ?? 0),
    SkinID: int(skinId ?? 0),
    Color: byte(color ?? 0), Color2: byte(0),
    definitions: list(8,
      [native.description.identifier, ...new Set([...base, ...selected])]
        .map(value => text('+' + value))),
    Tags: list(8, [text(`${manifest.namespace}:gallery`)]),
  };

  if (customName) {
    values.CustomName = text(customName);
  }

  if (type === 'tadpole') {
    values.Age = int(-2147483648);
  }

  for (const key of Object.keys(properties)) {
    if (!native.description.properties?.[key]) {
      throw new Error(`${head.id}: missing native property ${key}`);
    }
  }

  const structure = compound({
    format_version: int(1), size: ints([1, 1, 1]),
    structure_world_origin: ints([0, 0, 0]),
    structure: compound({
      block_indices: list(9, [ints([-1]), ints([-1])]),
      entities: list(10, [compound(values)]),
      palette: compound({ default: compound({
        block_palette: list(10, []), block_position_data: compound({}),
      }) }),
    }),
  });

  await writeFile(path.join(directory, `${head.id}.mcstructure`), Buffer.concat([
    Buffer.from([10, 0, 0]), payload(structure),
  ]));
  result.push({
    id: head.id, name: head.name, entity: native.description.identifier,
    properties, refreshEvents, customName, note,
    pool: ['axolotl', 'cod', 'salmon', 'pufferfish', 'tropicalfish', 'squid',
      'glow_squid', 'guardian', 'elder_guardian', 'dolphin', 'tadpole',
      'nautilus', 'zombie_nautilus'].includes(type)
      ? 'water'
      : type === 'strider' && bare === 'strider' ? 'lava' : 'air',
    expected: { ...(variant !== undefined && { variant }),
      ...(markVariant !== undefined && { markVariant }),
      ...(skinId !== undefined && { skinId }),
      ...(color !== undefined && { color }) },
  });
}

await writeFile(path.join(root, 'data/mob-head-gallery.json'),
  JSON.stringify(result, null, 2) + '\n');
console.info(`Prepared ${result.length} vanilla gallery specimens.`);
