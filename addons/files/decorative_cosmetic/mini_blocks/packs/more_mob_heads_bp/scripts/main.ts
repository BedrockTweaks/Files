import { core } from '@bedrock-core/server-runtime';
import { world } from '@minecraft/server';
import manifest from '../manifest.json';
import { registerGallery } from './gallery.ts';

core.register({ manifest });
registerGallery();

// Vanilla exposes the anger group transition for both mobs through entity data events.
world.afterEvents.dataDrivenEntityTrigger.subscribe(
  (event) => {
    const { entity } = event;

    if (!entity.isValid) {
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
