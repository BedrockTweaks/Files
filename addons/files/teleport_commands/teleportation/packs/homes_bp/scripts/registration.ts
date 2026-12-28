import { registerGuides } from '@bedrock-core/guides/server';
import { registerConfig, type ConfigApp } from '@bedrock-core/config';
import { players, schema, type Collection } from '@bedrock-core/db';
import { core, registerModule } from '@bedrock-core/server';
import type { Player } from '@minecraft/server';
import manifest from '../manifest.json';
import { API } from './api';
import type { Home } from './homes';
import { createTeleportStorage } from '../../../shared/storage';
import { Teleporter } from '../../../shared/teleport';

const configDef = {
  world: {
    limit: { type: 'number', label: 'Maximum homes per player', default: 3, min: 0, max: 100, step: 1 },
    delay: { type: 'number', label: 'Teleport delay (ticks)', default: 0, min: 0, max: 1200, step: 1 },
    cooldown: { type: 'number', label: 'Cooldown (seconds)', default: 0, min: 0, max: 86400, step: 1 },
    cancelOnMove: { type: 'boolean', label: 'Cancel on movement', default: true },
    crossDimension: { type: 'boolean', label: 'Allow cross-dimensional travel', default: true },
  },
} as const;

interface HomeDocument {
  homes: Home[];
}

export let config: ConfigApp<typeof configDef>;
export let homeDocuments: Collection<HomeDocument, Player>;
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
  homeDocuments = storage.database.collection('homes', {
    schema: schema<HomeDocument>({ version: 1, defaults: { homes: [] } }),
    accept: players(),
  });
}
