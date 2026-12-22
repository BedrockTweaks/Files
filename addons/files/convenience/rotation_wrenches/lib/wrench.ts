import { type Block, BlockPermutation, system, world } from '@minecraft/server';
import { nextValue, type Rotation } from './rotation.ts';

export const WRENCH_ID = 'bt:c_rotation_wrench.wrench';

/** An extended piston has its arm on a neighboring block; turning it would orphan the arm. */
function isExtendedPiston(block: Block): boolean {
  const arm = block.typeId === 'minecraft:piston'
    ? 'minecraft:piston_arm_collision'
    : block.typeId === 'minecraft:sticky_piston' ? 'minecraft:sticky_piston_arm_collision' : undefined;

  if (!arm) {
    return false;
  }

  return [block.above(), block.below(), block.north(), block.south(), block.east(), block.west()]
    .some(neighbor => neighbor?.typeId === arm);
}

export function rotationFor(block: Block, rotations: Readonly<Record<string, Rotation>>): Rotation | undefined {
  return Object.hasOwn(rotations, block.typeId) && !isExtendedPiston(block) ? rotations[block.typeId] : undefined;
}

/** Turn the block one step, keeping its other states and its block entity. */
export function rotateBlock(block: Block, { state, cycle }: Rotation): void {
  const states = block.permutation.getAllStates();
  const current = states[state];
  const next = nextValue(cycle, typeof current === 'string' ? current : Number(current));

  block.setPermutation(BlockPermutation.resolve(block.typeId, { ...states, [state]: next }));
}

/**
 * Using the wrench on a listed block rotates it instead of running the block's
 * own interaction. Sneaking leaves the interaction untouched.
 */
export function registerWrench(rotations: Readonly<Record<string, Rotation>>): void {
  world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const { block, itemStack, player } = event;

    if (itemStack?.typeId !== WRENCH_ID || player.isSneaking || !rotationFor(block, rotations)) {
      return;
    }

    event.cancel = true;

    // Holding the button repeats the event; only the press rotates.
    if (!event.isFirstEvent) {
      return;
    }

    system.run(() => {
      if (!block.isValid) {
        return;
      }

      const rotation = rotationFor(block, rotations);

      if (rotation) {
        rotateBlock(block, rotation);
      }
    });
  });
}
