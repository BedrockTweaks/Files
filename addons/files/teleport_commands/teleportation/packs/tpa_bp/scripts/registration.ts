import { registerGuides } from '@bedrock-core/guides/server';
import { registerConfig, type ConfigApp } from '@bedrock-core/config';
import { core, registerModule } from '@bedrock-core/server';
import manifest from '../manifest.json';
import { API } from './api';
import { createTeleportStorage } from '../../../shared/storage';
import { Teleporter } from '../../../shared/teleport';

const configDef = {
  player: {
    allowRequests: { type: 'boolean', label: 'Receive teleport requests', default: true },
  },
  world: {
    timeout: { type: 'number', label: 'Request lifetime (seconds)', default: 60, min: 5, max: 300, step: 1 },
    delay: { type: 'number', label: 'Teleport delay (ticks)', default: 0, min: 0, max: 1200, step: 1 },
    cooldown: { type: 'number', label: 'Cooldown (seconds)', default: 0, min: 0, max: 86400, step: 1 },
    cancelOnMove: { type: 'boolean', label: 'Cancel on movement', default: true },
    crossDimension: { type: 'boolean', label: 'Allow cross-dimensional travel', default: true },
  },
} as const;

export let config: ConfigApp<typeof configDef>;
export let teleporter: Teleporter;

/** Registers the pack. main.ts calls it: screens import this file and are also evaluated at build time. */
export function start(): void {
  const registered = core.register({
    manifest,
    departures: registerModule(API),
    guides: registerGuides(),
    config: registerConfig(configDef),
  });
  const storage = createTeleportStorage(core.namespace);

  config = registered.config;
  teleporter = new Teleporter(storage.cooldowns, (player, departure) => API.departed.emit({ playerId: player.id, departure }));
}
