import { registerGuides } from '@bedrock-core/guides/server';
import { core } from '@bedrock-core/server';
import { DimensionTypes, Direction, EntityDamageCause, EntitySwingSource, EquipmentSlot, GameMode, ItemStack, Player, system, world, type Entity, type Vector3 } from '@minecraft/server';
import catalog from '../../../data/paintings.json';
import manifest from '../manifest.json';

core.register({ manifest, guides: registerGuides() });

const paintings = new Map(catalog.map(entry => [`bt_painting:${entry.id}`, entry]));
const pendingBreaks = new Set<string>();
const protectedBlocks = new Map<string, { dimension: string; location: Vector3; expires: number }>();
const protectionTicks = 30;
const faces: Partial<Record<Direction, { normal: Vector3; across: Vector3; rotation: number }>> = {
  [Direction.North]: { normal: { x: 0, y: 0, z: -1 }, across: { x: -1, y: 0, z: 0 }, rotation: 180 },
  [Direction.South]: { normal: { x: 0, y: 0, z: 1 }, across: { x: 1, y: 0, z: 0 }, rotation: 0 },
  [Direction.East]: { normal: { x: 1, y: 0, z: 0 }, across: { x: 0, y: 0, z: -1 }, rotation: -90 },
  [Direction.West]: { normal: { x: -1, y: 0, z: 0 }, across: { x: 0, y: 0, z: 1 }, rotation: 90 },
};

function parseWall(saved: string): (Vector3 & { face: Direction }) | undefined {
  try {
    const value: unknown = JSON.parse(saved);

    if (typeof value !== 'object' || value === null || !('x' in value) || !('y' in value)
      || !('z' in value) || !('face' in value) || typeof value.x !== 'number'
      || typeof value.y !== 'number' || typeof value.z !== 'number') { return undefined; }

    const face = Object.values(Direction).find(direction => direction === value.face);

    return face ? { x: value.x, y: value.y, z: value.z, face } : undefined;
  } catch {
    return undefined;
  }
}

function footprintDirection(entity: Entity, wall: Vector3, across: Vector3, width: number): number {
  if (width % 2 !== 0) {
    return 1;
  }

  const delta = (entity.location.x - wall.x - 0.5) * across.x
    + (entity.location.z - wall.z - 0.5) * across.z;

  return delta < 0 ? -1 : 1;
}

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  itemComponentRegistry.registerCustomComponent('bt_painting:place', {
    onUseOn({ source, block, blockFace, itemStack }) {
      const painting = paintings.get(itemStack.typeId);
      const face = faces[blockFace];

      if (!(source instanceof Player) || !painting || !face) {
        return;
      }

      const first = -Math.floor((painting.width - 1) / 2);
      const bottom = block.y - Math.floor((painting.height - 1) / 2);
      const start = block.x * face.across.x + block.z * face.across.z + first;
      const plane = block.x * face.normal.x + block.z * face.normal.z;

      for (const other of block.dimension.getEntities({ families: ['painting_picker'], location: block.location, maxDistance: 8 })) {
        const otherPainting = paintings.get(other.typeId);
        const saved = other.getDynamicProperty('wall');

        if (!otherPainting || typeof saved !== 'string') {
          continue;
        }

        const otherWall = parseWall(saved);

        if (otherWall?.face !== blockFace || otherWall.x * face.normal.x + otherWall.z * face.normal.z !== plane) {
          continue;
        }

        const otherFirst = -Math.floor((otherPainting.width - 1) / 2);
        const direction = footprintDirection(other, otherWall, face.across, otherPainting.width);
        const otherStart = otherWall.x * face.across.x + otherWall.z * face.across.z
          + (direction === 1 ? otherFirst : -otherFirst - otherPainting.width + 1);

        const otherBottom = Math.round(other.location.y);

        if (start < otherStart + otherPainting.width && otherStart < start + painting.width
          && bottom < otherBottom + otherPainting.height && otherBottom < bottom + painting.height) {
          return;
        }
      }

      for (let x = 0; x < painting.width; x++) {
        for (let y = 0; y < painting.height; y++) {
          const wall = {
            x: block.x + face.across.x * (first + x),
            y: bottom + y,
            z: block.z + face.across.z * (first + x),
          };
          const support = block.dimension.getBlock(wall);
          const space = block.dimension.getBlock({ x: wall.x + face.normal.x, y: wall.y, z: wall.z + face.normal.z });

          if (!support || support.isAir || support.isLiquid || !space?.isAir) {
            return;
          }
        }
      }

      const offset = first + painting.width / 2 - 0.5;
      const entity = block.dimension.spawnEntity(itemStack.typeId, {
        x: block.x + 0.5 + face.across.x * offset + face.normal.x * 0.53125,
        y: bottom,
        z: block.z + 0.5 + face.across.z * offset + face.normal.z * 0.53125,
      }, {
        initialRotation: face.rotation,
        spawnEvent: face.across.x ? 'bt_painting:wall_x' : 'bt_painting:wall_z',
      });

      entity.setDynamicProperty('wall', JSON.stringify({ x: block.x, y: block.y, z: block.z, face: blockFace }));
      entity.setDynamicProperty('hitbox_version', 4);
      block.dimension.playSound('block.itemframe.place', entity.location);

      if (source.getGameMode() !== GameMode.Creative) {
        const equipment = source.getComponent('minecraft:equippable');

        if (equipment) {
          if (itemStack.amount === 1) {
            equipment.setEquipment(EquipmentSlot.Mainhand);
          } else {
            itemStack.amount--;
            equipment.setEquipment(EquipmentSlot.Mainhand, itemStack);
          }
        }
      }
    },
  });
});

function breakPainting(entity: Entity, drop: boolean): void {
  if (!entity.isValid) {
    return;
  }

  const dimension = entity.dimension;
  const painting = paintings.get(entity.typeId);
  const location = entity.location;

  if (drop && world.gameRules.doEntityDrops) {
    dimension.spawnItem(new ItemStack(entity.typeId), location);
  }

  dimension.playSound('block.itemframe.break', location);
  dimension.spawnParticle('bt_painting:break', {
    ...location, y: location.y + (painting?.height ?? 1) / 2,
  });
  entity.remove();
}

function queueBreak(entity: Entity, drop: boolean): void {
  if (pendingBreaks.has(entity.id)) {
    return;
  }

  const id = entity.id;

  pendingBreaks.add(id);
  system.run(() => {
    pendingBreaks.delete(id);
    breakPainting(entity, drop);
  });
}

function protectBlock(player: Player, location: Vector3): void {
  const playerId = player.id;
  const guard = { dimension: player.dimension.id, location, expires: system.currentTick + protectionTicks };

  protectedBlocks.set(playerId, guard);

  const cleanup = (): void => {
    if (protectedBlocks.get(playerId) !== guard) {
      return;
    }

    const remaining = guard.expires - system.currentTick;

    if (remaining >= 0) {
      system.runTimeout(cleanup, remaining + 1);
    } else {
      protectedBlocks.delete(playerId);
    }
  };

  system.runTimeout(cleanup, protectionTicks + 1);
}

world.afterEvents.playerSwingStart.subscribe((event) => {
  if (event.swingSource !== EntitySwingSource.Mine) {
    return;
  }

  const guard = protectedBlocks.get(event.player.id);

  if (!guard || guard.expires < system.currentTick || guard.dimension !== event.player.dimension.id) {
    return;
  }

  const block = event.player.getBlockFromViewDirection({ maxDistance: 8, includePassableBlocks: true })?.block.location;

  if (guard.location.x === block?.x && guard.location.y === block.y && guard.location.z === block.z) {
    guard.expires = system.currentTick + protectionTicks;
  }
});

world.afterEvents.playerLeave.subscribe(event => protectedBlocks.delete(event.playerId));

world.beforeEvents.playerBreakBlock.subscribe((event) => {
  const player = event.player;
  const block = event.block.location;
  const protectedBlock = protectedBlocks.get(player.id);

  if (protectedBlock && protectedBlock.expires >= system.currentTick && protectedBlock.dimension === player.dimension.id
    && protectedBlock.location.x === block.x && protectedBlock.location.y === block.y && protectedBlock.location.z === block.z) {
    event.cancel = true;
    protectedBlock.expires = system.currentTick + protectionTicks;

    return;
  }

  protectedBlocks.delete(player.id);

  const painting = findPaintingHit(player, block);

  if (painting) {
    event.cancel = true;
    protectBlock(player, block);
    queueBreak(painting, player.getGameMode() !== GameMode.Creative);
  }
});

world.afterEvents.playerStartBreakingBlock.subscribe(({ player, block }) => {
  const painting = findPaintingHit(player, block.location);

  if (painting) {
    protectBlock(player, block.location);
    queueBreak(painting, player.getGameMode() !== GameMode.Creative);
  }
});

function findPaintingHit(player: Player, block: Vector3): Entity | undefined {
  const blockHit = player.getBlockFromViewDirection({ maxDistance: 8, includePassableBlocks: true });

  if (!blockHit) {
    return;
  }

  const hitLocation = blockHit.block.location;
  const sameBlock = hitLocation.x === block.x && hitLocation.y === block.y && hitLocation.z === block.z;
  const eye = player.getHeadLocation();
  const view = player.getViewDirection();
  const blockDistance = Math.hypot(
    hitLocation.x + blockHit.faceLocation.x - eye.x,
    hitLocation.y + blockHit.faceLocation.y - eye.y,
    hitLocation.z + blockHit.faceLocation.z - eye.z,
  );
  let closest: Entity | undefined;
  let closestDistance = blockDistance;

  for (const entity of player.dimension.getEntities({ families: ['painting_picker'], location: eye, maxDistance: 10 })) {
    const painting = paintings.get(entity.typeId);
    const saved = entity.getDynamicProperty('wall');
    const wall = typeof saved === 'string' ? parseWall(saved) : undefined;
    const face = wall && faces[wall.face];

    if (!painting || !face) {
      continue;
    }

    const denominator = view.x * face.normal.x + view.z * face.normal.z;

    if (Math.abs(denominator) < 0.000001) {
      continue;
    }

    if (!sameBlock) {
      const centerX = block.x + 0.5 - entity.location.x;
      const centerZ = block.z + 0.5 - entity.location.z;
      const blockAcross = centerX * face.across.x + centerZ * face.across.z;
      const blockDepth = centerX * face.normal.x + centerZ * face.normal.z;

      if (denominator >= 0 || blockDepth > -0.5 || blockDepth < -1.6
        || Math.abs(blockAcross) >= painting.width / 2 + 0.5
        || block.y >= entity.location.y + painting.height || block.y + 1 <= entity.location.y) {
        continue;
      }
    }

    const surface = denominator < 0 ? 0.03125 : -0.03125;
    const distance = ((entity.location.x + face.normal.x * surface - eye.x) * face.normal.x
      + (entity.location.z + face.normal.z * surface - eye.z) * face.normal.z) / denominator;

    if (distance < 0 || distance >= closestDistance) {
      continue;
    }

    const x = eye.x + view.x * distance - entity.location.x;
    const y = eye.y + view.y * distance - entity.location.y;
    const z = eye.z + view.z * distance - entity.location.z;
    const across = x * face.across.x + z * face.across.z;

    if (Math.abs(across) <= painting.width / 2 && y >= 0 && y <= painting.height) {
      closest = entity;
      closestDistance = distance;
    }
  }

  return closest;
}

world.beforeEvents.entityHurt.subscribe((event) => {
  const entity = event.hurtEntity;

  if (!paintings.has(entity.typeId)) {
    return;
  }

  event.cancel = true;

  const attacker = event.damageSource.damagingEntity;
  const cause = event.damageSource.cause;
  const drop = !(attacker instanceof Player && attacker.getGameMode() === GameMode.Creative)
    && cause !== EntityDamageCause.entityExplosion && cause !== EntityDamageCause.blockExplosion;

  if (attacker instanceof Player && cause === EntityDamageCause.entityAttack) {
    const block = attacker.getBlockFromViewDirection({ maxDistance: 8, includePassableBlocks: true })?.block.location;

    if (block) {
      protectBlock(attacker, block);
    }
  }

  queueBreak(entity, drop);
});

system.runInterval(() => {
  for (const { typeId } of DimensionTypes.getAll()) {
    const dimension = world.getDimension(typeId);

    for (const entity of dimension.getEntities({ families: ['painting_picker'] })) {
      const painting = paintings.get(entity.typeId);
      const saved = entity.getDynamicProperty('wall');

      if (!painting || typeof saved !== 'string') {
        continue;
      }

      const wall = parseWall(saved);
      const face = wall && faces[wall.face];

      if (!face || !wall) {
        continue;
      }

      if (entity.getDynamicProperty('hitbox_version') !== 4) {
        entity.setRotation({ x: 0, y: face.rotation });
        entity.triggerEvent('bt_painting:clear_hitbox');
        entity.triggerEvent(face.across.x ? 'bt_painting:wall_x' : 'bt_painting:wall_z');
        entity.setDynamicProperty('hitbox_version', 4);
      }

      const first = -Math.floor((painting.width - 1) / 2);
      const direction = footprintDirection(entity, wall, face.across, painting.width);
      let unsupported = false;

      for (let x = 0; x < painting.width && !unsupported; x++) {
        for (let y = 0; y < painting.height; y++) {
          const block = dimension.getBlock({ x: wall.x + face.across.x * (first + x) * direction, y: Math.round(entity.location.y) + y, z: wall.z + face.across.z * (first + x) * direction });

          if (block && (block.isAir || block.isLiquid)) {
            unsupported = true;
            break;
          }
        }
      }

      if (unsupported) {
        breakPainting(entity, true);
      }
    }
  }
}, 20);
