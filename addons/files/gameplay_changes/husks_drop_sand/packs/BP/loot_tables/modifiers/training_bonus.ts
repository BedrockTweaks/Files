import type { LootModifier } from '@bedrock-core/server/plugin';
import manifest from '../../manifest.json';

// The bonus applies only to tagged training dummies owned by this add-on.
export default {
  id: `${manifest.namespace}:training_bonus`,
  target: { source: 'entity_death', entity: `${manifest.namespace}:training_dummy` },
  conditions: [{ condition: 'core:entity_has_tag', tag: 'training_bonus' }],
  pools: [{ rolls: 1, entries: [{ type: 'item', name: 'minecraft:emerald' }] }],
} satisfies LootModifier;
