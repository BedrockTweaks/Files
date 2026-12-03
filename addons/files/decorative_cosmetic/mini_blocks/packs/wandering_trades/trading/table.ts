import type { Trade, TradeGroup, TradingDocument } from '@bedrock-core/bedrock-types';
import trades from '@/data/trades.json';
import nativeSnapshots from '@/data/vanilla.json';
import { catalog, identifier } from '@/mini_blocks_bp/lib/catalog';
import { bedrockItem } from '@/mini_blocks_bp/lib/items';

const offerCounts = { blocks: 15, hermits: 2 };
const snapshot = nativeSnapshots['trading/economy_trades/wandering_trader_trades.json'];

type VanillaGroup = (typeof snapshot.tiers)[number]['groups'][number];
type TraderTable = Omit<TradingDocument, 'tiers'> & {
  tiers: { groups: (VanillaGroup | TradeGroup)[] }[];
};

function checkItemCounts<Want, Give>(
  trade: { wants: Want[]; gives: Give[] },
): asserts trade is { wants: [Want] | [Want, Want]; gives: [Give] } {
  if (!trade.wants[0] || trade.wants.length > 2 || trade.gives.length !== 1) {
    throw new Error('A trade needs one or two inputs and exactly one output');
  }
}

export function tradeTable(...pools: (keyof typeof offerCounts)[]): TraderTable {
  // Keep the pinned vanilla trades and their native item functions intact.
  const table: TraderTable = structuredClone(snapshot);
  const groups = table.tiers[0]?.groups;

  if (!groups) {
    throw new Error('Missing wandering trader offer groups');
  }

  for (const tier of snapshot.tiers) {
    for (const group of tier.groups) {
      group.trades.forEach(checkItemCounts);
    }
  }

  for (const pool of pools) {
    const offers = trades[pool].map((offer): Trade => {
      const entry = catalog.find(item => item.id === offer.id);

      if (!entry) {
        throw new Error('Unknown trade: ' + offer.id);
      }

      const trade = {
        wants: offer.wants.map(want => ({
          item: bedrockItem(want.item),
          quantity: want.quantity,
        })),
        gives: [{ item: identifier(entry), quantity: offer.count }],
        max_uses: offer.maxUses,
        reward_exp: false,
      };

      checkItemCounts(trade);

      return trade;
    });

    groups.push({ num_to_select: offerCounts[pool], trades: offers });
  }

  return table;
}
