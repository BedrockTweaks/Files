import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { LootModifier } from '@bedrock-core/server-runtime/loot/types';
import { MinecraftEntityTypes } from '@minecraft/vanilla-data';
import vanillaTweaks from '../data/upstream/vanilla-tweaks.json' with { type: 'json' };
import manifest from '../packs/more_mob_heads_bp/manifest.json' with { type: 'json' };
import type { Decoration } from '../packs/mini_blocks_bp/lib/catalog.ts';
import { bedrockItem } from './bedrock-items.ts';
import { prepareTextureRecords } from './fetch-textures.ts';
import { importArchive } from './import-vt.ts';
import { compileHeadDrops } from './loot/head-drops.ts';
import { refreshTrader } from './refresh-trader.ts';

interface PreparedDecoration extends Decoration {
  loot?: LootModifier[];
}

async function writeJson(file: string, value: unknown): Promise<void> {
  const destination = fileURLToPath(new URL('../data/' + file, import.meta.url));
  const contents = `${JSON.stringify(value, null, 2)}\n`;
  const previous = await readFile(destination, 'utf8')
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }

      return undefined;
    });

  if (previous?.replaceAll('\r\n', '\n') === contents) {
    return;
  }

  const staged = `${destination}.${randomUUID()}.tmp`;

  try {
    await writeFile(staged, contents, { flag: 'wx' });
    await rename(staged, destination);
  } finally {
    await rm(staged, { force: true });
  }
}

const { values, positionals } = parseArgs({
  args: argv.slice(2),
  allowPositionals: true,
  options: { 'refresh-trader': { type: 'boolean' } },
});
const [archive] = positionals;

if (positionals.length > 1) {
  throw new Error('Usage: yarn data:prepare [Vanilla Tweaks ZIP] [--refresh-trader]');
}

const [imported, trader] = await Promise.all([
  archive ? readFile(archive).then(importArchive) : vanillaTweaks,
  values['refresh-trader'] ? refreshTrader() : undefined,
]);
const { entries } = imported.catalog;
const { modifiers, coverage } = compileHeadDrops(
  imported.loot, entries, new Set(Object.values(MinecraftEntityTypes)),
);
// Keep a shared entity rule on the first catalog item it can drop.
const lootByItem = new Map<string, LootModifier[]>();

for (const drop of modifiers) {
  const loot = lootByItem.get(drop.itemId) ?? [];

  loot.push({
    id: `${manifest.namespace}:${drop.entity}`,
    target: { source: 'entity_death', entity: drop.target },
    pools: drop.pools,
  });
  lootByItem.set(drop.itemId, loot);
}

const textures = await prepareTextureRecords(entries);
const catalog: PreparedDecoration[] = entries.map((entry) => {
  const { id, kind, name, recipes, offers } = entry;
  const texture = textures[entry.texture];

  if (!texture) {
    throw new Error(`Missing texture dimensions: ${id}`);
  }

  const { width, height } = texture;

  return {
    id,
    kind,
    name,
    textureSize: width === 64 && height === 64 ? undefined : { width, height },
    recipes: recipes?.map(recipe => ({
      ...recipe,
      ingredient: bedrockItem(recipe.ingredient),
    })),
    offers: offers?.map(offer => ({
      ...offer,
      wants: offer.wants.map(want => ({ ...want, item: bedrockItem(want.item) })),
    })),
    loot: lootByItem.get(id),
  };
});

if (archive) {
  await writeJson('upstream/vanilla-tweaks.json', imported);
}

if (trader) {
  await writeJson('upstream/wandering-trader.json', trader);
}

await writeJson('catalog.json', catalog);
await writeJson('drop-coverage.json', coverage);
console.info(`Prepared ${entries.length} items and ${modifiers.length} mob-head rules.`);
