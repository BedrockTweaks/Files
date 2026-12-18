import { registerGuides, type Guides } from '@bedrock-core/guides/server';
import { core } from '@bedrock-core/server-runtime';
import { world } from '@minecraft/server';
import manifest from '../manifest.json';

export function registerMobHeads(commands = true): Guides {
  return core.register({ manifest, guides: registerGuides({ commands }) }).guides;
}

// Vanilla exposes the anger group transition for both mobs through entity data events.
world.afterEvents.dataDrivenEntityTrigger.subscribe(
  (event) => {
    const { entity } = event;

    // A lethal hit can trigger anger at zero health before loot reads the tag.
    if (!entity.isValid || entity.getComponent('minecraft:health')?.currentValue === 0) {
      return;
    }

    const group
      = entity.typeId === 'minecraft:bee' ? 'angry_bee' : 'minecraft:wolf_angry';
    const tag = `${manifest.namespace}:angry`;

    for (const change of event.getModifiers()) {
      if (change.removedComponentGroups?.includes(group)) {
        entity.removeTag(tag);
      }

      if (change.addedComponentGroups?.includes(group)) {
        entity.addTag(tag);
      }
    }
  },
  { entityTypes: ['minecraft:bee', 'minecraft:wolf'] },
);
