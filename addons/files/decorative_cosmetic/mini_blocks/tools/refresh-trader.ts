import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { type ParseError, parse, printParseErrorCode } from 'jsonc-parser';
import snapshot from '../data/upstream/wandering-trader.json' with { type: 'json' };

const { source } = snapshot;
const traderPath = 'trading/economy_trades/wandering_trader_trades.json';

async function fetchJson<Value>(file: string): Promise<Value> {
  const cache = join(import.meta.dirname, '../.cache/vanilla', source.commit, file);

  try {
    return JSON.parse(await readFile(cache, 'utf8'));
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
      throw error;
    }
  }

  const origin = 'https://raw.githubusercontent.com/Mojang/bedrock-samples';
  const response = await fetch(`${origin}/${source.commit}/behavior_pack/${file}`, {
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`Missing native source (${response.status}): ${file}`);
  }

  const errors: ParseError[] = [];
  const value: Value = parse(await response.text(), errors, {
    allowTrailingComma: true,
  });

  if (errors.length) {
    const details = errors.map(error => printParseErrorCode(error.error)).join(', ');

    throw new Error(`Invalid native JSONC ${file}: ${details}`);
  }

  await mkdir(dirname(cache), { recursive: true });
  await writeFile(cache, JSON.stringify(value));

  return value;
}

function referencesTradeTable(value: unknown): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }

  return Object.entries(value).some(([key, child]) => {
    if (
      key === 'minecraft:economy_trade_table'
      && child
      && typeof child === 'object'
      && 'table' in child
      && child.table === traderPath
    ) {
      return true;
    }

    return referencesTradeTable(child);
  });
}

export async function refreshTrader(): Promise<typeof snapshot> {
  if (!/^[a-f0-9]{40}$/.test(source.commit)) {
    throw new Error('Invalid Mojang commit SHA in wandering-trader.json');
  }

  const [table, trader] = await Promise.all([
    fetchJson<typeof snapshot.table>(traderPath),
    fetchJson<unknown>('entities/wandering_trader.json'),
  ]);

  if (!referencesTradeTable(trader)) {
    throw new Error('Wandering trader no longer references the expected trade table');
  }

  if (!Array.isArray(table?.tiers)) {
    throw new Error('Native wandering trader trade table is missing its tiers');
  }

  return { source, table };
}
