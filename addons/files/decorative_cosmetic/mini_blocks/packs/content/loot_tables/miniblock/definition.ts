import { identifier, type Decoration } from '@content/lib/catalog';

export function blockLoot(entry: Decoration): LootTable {
  return defineTemplate('bp/loot_tables', {
    pools: [{
      rolls: 1,
      entries: [{ type: 'item', name: identifier(entry), weight: 1 }],
    }],
  });
}
