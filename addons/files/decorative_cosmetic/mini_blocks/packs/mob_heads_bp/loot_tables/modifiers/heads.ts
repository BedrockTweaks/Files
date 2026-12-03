import modifiers from '@/data/mob-drop-modifiers.json';
import type { HeadDrop } from '@/data/mob-drop-types';
import manifest from '@/mob_heads_bp/manifest.json';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import type { LootModifier } from '@bedrock-core/server-runtime/loot';

export default [
  drop => drop.entity,
  drop => ({
    id: `${manifest.namespace}:${drop.entity}`,
    target: { source: 'entity_death', entity: drop.target },
    pools: drop.pools,
  }),
  modifiers,
] satisfies ManyTemplate<HeadDrop, LootModifier>;
