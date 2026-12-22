import { BlockPermutation, ItemStack } from '@minecraft/server';
import { register } from '@minecraft/server-gametest';
import type { Rotation } from './rotation.ts';
import { rotateBlock, WRENCH_ID } from './wrench.ts';

/**
 * Turns every listed block through its full cycle, then uses the wrench on one
 * with a simulated player.
 */
export function registerRotationTest(name: string, rotations: Readonly<Record<string, Rotation>>): void {
  register('wrench', name, (test) => {
    const position = { x: 1, y: 2, z: 1 };

    for (const [typeId, rotation] of Object.entries(rotations)) {
      const block = test.getBlock(position);

      block.setPermutation(BlockPermutation.resolve(typeId, { [rotation.state]: rotation.cycle[0] }));

      for (let step = 1; step <= rotation.cycle.length; step++) {
        const expected = rotation.cycle[step % rotation.cycle.length];

        rotateBlock(test.getBlock(position), rotation);
        const actual = test.getBlock(position).permutation.getAllStates()[rotation.state];

        test.assert(actual === expected, `${typeId}: expected ${expected}, got ${actual}`);
      }
    }

    const [typeId, rotation] = Object.entries(rotations)[0];
    const player = test.spawnSimulatedPlayer({ x: 1, y: 2, z: 3 }, `wrench_${name}`);

    test.setBlockType('minecraft:stone', { x: 1, y: 1, z: 1 });
    test.getBlock(position).setPermutation(BlockPermutation.resolve(typeId, { [rotation.state]: rotation.cycle[0] }));
    player.setItem(new ItemStack(WRENCH_ID), 0, true);

    test.startSequence()
      .thenIdle(5)
      .thenExecute(() => player.useItemInSlotOnBlock(0, position))
      .thenIdle(5)
      .thenExecute(() => {
        const actual = test.getBlock(position).permutation.getAllStates()[rotation.state];

        test.assert(actual === rotation.cycle[1], `wrench use on ${typeId} left ${actual}`);
      })
      .thenSucceed();
  }).structureName('rotation_wrenches:base').maxTicks(100).tag('wrench');
}
