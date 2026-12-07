import type { Vector3 } from '@minecraft/server';

export const columns = 8;
export const cellWidth = 16;
export const cellDepth = 12;
export const cellHeight = 9;

export function galleryCell(origin: Vector3, index: number): Vector3 {
  return {
    x: origin.x + index % columns * cellWidth,
    y: origin.y,
    z: origin.z + Math.floor(index / columns) * cellDepth,
  };
}

export function galleryButtonIndex(
  origin: Vector3, position: Vector3, count: number,
): number | undefined {
  const x = position.x - origin.x;
  const z = position.z - origin.z;

  if (position.y !== origin.y + 1 || x < 0 || z < 0
    || x % cellWidth !== 11 || z % cellDepth !== 1) {
    return;
  }

  const column = Math.floor(x / cellWidth);
  const index = Math.floor(z / cellDepth) * columns + column;

  return column < columns && index < count ? index : undefined;
}
