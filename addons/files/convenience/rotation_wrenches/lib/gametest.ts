import { BlockPermutation, ItemStack } from '@minecraft/server';
import { register } from '@minecraft/server-gametest';
import { FACES, nextState, type Rotation } from './rotation.ts';
import { rotateBlock, WRENCH_ID } from './wrench.ts';

/**
 * Turns every listed block through its full cycle and one step backwards, or from every facing around
 * every clicked face, then uses the wrench on one with a simulated player.
 */
export function registerRotationTest(name: string, rotations: Readonly<Record<string, Rotation>>): void {
  register('wrench', name, (test) => {
    const position = { x: 1, y: 2, z: 1 };

    const cycling = Object.entries(rotations).filter(([, rotation]) => !rotation.faces);

    for (const [typeId, rotation] of Object.entries(rotations)) {
      for (const value of rotation.faces ?? []) {
        for (const face of FACES) {
          for (const step of [1, -1] as const) {
            test.getBlock(position).setPermutation(BlockPermutation.resolve(typeId, { [rotation.state]: value }));
            const turned = rotateBlock(test.getBlock(position), rotation, face, step);
            const expected = nextState(rotation, value, face, step);
            const actual = test.getBlock(position).permutation.getAllStates()[rotation.state];

            test.assert(turned === (expected !== undefined) && actual === (expected ?? value), `${typeId} ${value} clicked ${face} ${step}: got ${actual}`);
          }
        }
      }
    }

    for (const [typeId, rotation] of cycling) {
      const block = test.getBlock(position);

      block.setPermutation(BlockPermutation.resolve(typeId, { [rotation.state]: rotation.cycle[0] }));

      for (let step = 1; step <= rotation.cycle.length; step++) {
        const expected = rotation.cycle[step % rotation.cycle.length];

        rotateBlock(test.getBlock(position), rotation, 'Up');
        const actual = test.getBlock(position).permutation.getAllStates()[rotation.state];

        test.assert(actual === expected, `${typeId}: expected ${expected}, got ${actual}`);
      }
    }

    for (const [typeId, rotation] of cycling) {
      test.getBlock(position).setPermutation(BlockPermutation.resolve(typeId, { [rotation.state]: rotation.cycle[0] }));
      rotateBlock(test.getBlock(position), rotation, 'Up', -1);
      const actual = test.getBlock(position).permutation.getAllStates()[rotation.state];
      const expected = rotation.cycle[rotation.cycle.length - 1];

      test.assert(actual === expected, `${typeId} backwards: expected ${expected}, got ${actual}`);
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
        const delay = test.getBlock(position).permutation.getAllStates().repeater_delay;

        test.assert(delay === undefined || delay === 0, `wrench use changed the delay to ${delay}`);
      })
      .thenIdle(20)
      .thenExecute(() => {
        player.stopUsingItem();
        player.useItemInSlot(0);
      })
      .thenIdle(5)
      .thenExecute(() => {
        const held = player.getComponent('minecraft:inventory')?.container.getItem(0);

        test.assert(held?.typeId === WRENCH_ID, 'using the wrench consumed it');
        test.assertEntityPresentInArea('minecraft:snowball', false);
      })
      .thenSucceed();
  }).structureName('rotation_wrenches:base').maxTicks(100).tag('wrench');
}
