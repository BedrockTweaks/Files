import { BlockPermutation, Direction, ItemStack } from '@minecraft/server';
import { register } from '@minecraft/server-gametest';
import './main.ts';
import { REDSTONE_ROTATIONS } from '../../../lib/rotation.ts';
import { registerRotationTest } from '../../../lib/gametest.ts';
import { rotationFor, WRENCH_ID } from '../../../lib/wrench.ts';

registerRotationTest('redstone', REDSTONE_ROTATIONS);

register('wrench', 'extended_piston', (test) => {
  const position = { x: 1, y: 2, z: 1 };

  test.getBlock(position).setPermutation(BlockPermutation.resolve('minecraft:piston', { facing_direction: 1 }));
  test.assert(rotationFor(test.getBlock(position), REDSTONE_ROTATIONS) !== undefined, 'a retracted piston rotates');
  test.setBlockType('minecraft:redstone_block', { x: 1, y: 1, z: 1 });
  test.succeedWhen(() => {
    test.assert(rotationFor(test.getBlock(position), REDSTONE_ROTATIONS) === undefined, 'an extended piston does not rotate');
  });
}).structureName('rotation_wrenches:base').maxTicks(100).tag('wrench');

register('wrench', 'clicked_face', (test) => {
  const position = { x: 1, y: 2, z: 1 };
  const player = test.spawnSimulatedPlayer({ x: 1, y: 2, z: 3 }, 'wrench_face');

  test.setBlockType('minecraft:stone', { x: 1, y: 1, z: 1 });
  test.getBlock(position).setPermutation(BlockPermutation.resolve('minecraft:observer', { 'minecraft:facing_direction': 'north' }));
  player.setItem(new ItemStack(WRENCH_ID), 0, true);

  test.startSequence()
    .thenIdle(5)
    .thenExecute(() => player.useItemInSlotOnBlock(0, position, Direction.Up))
    .thenIdle(5)
    .thenExecute(() => {
      const facing = test.getBlock(position).permutation.getAllStates()['minecraft:facing_direction'];

      test.assert(facing === 'east', `clicking the top left the observer facing ${facing}`);
    })
    .thenSucceed();
}).structureName('rotation_wrenches:base').maxTicks(100).tag('wrench');

/** The piston table matches the side the arm comes out of. */
register('wrench', 'piston_faces', (test) => {
  const origin = test.worldBlockLocation({ x: 1, y: 2, z: 1 });
  const at = { x: origin.x, y: origin.y + 20, z: origin.z };
  const offsets = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
  const beside = (face: number): { x: number; y: number; z: number } => ({ x: at.x + offsets[face][0], y: at.y + offsets[face][1], z: at.z + offsets[face][2] });
  const dimension = test.getDimension();
  let sequence = test.startSequence();

  REDSTONE_ROTATIONS['minecraft:piston'].faces?.forEach((value, face) => {
    // Power from a side the arm does not use.
    const power = beside(face < 2 ? 2 : 0);

    sequence = sequence
      .thenExecute(() => {
        offsets.forEach((_, side) => dimension.setBlockType(beside(side), 'minecraft:air'));
        dimension.setBlockType(at, 'minecraft:air');
        dimension.getBlock(at)?.setPermutation(BlockPermutation.resolve('minecraft:piston', { facing_direction: Number(value) }));
      })
      .thenIdle(2)
      .thenExecute(() => dimension.setBlockType(power, 'minecraft:redstone_block'))
      .thenIdle(8)
      .thenExecute(() => {
        test.assert(dimension.getBlock(beside(face))?.typeId === 'minecraft:piston_arm_collision', `piston ${value} has no arm on face ${face}`);
        dimension.setBlockType(power, 'minecraft:air');
      })
      .thenIdle(6);
  });

  sequence.thenExecute(() => dimension.setBlockType(at, 'minecraft:air')).thenSucceed();
}).structureName('rotation_wrenches:base').maxTicks(200).tag('wrench');
