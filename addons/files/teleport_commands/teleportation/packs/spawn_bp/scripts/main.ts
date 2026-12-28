import { world, type Dimension, type Player } from '@minecraft/server';
import { registerGuides } from '@bedrock-core/guides/server';
import { registerConfig } from '@bedrock-core/config';
import { core, registerModule } from '@bedrock-core/server';
import manifest from '../manifest.json';
import { API } from './api';
import { playerCommand } from '../../../shared/commands';
import type { Destination } from '../../../shared/location';
import { safeFooting, Teleporter } from '../../../shared/teleport';
import { createTeleportStorage } from '../../../shared/storage';

const { config } = core.register({
  manifest,
  departures: registerModule(API),
  guides: registerGuides(),
  config: registerConfig({
    world: {
      delay: { type: 'number', label: 'Teleport delay (ticks)', default: 0, min: 0, max: 1200, step: 1 },
      cooldown: { type: 'number', label: 'Cooldown (seconds)', default: 0, min: 0, max: 86400, step: 1 },
      cancelOnMove: { type: 'boolean', label: 'Cancel on movement', default: true },
      crossDimension: { type: 'boolean', label: 'Allow cross-dimensional travel', default: true },
    },
  }),
});

const storage = createTeleportStorage(core.namespace);

const teleporter = new Teleporter(storage.cooldowns, (player, departure) => API.departed.emit({ playerId: player.id, departure }));

function safeSpawn(dimension: Dimension, x: number, y: number, z: number): boolean {
  const { min, max } = dimension.heightRange;

  if (y <= min || y + 1 >= max || !dimension.isChunkLoaded({ x, y, z })) {
    return false;
  }

  const feet = dimension.getBlock({ x, y, z });
  const head = dimension.getBlock({ x, y: y + 1, z });

  return safeFooting(dimension, { x, y, z }) && !!feet?.isAir && !!head?.isAir;
}

export function resolveSpawn(dimension: Dimension, target: Destination): Destination | undefined {
  const { x, y, z } = target.location;

  if (safeSpawn(dimension, x, y, z)) {
    return target;
  }

  // World spawn can carry the engine's automatic-height sentinel. Search the
  // central column first, then the surrounding columns for a clear landing.
  for (let radius = 0; radius <= 2; radius++) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) {
          continue;
        }

        const column = { x: x + dx, z: z + dz };

        if (!dimension.isChunkLoaded({ ...column, y: dimension.heightRange.min })) {
          continue;
        }

        const top = dimension.getTopmostBlock(column);

        if (top && safeSpawn(dimension, column.x, top.location.y + 1, column.z)) {
          return { ...target, location: { ...column, y: top.location.y + 1 } };
        }
      }
    }
  }

  return undefined;
}

export async function goSpawn(player: Player): Promise<boolean> {
  const location = world.getDefaultSpawnLocation();

  return teleporter.go(player, {
    dimension: 'minecraft:overworld',
    location: { x: Math.floor(location.x) + 0.5, y: location.y, z: Math.floor(location.z) + 0.5 },
    rotation: player.getRotation(),
  }, {
    delay: config.world.delay.get(),
    cooldown: config.world.cooldown.get(),
    cancelOnMove: config.world.cancelOnMove.get(),
    crossDimension: config.world.crossDimension.get(),
  }, { resolve: resolveSpawn });
}

playerCommand(core.id, 'spawn', 'Teleport to the world spawn', [], async (player) => {
  await goSpawn(player);
});
