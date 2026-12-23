import './main';
import { Direction, EquipmentSlot, Player, system, world, type Block, type Entity, type Vector3 } from '@minecraft/server';
import catalog from '../../../data/paintings.json';

const paintings = new Map(catalog.map(painting => [`bt_painting:${painting.id}`, painting]));
const recent = new Map<string, number>();
const normals: Partial<Record<Direction, Vector3>> = {
  [Direction.North]: { x: 0, y: 0, z: -1 }, [Direction.South]: { x: 0, y: 0, z: 1 },
  [Direction.East]: { x: 1, y: 0, z: 0 }, [Direction.West]: { x: -1, y: 0, z: 0 },
};

function safe<T>(operation: () => T): T | { error: string } {
  try {
    return operation();
  } catch (error) {
    return { error: String(error) };
  }
}

function log(kind: string, data: object): void {
  console.info(`[painting-probe] ${JSON.stringify({ tick: system.currentTick, time: Date.now(), kind, ...data })}`);
}

function blockInfo(block: Block): object {
  return { type: block.typeId, location: block.location, states: safe(() => block.permutation.getAllStates()) };
}

function entityInfo(entity: Entity): object {
  const painting = paintings.get(entity.typeId);

  return {
    id: entity.id, type: entity.typeId, location: safe(() => entity.location),
    rotation: safe(() => entity.getRotation()), bounds: safe(() => entity.getAABB()),
    size: painting && { width: painting.width, height: painting.height },
    wall: safe(() => entity.getDynamicProperty('wall')),
    hitboxVersion: safe(() => entity.getDynamicProperty('hitbox_version')),
  };
}

function planeIntersection(entity: Entity, eye: Vector3, view: Vector3): object | undefined {
  const painting = paintings.get(entity.typeId);
  const saved = entity.getDynamicProperty('wall');

  if (!painting || typeof saved !== 'string') {
    return undefined;
  }

  const wall: unknown = JSON.parse(saved);

  if (typeof wall !== 'object' || wall === null || !('face' in wall)) {
    return undefined;
  }

  const face = Object.values(Direction).find(value => value === wall.face);
  const normal = face && normals[face];

  if (!normal) {
    return { id: entity.id, wall, error: 'invalid wall face' };
  }

  const denominator = view.x * normal.x + view.z * normal.z;

  if (Math.abs(denominator) < 0.000001) {
    return { id: entity.id, wall, denominator, parallel: true };
  }

  const surface = denominator < 0 ? 0.03125 : -0.03125;
  const location = entity.location;
  const distance = ((location.x + normal.x * surface - eye.x) * normal.x
    + (location.z + normal.z * surface - eye.z) * normal.z) / denominator;
  const x = eye.x + view.x * distance - location.x;
  const y = eye.y + view.y * distance - location.y;
  const z = eye.z + view.z * distance - location.z;
  const across = x * normal.z - z * normal.x;

  return {
    id: entity.id, wall, denominator, distance, across, y,
    withinPainting: distance >= 0 && Math.abs(across) <= painting.width / 2 && y >= 0 && y <= painting.height,
  };
}

function playerContext(player: Player): { relevant: boolean; data: object } {
  const eye = player.getHeadLocation();
  const view = player.getViewDirection();
  const nearby = player.dimension.getEntities({ location: eye, maxDistance: 10 })
    .filter(entity => paintings.has(entity.typeId) || entity.typeId === 'minecraft:painting');
  const item = player.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand)?.typeId;
  const relevant = nearby.length > 0 || item?.startsWith('bt_painting:') === true
    || (recent.get(player.id) ?? -1) >= system.currentTick;

  if (nearby.length > 0 || item?.startsWith('bt_painting:') === true) {
    recent.set(player.id, system.currentTick + 120);
  }

  const rays = (ignoreBlockCollision: boolean): unknown => safe(() => player.getEntitiesFromViewDirection({
    maxDistance: 8, ignoreBlockCollision, excludeTypes: ['minecraft:player'],
  }).slice(0, 8).map(hit => ({ id: hit.entity.id, type: hit.entity.typeId, distance: hit.distance })));
  const blockRay = safe(() => {
    const hit = player.getBlockFromViewDirection({ maxDistance: 8, includePassableBlocks: true });

    return hit && { ...blockInfo(hit.block), face: hit.face, faceLocation: hit.faceLocation };
  });

  return { relevant, data: {
    player: player.id, dimension: player.dimension.id, gameMode: player.getGameMode(),
    position: player.location, eye, rotation: player.getRotation(), view, item,
    blockRay, entityRay: rays(false), entityRayIgnoringBlocks: rays(true),
    nearby: nearby.slice(0, 12).map(entityInfo),
    intersections: nearby.slice(0, 12).map(entity => safe(() => planeIntersection(entity, eye, view))),
    nearbyCount: nearby.length,
  } };
}

function playerLog(kind: string, player: Player, extra: object, force = false): void {
  try {
    const context = playerContext(player);

    if (force || context.relevant) {
      log(kind, { ...context.data, ...extra });
    }
  } catch (error) {
    log('probe-error', { event: kind, error: String(error) });
  }
}

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  playerLog('interact-before', event.player, {
    target: blockInfo(event.block), face: event.blockFace, faceLocation: event.faceLocation,
    itemUsed: event.itemStack?.typeId, first: event.isFirstEvent, cancelled: event.cancel,
  });
});

world.afterEvents.playerSwingStart.subscribe((event) => {
  playerLog('swing', event.player, { swingSource: event.swingSource, heldItem: event.heldItemStack?.typeId });
});

world.afterEvents.playerStartBreakingBlock.subscribe((event) => {
  playerLog('block-start', event.player, { target: blockInfo(event.block), face: event.face });
});

world.beforeEvents.playerBreakBlock.subscribe((event) => {
  playerLog('block-before', event.player, {
    target: blockInfo(event.block), itemUsed: event.itemStack?.typeId, cancelled: event.cancel,
  });
});

world.afterEvents.playerBreakBlock.subscribe((event) => {
  playerLog('block-after', event.player, {
    location: event.block.location, brokenType: event.brokenBlockPermutation.type.id,
    brokenStates: safe(() => event.brokenBlockPermutation.getAllStates()),
  });
});

world.afterEvents.entityHitBlock.subscribe((event) => {
  if (event.damagingEntity instanceof Player) {
    playerLog('hit-block', event.damagingEntity, {
      target: safe(() => blockInfo(event.hitBlock)), originalType: event.hitBlockPermutation.type.id, face: event.blockFace,
    });
  }
});

world.afterEvents.entityHitEntity.subscribe((event) => {
  if (event.damagingEntity instanceof Player) {
    playerLog('hit-entity', event.damagingEntity, { target: entityInfo(event.hitEntity) },
      paintings.has(event.hitEntity.typeId) || event.hitEntity.typeId === 'minecraft:painting');
  }
});

world.beforeEvents.entityHurt.subscribe((event) => {
  if (!paintings.has(event.hurtEntity.typeId) && event.hurtEntity.typeId !== 'minecraft:painting') {
    return;
  }

  safe(() => {
    const attacker = event.damageSource.damagingEntity;
    const extra = { target: entityInfo(event.hurtEntity), cause: event.damageSource.cause, damage: event.damage, cancelled: event.cancel };

    if (attacker instanceof Player) {
      playerLog('hurt-before', attacker, extra, true);
    } else {
      log('hurt-before', { ...extra, attacker: attacker && entityInfo(attacker) });
    }
  });
});

world.afterEvents.entitySpawn.subscribe((event) => {
  if (paintings.has(event.entity.typeId) || event.entity.typeId === 'minecraft:painting') {
    safe(() => log('spawn', { target: entityInfo(event.entity), cause: event.cause }));
  }
});

world.beforeEvents.entityRemove.subscribe((event) => {
  if (paintings.has(event.removedEntity.typeId) || event.removedEntity.typeId === 'minecraft:painting') {
    safe(() => log('remove-before', { target: entityInfo(event.removedEntity) }));
  }
});

system.run(() => log('ready', { version: 1 }));
