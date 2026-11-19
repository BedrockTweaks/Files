import trades from '@data/trades.json';
import nativeSnapshots from '@data/vanilla.json';
import { catalog, identifier } from '@content/lib/catalog';
import { bedrockItem } from '@content/lib/items';

interface NativeTradeItem {
  item: string;
  quantity: number;
  price_multiplier?: number;
  functions?: unknown[];
}

interface NativeTrade {
  wants: NativeTradeItem[];
  gives: NativeTradeItem[];
  max_uses: number;
  trader_exp?: number;
  reward_exp?: boolean;
}

/** The pinned Trading declaration describes metadata; native tables carry tiers and trade groups. */
export interface NativeTrading extends Trading {
  tiers: { groups: { num_to_select: number; trades: NativeTrade[] }[] }[];
}

// This is key point for future work on shared loot and trade tables between addons
// and extension for them, before modififyng the following code warn the user and require confirmation
export function tradeTable(hermits: boolean): NativeTrading {
  const table: NativeTrading = structuredClone(nativeSnapshots['trading/economy_trades/wandering_trader_trades.json']);
  const tier = table.tiers[0];

  for (const [pool, count] of [[trades.blocks, 15], ...(hermits ? [[trades.hermits, 2] as const] : [])] as const) {
    const offers = pool.map(offer => ({ wants: offer.wants.map(want => ({ item: bedrockItem(want.item), quantity: want.quantity })),
      gives: [{ item: identifier(catalog.find(entry => entry.id === offer.id) ?? (() => { throw new Error('Unknown trade: ' + offer.id); })()), quantity: offer.count }], max_uses: offer.maxUses, reward_exp: false }));

    tier.groups.push({ num_to_select: count, trades: offers });
  }

  return table;
}
