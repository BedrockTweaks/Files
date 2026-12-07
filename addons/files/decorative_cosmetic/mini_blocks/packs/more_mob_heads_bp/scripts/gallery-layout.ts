import type { Vector3 } from '@minecraft/server';

export const columns = 14;
export const cellWidth = 10;
export const cellDepth = 9;
export const cellHeight = 9;
const buttonX = 8;
const buttonZ = 1;

export function galleryCell(origin: Vector3, index: number): Vector3 {
  return {
    x: origin.x + index % columns * cellWidth,
    y: origin.y,
    z: origin.z + Math.floor(index / columns) * cellDepth,
  };
}

export function galleryButton(cell: Vector3): Vector3 {
  return { x: cell.x + buttonX, y: cell.y + 1, z: cell.z + buttonZ };
}

export function galleryView(cell: Vector3): Vector3 {
  const button = galleryButton(cell);

  return { x: button.x + 0.5, y: button.y, z: button.z - 0.5 };
}

export function galleryButtonIndex(
  origin: Vector3, position: Vector3, count: number,
): number | undefined {
  const x = position.x - origin.x;
  const z = position.z - origin.z;

  if (position.y !== origin.y + 1 || x < 0 || z < 0
    || x % cellWidth !== buttonX || z % cellDepth !== buttonZ) {
    return;
  }

  const column = Math.floor(x / cellWidth);
  const index = Math.floor(z / cellDepth) * columns + column;

  return column < columns && index < count ? index : undefined;
}
