import type { LootModifier } from '@bedrock-core/server-runtime/loot/types';

type EntityDrop = Extract<
  LootModifier,
  { target: { source: 'entity_death' | 'entity_drop' } }
>;
export type HeadPool = NonNullable<EntityDrop['pools']>[number];
export type HeadEntry = HeadPool['entries'][number];

export interface HeadDrop {
  entity: string;
  target: string;
  pools: HeadPool[];
}
