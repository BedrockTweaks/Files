import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import { MinecraftItemTypes } from '@minecraft/vanilla-data';
import { root, presets, resolvePacks } from '../tools/assemble.mjs';
import { translateConditions, translateDrop } from '../tools/prepare-loot.mjs';
import { preciseRotation } from '../packs/content/scripts/rotation.ts';

const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const catalog = await read('data/catalog.json');
const packs = await read('data/packs.json');
const native = await read('data/vanilla.json');
const library = id => `build/library/${packs[id].output}`;
const namespaces = { miniblock: 'bt_dc_mini_blocks', mob_head: 'bt_dc_mob_heads', hermit: 'bt_dc_hermit_heads' };

test('each catalog is owned only by its content pack and resource pack', async () => {
  const textures = await read('data/textures.json');
  const owners = [['miniblock', 'content', 'resources'], ['mob_head', 'mobHeads', 'mobHeadsResources'], ['hermit', 'hermitHeads', 'hermitHeadsResources']];
  for (const [kind, behavior, resources] of owners) {
    const entries = catalog.filter(entry => entry.kind === kind);
    const blocks = await readdir(path.join(root, library(behavior), 'blocks'));
    assert.deepEqual(blocks.sort(), entries.map(entry => `${entry.id}.json`).sort());
    const atlas = await read(`${library(resources)}/textures/terrain_texture.json`);
    assert.deepEqual(Object.keys(atlas.texture_data).sort(), entries.map(entry => `${namespaces[kind]}.${entry.id}`).sort());
    for (const entry of entries) {
      const block = await read(`${library(behavior)}/blocks/${entry.id}.json`);
      assert.equal(block['minecraft:block'].description.identifier, `${namespaces[kind]}:${entry.id}`);
      const bytes = await readFile(path.join(root, library(resources), 'textures', kind, `${entry.texture}.png`));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), textures[entry.texture].sha256);
    }
  }
});

test('all feature combinations close their dependencies and choose one trader variant', async () => {
  const features = ['miniBlocks', 'mobHeads', 'wanderingTrades', 'hermitTrades'];
  for (let bits = 1; bits < 16; bits++) {
    const selected = resolvePacks(features.filter((_, index) => bits & (1 << index)));
    assert.equal(selected.length, new Set(selected).size);
    assert.ok(!(selected.includes('wanderingTrades') && selected.includes('hermitTrades')));
    const manifests = await Promise.all(selected.map(id => read(`${library(id)}/manifest.json`)));
    const available = new Map(manifests.map(manifest => [manifest.header.uuid, manifest.header.version]));
    for (const manifest of manifests) for (const dependency of manifest.dependencies ?? []) {
      if (!dependency.uuid) continue;
      assert.deepEqual(available.get(dependency.uuid), dependency.version);
    }
  }
  assert.deepEqual(resolvePacks(['mobHeads']), ['mobHeadsResources', 'mobHeads']);
  const archives = Object.keys(presets);
  for (const name of archives) {
    const files = unzipSync(new Uint8Array(await readFile(path.join(root, 'dist', `${name}.mcaddon`))));
    const manifests = Object.keys(files).filter(file => /^[^/]+\/manifest.json$/.test(file));
    assert.equal(manifests.length, resolvePacks(presets[name]).length);
    assert.ok(!Object.keys(files).some(file => /\.(?:ts|mjs|mcfunction)$/.test(file) || file.includes('manifest.test')));
  }
});

test('native loot and entity overrides preserve their source snapshots', async () => {
  const rules = await read('data/mob-drops.json');
  for (const rule of rules) {
    const output = await read(`${library('mobHeads')}/${rule.path}`);
    const { pools: expectedPools = [], ...rest } = native[rule.basePath ?? rule.path];
    assert.deepEqual(output, { ...rest, pools: [...expectedPools, rule.pool] });
    assert.ok(rule.pool.entries.every(entry => entry.name.startsWith('bt_dc_mob_heads:')));
    if (rule.entityFile) {
      const entity = await read(`${library('mobHeads')}/${rule.entityFile}`);
      const expected = structuredClone(native[rule.entityFile]);
      expected['minecraft:entity'].components['minecraft:loot'] = { table: rule.path };
      assert.deepEqual(entity, expected);
    }
  }
  assert.throws(() => translateConditions({ type: 'entity_properties' }), /requires Bedrock mapping/);
  const upstream = await read('data/upstream/mob-loot.java.json');
  assert.throws(() => translateDrop(upstream.cat, catalog), /Variant-dependent/);
});

test('recipes and trades reference valid Bedrock inputs and their owning outputs', async () => {
  const items = new Set(Object.values(MinecraftItemTypes));
  const recipes = await read('data/crafting.json');
  for (const source of recipes) {
    const recipe = (await read(`${library('miniBlocks')}/recipes/${source.id}.json`))['minecraft:recipe_shapeless'];
    assert.deepEqual(recipe.tags, ['stonecutter']);
    assert.ok(items.has(recipe.ingredients[0].item), recipe.ingredients[0].item);
    assert.deepEqual(recipe.unlock, [{ item: recipe.ingredients[0].item }]);
    assert.equal(recipe.result.item, `bt_dc_mini_blocks:${source.id}`);
    assert.equal(recipe.result.count, source.count);
  }
  const vanilla = native['trading/economy_trades/wandering_trader_trades.json'];
  for (const id of ['wanderingTrades', 'hermitTrades']) {
    const table = await read(`${library(id)}/trading/economy_trades/wandering_trader_trades.json`);
    assert.deepEqual(table.tiers[0].groups.slice(0, vanilla.tiers[0].groups.length), vanilla.tiers[0].groups);
    const added = table.tiers[0].groups.slice(vanilla.tiers[0].groups.length);
    assert.equal(added.length, id === 'hermitTrades' ? 2 : 1);
    for (const group of added) for (const trade of group.trades) {
      for (const wanted of trade.wants) assert.ok(items.has(wanted.item), wanted.item);
      for (const reward of trade.gives) assert.ok(catalog.some(entry => `${namespaces[entry.kind]}:${entry.id}` === reward.item));
    }
  }
});

test('rotation wraps at the turn boundary and production excludes GameTest', async () => {
  for (const [yaw, expected] of [[0, 0], [22.5, 1], [90, 4], [180, 8], [-90, 12], [359, 0], [360, 0], [-360, 0]]) assert.equal(preciseRotation(yaw), expected);
  for (const id of Object.keys(packs)) {
    const manifest = await read(`${library(id)}/manifest.json`);
    assert.ok(!(manifest.dependencies ?? []).some(dependency => dependency.module_name === '@minecraft/server-gametest'));
    for (const module of manifest.modules) if (module.type === 'script') {
      const script = await readFile(path.join(root, library(id), module.entry), 'utf8');
      assert.ok(!script.includes('@minecraft/server-gametest'));
    }
  }
  assert.ok(catalog.length * 16 * 6 < 65536);
});
