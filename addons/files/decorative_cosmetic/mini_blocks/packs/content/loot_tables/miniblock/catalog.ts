import { catalog, type Decoration } from '@content/lib/catalog';
import { blockLoot } from '@content/loot_tables/miniblock/definition';

export default [
  entry => entry.id,
  blockLoot,
  catalog.filter(entry => entry.kind === 'miniblock'),
] satisfies Many<Decoration, LootTable>;
