import { core } from '@bedrock-core/server-runtime';
import { world } from '@minecraft/server';
import manifest from '../manifest.json';

core.register({ manifest });

world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  if (entity.typeId === 'minecraft:phantom') {
    entity.remove();
  }
});
