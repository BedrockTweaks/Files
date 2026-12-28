import { GameMode, type Vector3 } from '@minecraft/server';
import { spawnSimulatedPlayer, type SimulatedPlayer, type Test } from '@minecraft/server-gametest';

export function point(test: Test, x: number): Vector3 {
  const pos = test.worldLocation({ x, y: 2, z: 2 });
  const dimension = test.getDimension();

  dimension.getBlock({ ...pos, y: pos.y - 1 })?.setType('minecraft:stone');
  dimension.getBlock(pos)?.setType('minecraft:air');
  dimension.getBlock({ ...pos, y: pos.y + 1 })?.setType('minecraft:air');

  return { x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 };
}

export function playerAt(test: Test, name: string, x: number): SimulatedPlayer {
  return spawnSimulatedPlayer({ ...point(test, x), dimension: test.getDimension() }, name, GameMode.Survival);
}

export function near(a: Vector3, b: Vector3): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1;
}
