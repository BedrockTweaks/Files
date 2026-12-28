import { players, schema, type Collection, type Db } from '@bedrock-core/db';
import { createEngineDb } from '@bedrock-core/db/minecraft';
import type { Player } from '@minecraft/server';

export interface Cooldown {
  until: number;
}

export interface TeleportStorage {
  database: Db;
  cooldowns: Collection<Cooldown, Player>;
}

/** Each behavior pack owns its own persisted player collections, under its namespace. */
export function createTeleportStorage(namespace: string): TeleportStorage {
  const database = createEngineDb(namespace);
  const cooldowns = database.collection('cooldowns', {
    schema: schema<Cooldown>({ version: 1, defaults: { until: 0 } }),
    accept: players(),
  });

  return { database, cooldowns };
}
