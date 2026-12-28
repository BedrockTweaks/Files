import type { Collection } from '@bedrock-core/db';
import type { Cooldown } from './storage';
import { system, world, type Dimension, type Player, type Vector3 } from '@minecraft/server';
import { snapshot, type Destination } from './location';
import { time } from './text';

function alive(player: Player): boolean {
  return player.isValid && (player.getComponent('minecraft:health')?.currentValue ?? 0) > 0;
}

function canContinue(player: Player, start: Destination, cancelOnMove = true): boolean {
  if (!alive(player) || player.dimension.id !== start.dimension) {
    return false;
  }

  if (!cancelOnMove) {
    return true;
  }

  const pos = player.location;
  const previous = start.location;

  return Math.hypot(pos.x - previous.x, pos.y - previous.y, pos.z - previous.z) < 0.1;
}

const hazards = new Set([
  'minecraft:lava', 'minecraft:flowing_lava', 'minecraft:water', 'minecraft:flowing_water',
  'minecraft:fire', 'minecraft:soul_fire', 'minecraft:magma', 'minecraft:cactus',
  'minecraft:powder_snow', 'minecraft:campfire', 'minecraft:soul_campfire',
  'minecraft:sweet_berry_bush', 'minecraft:wither_rose',
]);

export function safeFooting(dimension: Dimension, location: Vector3): boolean {
  const floor = dimension.getBlockFromRay({ ...location, y: location.y + 0.05 }, { x: 0, y: -1, z: 0 }, {
    maxDistance: 1.5,
    includeLiquidBlocks: true,
    includePassableBlocks: false,
  })?.block;

  return !!floor && !floor.isLiquid && !hazards.has(floor.typeId);
}

function hasBodyClearance(dimension: Dimension, location: Vector3): boolean {
  // Use native block raycasts to account for passable and partial-height blocks
  // as well as solid blocks occupying the player's standing volume.
  const radius = 0.29;
  const samples = [[0, 0], [-radius, -radius], [-radius, radius], [radius, -radius], [radius, radius]];

  if (location.y < dimension.heightRange.min || location.y + 1.8 >= dimension.heightRange.max) {
    return false;
  }

  return samples.every(([dx, dz]) => {
    const feet = { x: location.x + dx, y: location.y + 0.01, z: location.z + dz };
    const block = dimension.getBlock(feet);

    return !!block && !hazards.has(block.typeId) && !dimension.getBlockFromRay(feet, { x: 0, y: 1, z: 0 }, {
      maxDistance: 1.78,
      includePassableBlocks: false,
      includeLiquidBlocks: true,
    });
  });
}

export interface TeleportSettings {
  delay: number;
  cooldown: number;
  cancelOnMove?: boolean;
  crossDimension?: boolean;
}

export interface TeleportOptions {
  resolve?: (dimension: Dimension, destination: Destination) => Destination | undefined;
  onDeparture?: (player: Player, departure: Destination) => void;
}

export class Teleporter {
  private readonly pending = new Set<string>();
  private _areaCounter = 0;

  constructor(
    private readonly cooldowns: Collection<Cooldown, Player>,
    private readonly departed?: TeleportOptions['onDeparture'],
  ) {}

  remaining(player: Player): number {
    const until = this.cooldowns.for(player).get()?.until ?? 0;

    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  }

  async go(player: Player, target: Destination, settings: TeleportSettings, options: TeleportOptions = {}): Promise<boolean> {
    if (!alive(player)) {
      return false;
    }

    if (settings.crossDimension === false && target.dimension !== player.dimension.id) {
      player.sendMessage('Travel between dimensions is disabled.');

      return false;
    }

    const remaining = this.remaining(player);

    if (remaining > 0) {
      player.onScreenDisplay.setActionBar(`Teleport cooldown: ${time(`${remaining}s`)} remaining.`);

      return false;
    }

    if (this.pending.has(player.id)) {
      player.sendMessage('A teleport is already pending.');

      return false;
    }

    this.pending.add(player.id);
    let area: string | undefined;

    try {
      const start = snapshot(player);
      const delay = Math.max(0, Math.floor(settings.delay));

      if (delay > 0) {
        for (let tick = 0; tick < delay; tick++) {
          if (tick % 20 === 0) {
            player.onScreenDisplay.setActionBar(`${settings.cancelOnMove === false ? 'Teleporting in' : 'Stand still for'} ${time(`${Math.ceil((delay - tick) / 20)}s`)}`);
          }

          await system.waitTicks(1);

          if (!canContinue(player, start, settings.cancelOnMove)) {
            if (player.isValid) {
              player.sendMessage('Teleport cancelled because you moved.');
            }

            return false;
          }
        }
      }

      const dimension = world.getDimension(target.dimension);
      const { x, z } = target.location;
      const y = Math.max(dimension.heightRange.min, Math.min(dimension.heightRange.max - 1, target.location.y));
      const position = { x, y, z };

      if (!dimension.isChunkLoaded(position)) {
        const ticking = world.tickingAreaManager;
        const bounds = {
          dimension,
          from: { x: Math.floor(x) - 2, y, z: Math.floor(z) - 2 },
          to: { x: Math.floor(x) + 2, y, z: Math.floor(z) + 2 },
        };

        if (!ticking.hasCapacity(bounds)) {
          player.sendMessage('Destination is busy. Please try again.');

          return false;
        }

        area = `teleport_${++this._areaCounter}`;
        await ticking.createTickingArea(area, bounds);
      }

      if (!canContinue(player, start, settings.cancelOnMove)) {
        if (player.isValid) {
          player.sendMessage('Teleport cancelled because you moved.');
        }

        return false;
      }

      const resolved = options.resolve ? options.resolve(dimension, target) : target;

      if (!resolved || !safeFooting(dimension, resolved.location)) {
        player.sendMessage('No safe teleport destination was found.');

        return false;
      }

      if (!hasBodyClearance(dimension, resolved.location)) {
        player.sendMessage('The teleport destination is obstructed.');

        return false;
      }

      const departure = snapshot(player);

      if (!player.tryTeleport(resolved.location, {
        dimension,
        rotation: resolved.rotation,
        checkForBlocks: true,
        keepVelocity: false,
        forceProvidedPositionOnDimensionChange: dimension.id !== player.dimension.id,
      })) {
        player.sendMessage('The teleport destination is obstructed or unavailable.');

        return false;
      }

      // The move is committed; a reporting failure must not turn it into a retry.
      try {
        this.cooldowns.for(player).set({ until: Date.now() + Math.max(0, settings.cooldown) * 1000 });
        (options.onDeparture ?? this.departed)?.(player, departure);
        player.onScreenDisplay.setActionBar('Teleported.');
      } catch (error) {
        console.warn('[teleportation] Could not record teleport: ' + String(error));
      }

      return true;
    } catch (error) {
      if (player.isValid) {
        player.sendMessage('Teleport failed. Please try again.');
      }

      console.warn(`[teleportation] ${String(error)}`);

      return false;
    } finally {
      try {
        if (area && world.tickingAreaManager.hasTickingArea(area)) {
          world.tickingAreaManager.removeTickingArea(area);
        }
      } finally {
        this.pending.delete(player.id);
      }
    }
  }
}
