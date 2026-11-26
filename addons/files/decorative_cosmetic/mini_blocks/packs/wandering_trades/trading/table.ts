import type { Trade, TradeEntry, TradingDocument } from '@bedrock-core/bedrock-types';
import trades from '@data/trades.json';
import nativeSnapshots from '@data/vanilla.json';
import { catalog, identifier } from '@mini_blocks_bp/lib/catalog';
import { bedrockItem } from '@mini_blocks_bp/lib/items';

const offerCounts = { blocks: 15, hermits: 2 };

type TradeWithItemLists = Omit<Trade, 'wants' | 'gives'> & {
  wants: TradeEntry[];
  gives: TradeEntry[];
};

function checkedTrade(trade: TradeWithItemLists): Trade {
  const [first, second] = trade.wants;
  const [output] = trade.gives;

  if (!first || trade.wants.length > 2 || trade.gives.length !== 1) {
    throw new Error('A trade needs one or two inputs and exactly one output');
  }

  return { ...trade, wants: second ? [first, second] : [first], gives: [output] };
}

export function tradeTable(...pools: (keyof typeof offerCounts)[]): TradingDocument {
  const snapshot = nativeSnapshots['trading/economy_trades/wandering_trader_trades.json'];
  const table: TradingDocument = {
    ...snapshot,
    tiers: snapshot.tiers.map(tier => ({
      ...tier,
      groups: tier.groups.map(group => ({
        ...group,
        trades: group.trades.map(checkedTrade),
      })),
    })),
  };
  const groups = table.tiers[0]?.groups;

  if (!groups) {
    throw new Error('Missing wandering trader offer groups');
  }

  for (const pool of pools) {
    const offers = trades[pool].map((offer) => {
      const entry = catalog.find(item => item.id === offer.id);

      if (!entry) {
        throw new Error('Unknown trade: ' + offer.id);
      }

      return checkedTrade({
        wants: offer.wants.map(want => ({
          item: bedrockItem(want.item),
          quantity: want.quantity,
        })),
        gives: [{ item: identifier(entry), quantity: offer.count }],
        max_uses: offer.maxUses,
        reward_exp: false,
      });
    });

    groups.push({ num_to_select: offerCounts[pool], trades: offers });
  }

  return table;
}
