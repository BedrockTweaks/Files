import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MinecraftItemTypes } from '@minecraft/vanilla-data';
import { translateConditions, translateDrop } from '../tools/prepare-loot.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const catalog = await read('data/catalog.json');
const { bedrockCore } = await read('config.json');
const packs = bedrockCore.profiles.build.export;
const native = await read('data/vanilla.json');
const library = id => packs[id];
const namespaces = { miniblock: 'bt_dc_mini_blocks', mob_head: 'bt_dc_mob_heads', hermit: 'bt_dc_hermit_heads' };

test('each catalog is owned only by its content pack and resource pack', async () => {
  const textures = await read('data/textures.json');
  const miniBlocksWithOverlay = new Set([
    'mini_chest', 'mini_enchanting_table', 'mini_ender_chest', 'mini_honey_block', 'mini_slime_block',
  ]);
  const customGroups = {
    miniblock: {
      name: `${namespaces.miniblock}:itemGroup.name.mini_blocks`,
      icon: `${namespaces.miniblock}:mini_grass_block`,
    },
    hermit: {
      name: `${namespaces.hermit}:itemGroup.name.hermit_heads`,
      icon: `${namespaces.hermit}:hermit_grian`,
    },
  };
  const owners = [['miniblock', 'mini_blocks_bp', 'mini_blocks_rp'], ['mob_head', 'mob_heads_bp', 'mob_heads_rp'], ['hermit', 'hermit_heads_bp', 'hermit_heads_rp']];
  for (const [kind, behavior, resources] of owners) {
    const entries = catalog.filter(entry => entry.kind === kind);
    const group = customGroups[kind];
    if (group) {
      const itemCatalog = await read(`${library(behavior)}/item_catalog/crafting_item_catalog.json`);
      assert.deepEqual(itemCatalog['minecraft:crafting_items_catalog'].categories, [{
        category_name: 'items',
        groups: [{
          group_identifier: group,
          items: entries.map(entry => `${namespaces[kind]}:${entry.id}`),
        }],
      }]);
    }
    const blocks = await readdir(path.join(root, library(behavior), 'blocks'));
    const items = await readdir(path.join(root, library(behavior), 'items'));
    const ids = entries.map(entry => `${entry.id}.json`).sort();
    assert.deepEqual(blocks.sort(), ids);
    assert.deepEqual(items.sort(), ids);
    const atlas = await read(`${library(resources)}/textures/terrain_texture.json`);
    const texturesOnDisk = await readdir(path.join(root, library(resources), 'textures', kind));
    assert.deepEqual(texturesOnDisk.sort(), entries.map(entry => `${entry.id}.png`).sort());
    assert.deepEqual(Object.keys(atlas.texture_data).sort(), entries.map(entry => `${namespaces[kind]}.${entry.id}`).sort());
    await assert.rejects(readdir(path.join(root, library(resources), 'textures', 'particles')), { code: 'ENOENT' });
    const geometries = (await read(`${library(resources)}/models/blocks/head.geo.json`))['minecraft:geometry'];
    const models = new Map(geometries.map(model => [model.description.identifier, model]));
    for (const model of models.values()) {
      assert.equal(model.bones.length, 1);
      const hasOverlay = model.description.identifier.endsWith('_overlay')
        || (kind !== 'miniblock' && !model.description.identifier.endsWith('_base'));
      assert.equal(model.bones[0].cubes.length, hasOverlay ? 2 : 1);
      const [cube, overlay] = model.bones[0].cubes;
      assert.deepEqual(cube.size, [8, 8, 8]);
      assert.deepEqual(Object.keys(cube.uv).sort(), ['down', 'east', 'north', 'south', 'up', 'west']);
      if (hasOverlay) {
        assert.deepEqual(overlay.origin, cube.origin);
        assert.deepEqual(overlay.size, cube.size);
        assert.equal(overlay.inflate, 0.5);
        for (const [face, { uv: [x, y], uv_size }] of Object.entries(cube.uv)) {
          assert.deepEqual(overlay.uv[face], { uv: [x + 32, y], uv_size });
        }
      }
      assert.deepEqual(model.item_display_transforms.gui, {
        fit_to_frame: false,
        rotation: [30, 45, 0],
        scale: [0.85, 0.85, 0.85],
        translation: [0, 3, 0],
      });
      assert.ok(model.item_display_transforms.head);
    }
    for (const entry of entries) {
      const { 'minecraft:block': block } = await read(`${library(behavior)}/blocks/${entry.id}.json`);
      const { 'minecraft:item': item } = await read(`${library(behavior)}/items/${entry.id}.json`);
      assert.equal(block.description.identifier, `${namespaces[kind]}:${entry.id}`);
      assert.equal(item.description.identifier, block.description.identifier);
      assert.deepEqual(item.components['minecraft:block_placer'], {
        block: block.description.identifier,
        replace_block_item: true,
      });
      assert.deepEqual(item.description.menu_category, {
        category: 'items',
        group: group?.name ?? 'minecraft:itemGroup.name.skull',
      });
      assert.deepEqual(item.components['minecraft:enchantable'], {
        slot: 'cosmetic_head',
        value: 0,
      });
      assert.deepEqual(item.components['minecraft:wearable'], {
        hides_player_location: true,
        slot: 'slot.armor.head',
      });
      assert.equal(item.components['minecraft:max_stack_size'], 64);
      const geometry = block.components['minecraft:geometry'];
      const { width, height } = textures[entry.texture];
      const variant = entry.id === 'hermit_tinfoilchef'
        ? '_base'
        : miniBlocksWithOverlay.has(entry.id) ? '_overlay' : '';
      assert.equal(geometry.identifier, `geometry.${namespaces[kind]}.head_${width}_${height}${variant}`);
      assert.deepEqual(geometry.n_way_visual_rotation, { y: 'minecraft:sixteen_way_rotation' });
      assert.deepEqual(block.description.traits['minecraft:placement_direction'], {
        enabled_states: ['minecraft:sixteen_way_rotation'],
        y_rotation_offset: 180,
      });
      assert.equal(block.components['minecraft:loot'], undefined);
      assert.deepEqual(block.components['minecraft:destructible_by_mining'], { seconds_to_destroy: 1 });
      assert.ok(models.has(geometry.identifier));
      const texturePath = `textures/${kind}/${entry.id}`;
      assert.deepEqual(atlas.texture_data[`${namespaces[kind]}.${entry.id}`].textures, [texturePath]);
      const bytes = await readFile(path.join(root, library(resources), `${texturePath}.png`));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), textures[entry.texture].sha256);
      assert.deepEqual(block.components['minecraft:destruction_particles'], { texture: 'soul_sand' });
    }
  }
});

test('manifests declare pack dependencies and the catalog declares the trader combination', async () => {
  const manifests = Object.fromEntries(await Promise.all(Object.keys(packs).map(async id => [
    id, await read(`${library(id)}/manifest.json`),
  ])));
  const expectedDependencies = {
    mini_blocks_bp: ['mini_blocks_rp'],
    mini_blocks_recipes: ['mini_blocks_bp'],
    mob_heads_bp: ['mob_heads_rp'],
    hermit_heads_bp: ['hermit_heads_rp'],
    wandering_trades: ['mini_blocks_bp'],
    hermit_trades: ['hermit_heads_bp'],
    combined_trades: ['mini_blocks_bp', 'hermit_heads_bp'],
  };
  for (const [id, manifest] of Object.entries(manifests)) {
    const dependencies = (manifest.dependencies ?? []).filter(dependency => dependency.uuid);
    const expected = (expectedDependencies[id] ?? []).map(pack => manifests[pack].header);
    dependencies.sort((a, b) => a.uuid.localeCompare(b.uuid));
    expected.sort((a, b) => a.uuid.localeCompare(b.uuid));
    assert.deepEqual(dependencies, expected.map(({ uuid, version }) => ({ uuid, version })), id);
  }
  const listing = await read('../../../packs.json');
  const category = listing.categories.find(entry => entry.id === 'decorative_cosmetic');
  assert.deepEqual(category.packs.map(pack => pack.id), ['mini_blocks', 'more_mob_heads', 'wandering_trades']);
  assert.deepEqual(
    listing.combinations.find(combination => combination.id === 'decorative_cosmetic/combined_trades_bp')?.combines,
    ['decorative_cosmetic/wandering_trades', 'decorative_cosmetic/hermit_trades'],
  );
});

test('native loot and entity overrides preserve their source snapshots', async () => {
  const rules = await read('data/mob-drops.json');
  for (const rule of rules) {
    const output = await read(`${library('mob_heads_bp')}/${rule.path}`);
    const { pools: expectedPools = [], ...rest } = native[rule.basePath ?? rule.path];
    assert.deepEqual(output, { ...rest, pools: [...expectedPools, rule.pool] });
    assert.ok(rule.pool.entries.every(entry => entry.name.startsWith('bt_dc_mob_heads:')));
    if (rule.entityFile) {
      const entity = await read(`${library('mob_heads_bp')}/${rule.entityFile}`);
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
    const recipe = (await read(`${library('mini_blocks_recipes')}/recipes/${source.id}.json`))['minecraft:recipe_shapeless'];
    assert.deepEqual(recipe.tags, ['stonecutter']);
    assert.ok(items.has(recipe.ingredients[0].item), recipe.ingredients[0].item);
    assert.deepEqual(recipe.unlock, [{ item: recipe.ingredients[0].item }]);
    assert.equal(recipe.result.item, `bt_dc_mini_blocks:${source.id}`);
    assert.equal(recipe.result.count, source.count);
  }
  const vanilla = native['trading/economy_trades/wandering_trader_trades.json'];
  const expectedPools = { wandering_trades: ['miniblock'], hermit_trades: ['hermit'], combined_trades: ['miniblock', 'hermit'] };
  for (const [id, pools] of Object.entries(expectedPools)) {
    const table = await read(`${library(id)}/trading/economy_trades/wandering_trader_trades.json`);
    assert.deepEqual(table.tiers[0].groups.slice(0, vanilla.tiers[0].groups.length), vanilla.tiers[0].groups);
    const added = table.tiers[0].groups.slice(vanilla.tiers[0].groups.length);
    assert.deepEqual(added.map(group => group.num_to_select), pools.map(kind => kind === 'miniblock' ? 15 : 2));
    for (const [index, group] of added.entries()) for (const trade of group.trades) {
      for (const wanted of trade.wants) assert.ok(items.has(wanted.item), wanted.item);
      for (const reward of trade.gives) {
        assert.ok(catalog.some(entry => entry.kind === pools[index] && `${namespaces[entry.kind]}:${entry.id}` === reward.item));
      }
    }
  }
});

test('production excludes GameTest', async () => {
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
