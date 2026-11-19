export function preciseRotation(yaw: number): number {
  return Math.round(((yaw % 360 + 360) % 360) / 22.5) % 16;
}
