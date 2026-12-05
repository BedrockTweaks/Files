import type { Trade, TradeGroup, TradingDocument } from '@bedrock-core/bedrock-types';
import { table as vanillaTrader } from '@/data/upstream/wandering-trader.json';
import { catalog, identifier } from '@/mini_blocks_bp/lib/catalog';

const poolsByKind = {
  blocks: { kind: 'miniblock', count: 15 },
  hermits: { kind: 'hermit', count: 2 },
} as const;

type VanillaGroup = (typeof vanillaTrader.tiers)[number]['groups'][number];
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

export function tradeTable(...pools: (keyof typeof poolsByKind)[]): TraderTable {
  // Keep the pinned vanilla trades and their native item functions intact.
  const table: TraderTable = structuredClone(vanillaTrader);
  const groups = table.tiers[0]?.groups;

  if (!groups) {
    throw new Error('Missing wandering trader offer groups');
  }

  for (const tier of vanillaTrader.tiers) {
    for (const group of tier.groups) {
      group.trades.forEach(checkItemCounts);
    }
  }

  for (const pool of pools) {
    const { kind, count } = poolsByKind[pool];
    const offers = catalog
      .filter(entry => entry.kind === kind)
      .flatMap(entry => (entry.offers ?? []).map(offer => ({ entry, offer })))
      .sort((a, b) => a.offer.order - b.offer.order)
      .map(({ entry, offer }): Trade => {
        const trade = {
          wants: offer.wants,
          gives: [{ item: identifier(entry), quantity: offer.count }],
          max_uses: offer.maxUses,
          reward_exp: false,
        };

        checkItemCounts(trade);

        return trade;
      });

    groups.push({ num_to_select: count, trades: offers });
  }

  return table;
}
