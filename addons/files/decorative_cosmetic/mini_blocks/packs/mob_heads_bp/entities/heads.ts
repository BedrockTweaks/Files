import type { EntityDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import sources from '@data/vanilla.json';
import drops from '@data/mob-drops.json';
import type { MobDrop } from '@mob_heads_bp/loot_tables/mob_drops/heads';

const snapshots: Record<string, Record<string, unknown>> = sources;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function mobEntity(rule: MobDrop): EntityDocument {
  if (!rule.entityFile) {
    throw new Error(`No entity override needed: ${rule.entity}`);
  }

  const document = structuredClone(snapshots[rule.entityFile]);

  if (!document) {
    throw new Error(`Missing vanilla entity snapshot: ${rule.entityFile}`);
  }

  const behavior = document['minecraft:entity'];

  if (!record(behavior) || !record(behavior.components)) {
    throw new Error(`Invalid native entity: ${rule.entityFile}`);
  }

  const description = behavior.description;

  if (
    typeof document.format_version !== 'string'
    || !record(description)
    || typeof description.identifier !== 'string'
  ) {
    throw new Error('Invalid native entity description');
  }

  return {
    ...document,
    'format_version': document.format_version,
    'minecraft:entity': {
      ...behavior,
      description: { ...description, identifier: description.identifier },
      components: { ...behavior.components, 'minecraft:loot': { table: rule.path } },
    },
  };
}

export default [
  (rule: MobDrop) => rule.entityFile?.split('/').at(-1) ?? rule.entity,
  mobEntity,
  drops.filter(rule => rule.entityFile !== undefined),
] satisfies ManyTemplate<MobDrop, EntityDocument>;
