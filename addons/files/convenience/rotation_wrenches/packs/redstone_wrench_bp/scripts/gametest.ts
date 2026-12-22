import { BlockPermutation } from '@minecraft/server';
import { register } from '@minecraft/server-gametest';
import './main.ts';
import { REDSTONE_ROTATIONS } from '../../../lib/rotation.ts';
import { registerRotationTest } from '../../../lib/gametest.ts';
import { rotationFor } from '../../../lib/wrench.ts';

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
