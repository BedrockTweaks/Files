import { BlockPermutation, system } from '@minecraft/server';
import { preciseRotation } from '@content/scripts/rotation';

export function registerPlacement(namespace: string): void {
  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent(`${namespace}:head_rotation`, {
      beforeOnPlayerPlace(event) {
        const face = event.permutationToPlace.getState('minecraft:block_face');

        if (!event.player || (face !== 'up' && face !== 'down')) {
          return;
        }

        event.permutationToPlace = BlockPermutation.resolve(event.permutationToPlace.type.id, {
          ...event.permutationToPlace.getAllStates(),
          [`${namespace}:rotation`]: preciseRotation(event.player.getRotation().y),
        });
      },
    });
  });
}
