import { type Block, BlockPermutation, system, world } from '@minecraft/server';
import { type Face, nextState, type Rotation } from './rotation.ts';

export const WRENCH_ID = 'bt:wrench';

/** The sound Vanilla Tweaks plays to the player when a wrench turns a block. */
const TURN_SOUND = 'item.spyglass.use';

/**
 * The client swings the arm when the block interaction or the item use runs, so
 * the event is cancelled only where the interaction would do something unwanted.
 * A sneaking player never triggers a block's interaction.
 */
const OPENS_SCREEN: readonly string[] = ['minecraft:dispenser', 'minecraft:dropper', 'minecraft:hopper', 'minecraft:crafter'];

/** Their interaction only changes states, which are written back before turning. */
const CHANGES_STATE: readonly string[] = [
  'minecraft:unpowered_repeater', 'minecraft:powered_repeater',
  'minecraft:unpowered_comparator', 'minecraft:powered_comparator',
];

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

/**
 * Turn the block one step, keeping its other states and its block entity.
 * Returns whether it turned.
 */
export function rotateBlock(block: Block, rotation: Rotation, clicked: Face, step: 1 | -1 = 1): boolean {
  const states = block.permutation.getAllStates();
  const current = states[rotation.state];
  const next = nextState(rotation, typeof current === 'string' ? current : Number(current), clicked, step);

  if (next === undefined) {
    return false;
  }

  block.setPermutation(BlockPermutation.resolve(block.typeId, { ...states, [rotation.state]: next }));

  return true;
}

/**
 * Using the wrench on a listed block rotates it instead of running the block's
 * own interaction. Sneaking rotates it the opposite way.
 */
export function registerWrench(rotations: Readonly<Record<string, Rotation>>): void {
  world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const { block, blockFace, itemStack, player } = event;

    if (itemStack?.typeId !== WRENCH_ID || !rotationFor(block, rotations)) {
      return;
    }

    const step = player.isSneaking ? -1 : 1;

    const opensScreen = !player.isSneaking && OPENS_SCREEN.includes(block.typeId);
    const changesState = !player.isSneaking && CHANGES_STATE.includes(block.typeId);
    const states = block.permutation.getAllStates();

    // Holding the button repeats the event; only the press rotates.
    event.cancel = opensScreen || (changesState && !event.isFirstEvent);

    if (!event.isFirstEvent) {
      return;
    }

    system.run(() => {
      if (!block.isValid) {
        return;
      }

      const rotation = rotationFor(block, rotations);

      if (rotation) {
        if (changesState) {
          // Restores what the block's own interaction changed.
          block.setPermutation(BlockPermutation.resolve(block.typeId, states));
        }

        if (rotateBlock(block, rotation, blockFace, step)) {
          player.playSound(TURN_SOUND);
        }
      }
    });
  });
}
