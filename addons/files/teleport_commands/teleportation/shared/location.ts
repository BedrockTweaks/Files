import { world, type Player, type Vector2, type Vector3 } from '@minecraft/server';

export function isPlayer(value: unknown): value is Player {
  return value !== null && typeof value === 'object' && 'typeId' in value && value.typeId === 'minecraft:player';
}

export interface Destination {
  dimension: string;
  location: Vector3;
  rotation: Vector2;
}

export function snapshot(player: Player): Destination {
  return {
    dimension: player.dimension.id,
    location: { ...player.location },
    rotation: { ...player.getRotation() },
  };
}

export function destination(value: unknown): Destination | undefined {
  if (!value || typeof value !== 'object') {
    return;
  }

  const data = value as Partial<Destination>;

  if (typeof data.dimension !== 'string' || !data.location || !data.rotation) {
    return;
  }

  const { x, y, z } = data.location;

  if (![x, y, z, data.rotation.x, data.rotation.y].every(Number.isFinite)) {
    return;
  }

  try {
    world.getDimension(data.dimension);
  } catch {
    return;
  }

  return { dimension: data.dimension, location: { x, y, z }, rotation: { ...data.rotation } };
}
