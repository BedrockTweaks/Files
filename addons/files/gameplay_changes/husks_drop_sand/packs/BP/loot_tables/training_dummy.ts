import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import type { LootTable } from '@bedrock-core/server/plugin';
import manifest from '../manifest.json';

// The native filename includes the pack namespace so it can coexist with other add-ons.
export default [
  namespace => `${namespace}_training_dummy.json`,
  namespace => ({
    id: `${namespace}:training_dummy`,
    pools: [{
      rolls: 1,
      entries: [{
        type: 'item',
        name: 'minecraft:copper_ingot',
        functions: [{ function: 'set_count', count: 2 }],
      }],
    }],
  }),
  [manifest.namespace],
] satisfies ManyTemplate<string, LootTable>;
