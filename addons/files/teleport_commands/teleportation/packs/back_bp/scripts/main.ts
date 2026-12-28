import { registerConfig } from '@bedrock-core/config';
import { players, schema } from '@bedrock-core/db';
import { registerGuides } from '@bedrock-core/guides/server';
import { core } from '@bedrock-core/server';
import { API as homes } from '@bedrock-tweaks/teleportation/homes';
import { API as spawn } from '@bedrock-tweaks/teleportation/spawn';
import { API as tpa } from '@bedrock-tweaks/teleportation/tpa';
import { world, type Player } from '@minecraft/server';
import { playerCommand } from '../../../shared/commands';
import { destination, isPlayer, snapshot, type Destination } from '../../../shared/location';
import { Teleporter } from '../../../shared/teleport';
import manifest from '../manifest.json';

import { createTeleportStorage } from '../../../shared/storage';

interface BackDocument { previous?: Destination }

export const { config } = core.register({
  manifest,
  guides: registerGuides(),
  config: registerConfig({
    world: {
      delay: { type: 'number', label: 'Teleport delay (ticks)', default: 0, min: 0, max: 1200, step: 1 },
      cooldown: { type: 'number', label: 'Cooldown (seconds)', default: 0, min: 0, max: 86400, step: 1 },
      cancelOnMove: { type: 'boolean', label: 'Cancel on movement', default: true },
      crossDimension: { type: 'boolean', label: 'Allow cross-dimensional travel', default: true },
      death: { type: 'boolean', label: 'Record death locations', default: false },
    },
  }),
});

export const storage = createTeleportStorage(core.namespace);

const teleporter = new Teleporter(storage.cooldowns);
const locations = storage.database.collection('locations', {
  schema: schema<BackDocument>({ version: 1 }),
  accept: players(),
});

export function recordDeparture(player: Player, departure: Destination): void {
  locations.for(player).set({ previous: departure });
}

export function previousLocation(player: Player): Destination | undefined {
  return locations.for(player).get()?.previous;
}

// A pack that is not installed never emits, so subscribing to it is harmless.
for (const source of [homes, spawn, tpa]) {
  source.departed.subscribe(({ playerId, departure }) => {
    const player = world.getEntity(playerId);
    const previous = destination(departure);

    if (previous && isPlayer(player) && player.isValid) {
      recordDeparture(player, previous);
    }
  });
}

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  if (!config.world.death.get() || !isPlayer(deadEntity) || !deadEntity.isValid) {
    return;
  }

  const player = deadEntity;

  recordDeparture(player, snapshot(player));
});

export async function goBack(player: Player): Promise<boolean> {
  const previous = previousLocation(player);

  if (!previous) {
    player.sendMessage('You have nowhere to go back to.');

    return false;
  }

  return teleporter.go(player, previous, {
    delay: config.world.delay.get(),
    cooldown: config.world.cooldown.get(),
    cancelOnMove: config.world.cancelOnMove.get(),
    crossDimension: config.world.crossDimension.get(),
  }, { onDeparture: recordDeparture });
}

playerCommand(core.id, 'back', 'Return to your previous teleport location', [], async (player) => {
  await goBack(player);
});
