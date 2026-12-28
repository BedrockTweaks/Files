import { registerGuides } from '@bedrock-core/guides/server';
import { core } from '@bedrock-core/server';
import { world } from '@minecraft/server';
import { WRENCH_ID } from '../../../lib/wrench.ts';
import manifest from '../manifest.json';

core.register({ manifest, guides: registerGuides() });

// The wrench is throwable only for the swing; nothing is ever thrown.
world.beforeEvents.itemUse.subscribe((event) => {
  if (event.itemStack.typeId === WRENCH_ID) {
    event.cancel = true;
  }
});
