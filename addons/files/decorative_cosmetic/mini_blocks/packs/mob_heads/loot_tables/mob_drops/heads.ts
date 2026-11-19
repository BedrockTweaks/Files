import sources from '@data/vanilla.json';
import drops from '@data/mob-drops.json';
export interface MobDrop {
  entity: string;
  id: string;
  path: string;
  basePath?: string;
  pool: NonNullable<LootTable['pools']>[number];
  entityFile?: string;
}

const snapshots: Record<string, Record<string, unknown>> = sources;

export function mobTable(rule: MobDrop): LootTable {
  const source = snapshots[rule.basePath ?? rule.path];

  if (!source) {
    throw new Error(`Missing vanilla loot snapshot: ${rule.path}`);
  }

  const pools = source.pools ?? [];

  if (!Array.isArray(pools)) {
    throw new Error(`Invalid vanilla loot snapshot: ${rule.path}`);
  }

  return defineTemplate('bp/loot_tables', { ...structuredClone(source), pools: [...structuredClone(pools), rule.pool] });
}

export default [(rule: MobDrop) => rule.path.split('/').at(-1) ?? rule.entity, mobTable, drops] satisfies Many<MobDrop, LootTable>;
