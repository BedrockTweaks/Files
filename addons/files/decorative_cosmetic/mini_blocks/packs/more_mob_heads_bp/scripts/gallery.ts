import {
  BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType,
  CustomCommandStatus, Difficulty, EquipmentSlot, ItemStack, Player, system, world,
  type Dimension, type Entity, type Vector3,
} from '@minecraft/server';
import data from '@/data/mob-head-gallery.json';
import manifest from '../manifest.json';
import {
  cellDepth, cellHeight, cellWidth, columns, galleryButton, galleryButtonIndex,
  galleryCell, galleryView,
} from './gallery-layout.ts';

interface GalleryEntry {
  id: string;
  name: string;
  entity: string;
  properties: Record<string, string | boolean | undefined>;
  adultEvent?: string;
  variantEvents: string[];
  refreshEvents: string[];
  customName: string;
  note: string;
  pool: string;
  expected: { variant?: number; markVariant?: number; skinId?: number; color?: number };
}
interface GalleryState {
  dimension: string;
  origin: Vector3;
  ids: string[];
  built: number;
  status: 'building' | 'ready' | 'failed' | 'clearing';
  areas: string[];
}

const galleryEntries: GalleryEntry[] = data;
const galleryTag = `${manifest.namespace}_gallery:display`;
const galleryIndexKey = `${manifest.namespace}_gallery:index`;
const anchorKey = `${manifest.namespace}_gallery:anchor`;
const byId = new Map(galleryEntries.map(entry => [entry.id, entry]));
let cached: GalleryState | undefined;
let cachedText: string | undefined;
let busy = false;

function galleryState(): GalleryState | undefined {
  const value = world.getDynamicProperty(galleryTag);

  if (typeof value !== 'string') {
    return;
  }

  if (value === cachedText) {
    return cached;
  }

  const state: GalleryState = JSON.parse(value);

  if (!Array.isArray(state.ids) || !state.origin || !state.dimension) {
    return;
  }

  cachedText = value;
  cached = state;

  return state;
}

function save(state: GalleryState): void {
  cached = state;
  cachedText = JSON.stringify(state);
  world.setDynamicProperty(galleryTag, cachedText);
}

function fill(
  dimension: Dimension, origin: Vector3, from: Vector3, to: Vector3, type: string,
): void {
  const offset = (point: Vector3): Vector3 => ({
    x: point.x + origin.x, y: point.y + origin.y, z: point.z + origin.z,
  });

  dimension.fillBlocks(new BlockVolume(offset(from), offset(to)), type);
}

function anchor(entity: Entity, position: Vector3, index: number): void {
  entity.addTag(galleryTag);
  entity.setDynamicProperty(anchorKey, position);
  entity.setDynamicProperty(galleryIndexKey, index);
  entity.teleport(position, { rotation: { x: 0, y: 180 } });
  entity.getComponent('minecraft:movement')?.setCurrentValue(0);
  const flying = entity.getComponent('minecraft:flying_speed');

  if (flying) {
    flying.value = 0;
  }

  const health = entity.getComponent('minecraft:health');

  if (health) {
    for (const effect of ['resistance', 'fire_resistance', 'water_breathing']) {
      entity.addEffect(effect, 72000, { amplifier: 255, showParticles: false });
    }

    health.resetToMaxValue();
  }

  entity.extinguishFire();
}

function equipGalleryHead(player: Player, id: string): void {
  const entry = byId.get(id);
  const equipment = player.getComponent('minecraft:equippable');

  if (!entry || !equipment) {
    throw new Error('Gallery head or player is unavailable.');
  }

  const slots = [EquipmentSlot.Head, EquipmentSlot.Mainhand, EquipmentSlot.Offhand];

  for (const slot of slots) {
    if (!equipment.setEquipment(slot, new ItemStack(`${manifest.namespace}:${id}`))) {
      throw new Error(`Could not equip ${entry.name} in ${slot}.`);
    }
  }
}

function spawnSpecimen(
  dimension: Dimension, position: Vector3, entry: GalleryEntry, index: number,
): Entity | undefined {
  let mob: Entity | undefined;

  try {
    mob = dimension.spawnEntity(entry.entity, position, {
      initialPersistence: true, initialRotation: 180,
    });

    mob.addTag(galleryTag);

    if (entry.adultEvent && mob.hasComponent('minecraft:is_baby')) {
      mob.triggerEvent(entry.adultEvent);
    }

    for (const event of entry.variantEvents) {
      mob.triggerEvent(event);
    }

    for (const [name, value] of Object.entries(entry.properties)) {
      if (value !== undefined) {
        mob.setProperty(name, value);
      }
    }

    const color = mob.getComponent('minecraft:color');

    if (color && entry.expected.color !== undefined) {
      color.value = entry.expected.color;
    }

    mob.nameTag = entry.customName || `Vanilla: ${entry.name}`;
    anchor(mob, position, index);

    return mob;
  } catch (error) {
    if (mob?.isValid) {
      mob.remove();
    }

    console.warn(`Gallery reference unavailable for ${entry.id}: ${error}`);

    return undefined;
  }
}

async function buildGalleryCell(
  dimension: Dimension, origin: Vector3, entry: GalleryEntry, index: number,
): Promise<void> {
  fill(dimension, origin, { x: 0, y: 0, z: 0 },
    { x: cellWidth - 1, y: 0, z: cellDepth - 1 }, 'minecraft:smooth_quartz');
  fill(dimension, origin, { x: 0, y: 1, z: 2 },
    { x: 6, y: 7, z: cellDepth - 1 }, 'minecraft:barrier');
  fill(dimension, origin, { x: 1, y: 1, z: 3 },
    { x: 5, y: 6, z: cellDepth - 2 }, `minecraft:${entry.pool}`);

  if (entry.entity === 'minecraft:enderman') {
    fill(dimension, origin, { x: 0, y: 7, z: 2 },
      { x: 6, y: 7, z: cellDepth - 1 },
      'minecraft:smooth_quartz');
  }

  const buttonPosition = galleryButton(origin);
  const button = dimension.getBlock(buttonPosition);
  const label = dimension.getBlock({ ...buttonPosition, x: buttonPosition.x + 1 });

  if (!button || !label) {
    throw new Error('Gallery blocks are not loaded.');
  }

  button.setPermutation(BlockPermutation.resolve('minecraft:stone_button', {
    facing_direction: 1,
  }));
  label.setType('minecraft:standing_sign');
  const mobPosition = {
    x: origin.x + 3.5, y: origin.y + (entry.pool === 'water' ? 2 : 1),
    z: origin.z + 5.5,
  };

  const mob = spawnSpecimen(dimension, mobPosition, entry, index);
  const standPosition = { x: origin.x + 8.5, y: origin.y + 1, z: origin.z + 5.5 };
  const stand = dimension.spawnEntity('minecraft:armor_stand', standPosition, {
    initialPersistence: true, initialRotation: 180,
  });

  anchor(stand, standPosition, index);
  stand.nameTag = `${index + 1}. ${entry.name}`;

  const item = `${manifest.namespace}:${entry.id}`;

  for (const slot of ['slot.armor.head', 'slot.weapon.mainhand']) {
    stand.runCommand(`replaceitem entity @s ${slot} 0 ${item} 1`);
  }

  try {
    stand.runCommand(`replaceitem entity @s slot.weapon.offhand 0 ${item} 1`);
  } catch {
    // The main-hand copy is always present on armor stands.
  }

  await system.waitTicks(1);

  let note = 'Reference unavailable';

  if (mob?.isValid) {
    const appearance: Record<string, number | undefined> = {
      variant: mob.getComponent('minecraft:variant')?.value ?? 0,
      markVariant: mob.getComponent('minecraft:mark_variant')?.value ?? 0,
      skinId: mob.getComponent('minecraft:skin_id')?.value ?? 0,
      color: mob.getComponent('minecraft:color')?.value,
    };
    const matches = Object.entries(entry.expected).every(([key, value]) =>
      appearance[key] === value);

    note = entry.note || (matches ? '' : 'Reference variant differs');
  }

  const sign = label.getComponent('minecraft:sign');

  sign?.setText(`${index + 1}. ${entry.name}\nEquip head +\nboth hands\n${note}`);
  sign?.setWaxed(true);
}

function removeAreas(dimension: Dimension, state: GalleryState): void {
  for (const area of state.areas) {
    try {
      dimension.runCommand(`tickingarea remove ${area}`);
    } catch { /* The area can already have been removed by an operator. */ }
  }
}

async function createGallery(
  dimension: Dimension, origin: Vector3, entries: GalleryEntry[],
  progress?: (message: string) => void,
): Promise<GalleryState> {
  if (busy || galleryState()) {
    throw new Error('Clear the existing gallery first.');
  }

  if (!entries.length) {
    throw new Error('No matching heads.');
  }

  if (world.getDifficulty() === Difficulty.Peaceful) {
    throw new Error('Use /difficulty normal before creating the mob gallery.');
  }

  if (origin.y < dimension.heightRange.min
    || origin.y + cellHeight >= dimension.heightRange.max) {
    throw new Error('Not enough vertical space for the gallery.');
  }

  busy = true;
  const state: GalleryState = {
    dimension: dimension.id, origin, ids: entries.map(entry => entry.id),
    built: 0, status: 'building', areas: [],
  };
  const width = Math.min(columns, entries.length) * cellWidth;
  const depth = Math.ceil(entries.length / columns) * cellDepth;

  try {
    // The width can span ten chunks. Each band fits in ten chunks even when offset.
    const bandDepth = 144;

    for (let z = 0; z < depth; z += bandDepth) {
      const area = `bt_mh_gallery_${state.areas.length}`;

      const start = `${origin.x} ${origin.y} ${origin.z + z}`;
      const end = `${origin.x + width - 1} ${origin.y} `
        + `${origin.z + Math.min(depth, z + bandDepth) - 1}`;

      dimension.runCommand(`tickingarea add ${start} ${end} ${area} true`);
      state.areas.push(area);
    }

    save(state);
    await system.waitTicks(15);

    for (let index = 0; index < entries.length; index++) {
      const cell = galleryCell(origin, index);
      const occupied = dimension.getBlocks(new BlockVolume(cell, {
        x: cell.x + cellWidth - 1, y: cell.y + cellHeight - 1,
        z: cell.z + cellDepth - 1,
      }), { excludeTypes: ['minecraft:air'] });

      if (occupied.getCapacity()) {
        throw new Error(`Gallery space is occupied near ${cell.x}, ${cell.y}, ${cell.z}. `
          + 'Fly higher or use an empty area.');
      }

      if (index % columns === 0) {
        await system.waitTicks(1);
      }
    }

    for (const [index, entry] of entries.entries()) {
      state.built = index + 1;
      save(state);
      await buildGalleryCell(dimension, galleryCell(origin, index), entry, index);

      if (state.built % 16 === 0) {
        progress?.(`Gallery: ${state.built}/${entries.length}`);
      }
    }

    state.status = 'ready';
    save(state);

    return state;
  } catch (error) {
    if (!state.built) {
      removeAreas(dimension, state);
      world.setDynamicProperty(galleryTag, undefined);
    } else {
      state.status = 'failed';
      save(state);
    }

    throw error;
  } finally {
    busy = false;
  }
}

async function clearGallery(): Promise<void> {
  const state = galleryState();

  if (busy) {
    throw new Error('Wait for the current gallery operation to finish.');
  }

  if (!state) {
    return;
  }

  busy = true;
  const dimension = world.getDimension(state.dimension);

  try {
    state.status = 'clearing';
    save(state);

    for (const entity of dimension.getEntities({ tags: [galleryTag] })) {
      entity.remove();
    }

    for (let index = 0; index < state.built; index++) {
      fill(dimension, galleryCell(state.origin, index), { x: 0, y: 0, z: 0 },
        { x: cellWidth - 1, y: cellHeight - 1, z: cellDepth - 1 }, 'minecraft:air');
      await system.waitTicks(1);
    }

    removeAreas(dimension, state);
    world.setDynamicProperty(galleryTag, undefined);
  } finally {
    busy = false;
  }
}

function useGalleryButton(player: Player, position: Vector3): boolean {
  const state = galleryState();

  if (state?.dimension !== player.dimension.id) {
    return false;
  }

  const index = galleryButtonIndex(state.origin, position, state.built);

  if (index === undefined) {
    return false;
  }

  equipGalleryHead(player, state.ids[index]);
  player.sendMessage(`Equipped ${byId.get(state.ids[index])?.name}`
    + ' in your head and both hands.');

  return true;
}

export function registerGallery(): void {
  const gallerySource = (entity?: Entity): boolean => !!entity && (
    entity.hasTag(galleryTag)
    || entity.getComponent('minecraft:projectile')?.owner?.hasTag(galleryTag) === true
  );

  system.beforeEvents.startup.subscribe(({ customCommandRegistry: registry }) => {
    registry.registerCommand({
      name: 'mobheads:gallery',
      description: 'Build vanilla mob and equipped-head displays.',
      permissionLevel: CommandPermissionLevel.GameDirectors,
      optionalParameters: [{ name: 'filter', type: CustomCommandParamType.String }],
    }, (origin, filter?: string) => {
      const player = origin.sourceEntity;

      if (!(player instanceof Player)) {
        return { status: CustomCommandStatus.Failure,
          message: 'Run this command as a player.' };
      }

      system.run(() => {
        const needle = (filter ?? '').toLowerCase();
        const entries = galleryEntries.filter(entry =>
          entry.id.includes(needle) || entry.name.toLowerCase().includes(needle));
        const location = player.location;
        const start = { x: Math.floor(location.x / 16) * 16,
          y: Math.floor(location.y) + 2, z: Math.floor(location.z / 16) * 16 + 16 };

        const progress = (message: string): void => player.sendMessage(message);

        createGallery(player.dimension, start, entries, progress)
          .then(() => {
            player.teleport(galleryView(start), { rotation: { x: 0, y: 0 } });
            player.sendMessage(`Gallery ready: ${entries.length} heads. `
              + 'Display buttons equip your head and both hands. '
              + '/mobheads:galleryclear removes the gallery.');
          }).catch(error => player.sendMessage(String(error)));
      });

      return {
        status: CustomCommandStatus.Success, message: 'Preparing the head gallery…',
      };
    });
    registry.registerCommand({
      name: 'mobheads:galleryclear', description: 'Remove the generated head gallery.',
      permissionLevel: CommandPermissionLevel.GameDirectors,
    }, (origin) => {
      const player = origin.sourceEntity;

      system.run(() => {
        clearGallery().then(() => {
          if (player instanceof Player) {
            player.sendMessage('Head gallery removed.');
          }
        }).catch((error) => {
          if (player instanceof Player) {
            player.sendMessage(String(error));
          }
        });
      });

      return { status: CustomCommandStatus.Success };
    });
    registry.registerCommand({
      name: 'mobheads:gallerygoto', description: 'Visit a head in the current gallery.',
      permissionLevel: CommandPermissionLevel.GameDirectors,
      mandatoryParameters: [{ name: 'head', type: CustomCommandParamType.String }],
    }, (origin, needle: string) => {
      system.run(() => {
        const state = galleryState();
        const player = origin.sourceEntity;

        if (!state || !(player instanceof Player)) {
          return;
        }

        const index = state.ids.findIndex(id => id.includes(needle.toLowerCase()));

        if (index < 0 || index >= state.built) {
          player.sendMessage('That head is not in the current gallery.');

          return;
        }

        const cell = galleryCell(state.origin, index);

        player.teleport(galleryView(cell), {
          dimension: world.getDimension(state.dimension), rotation: { x: 0, y: 0 },
        });
      });

      return { status: CustomCommandStatus.Success };
    });
  });
  world.afterEvents.buttonPush.subscribe(({ block, source }) => {
    if (source instanceof Player) {
      useGalleryButton(source, block.location);
    }
  });
  world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (event.target.hasTag(galleryTag)) {
      event.cancel = true;
    }
  });
  world.beforeEvents.entityHurt.subscribe((event) => {
    if (event.hurtEntity.hasTag(galleryTag)
      || gallerySource(event.damageSource.damagingEntity)) {
      event.cancel = true;
    }
  });
  world.beforeEvents.explosion.subscribe((event) => {
    if (gallerySource(event.source)) {
      event.cancel = true;
    }
  });
  world.afterEvents.entitySpawn.subscribe(({ entity }) => {
    if (!entity.hasTag(galleryTag)
      && gallerySource(entity.getComponent('minecraft:projectile')?.owner)) {
      entity.remove();
    }
  });
  system.runInterval(() => {
    const state = galleryState();

    if (!state || state.status === 'clearing') {
      return;
    }

    const dimension = world.getDimension(state.dimension);

    for (const entity of dimension.getEntities({ tags: [galleryTag] })) {
      if (!entity.isValid) {
        continue;
      }

      const position = entity.getDynamicProperty(anchorKey);

      if (typeof position !== 'object' || !position) {
        continue;
      }

      entity.clearVelocity();
      entity.teleport(position, { rotation: { x: 0, y: 180 } });
      entity.extinguishFire();

      if (entity.typeId === 'minecraft:armor_stand'
        || (system.currentTick % 100 !== 0 && entity.typeId !== 'minecraft:pufferfish')) {
        continue;
      }

      const index = entity.getDynamicProperty(galleryIndexKey);
      const entry = typeof index === 'number' ? byId.get(state.ids[index]) : undefined;

      for (const event of entry?.refreshEvents ?? []) {
        entity.triggerEvent(event);
      }
    }
  }, 10);
}
