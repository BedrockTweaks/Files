import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { glob, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { MinecraftEntityTypes, MinecraftItemTypes } from '@minecraft/vanilla-data';
import ts from 'typescript';
import { bedrockItem } from '../tools/bedrock-items.ts';
import { compileHeadDrops, translateDrop } from '../tools/loot/head-drops.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const catalog = await read('data/catalog.json');
const mobHeadModels = await read('data/mob-head-models.json');
const mobHeadModelKeys = new Map(Object.entries(mobHeadModels).flatMap(
  ([model, entries]) => entries.map(id => [id, model]),
));
const coverage = await read('data/drop-coverage.json');
const { bedrockCore } = await read('config.json');
const packs = bedrockCore.profiles.build.export;
const { table: vanilla } = await read('data/upstream/wandering-trader.json');
const source = await read('data/upstream/vanilla-tweaks.json');
const { entities: upstream, referencedTables: nested } = source.loot;
const entities = new Set(Object.values(MinecraftEntityTypes));
const sourceById = new Map(source.catalog.entries.map(entry => [entry.id, entry]));
const prepared = catalog.flatMap(({ id, loot }) => (loot ?? []).map(modifier => ({
  entity: modifier.id.split(':')[1],
  target: modifier.target.entity,
  itemId: id,
  pools: modifier.pools,
})));
const library = id => packs[id];
const namespaces = {
  miniblock: (await read('packs/mini_blocks_bp/manifest.json')).namespace,
  mob_head: (await read('packs/more_mob_heads_bp/manifest.json')).namespace,
  hermit: (await read('packs/hermit_heads_bp/manifest.json')).namespace,
};

test('the prepared catalog contains only pack inputs for each source entry', async () => {
  const textures = await read('data/upstream/textures.json');
  assert.deepEqual(catalog.map(entry => entry.id), [...sourceById.keys()]);
  for (const entry of catalog) {
    const { id, kind, name, textureSize, recipe, offers, loot, ...metadata } = entry;
    const source = sourceById.get(id);
    const { width, height } = textures[source.texture];

    assert.deepEqual(metadata, {});
    assert.equal(kind, source.kind);
    assert.equal(name, source.name);
    assert.deepEqual(textureSize, width === 64 && height === 64 ? undefined : { width, height });
    assert.equal(Boolean(recipe), Boolean(source.recipe));
    assert.equal(Boolean(offers), Boolean(source.offers));
    if (loot) assert.equal(kind, 'mob_head');
  }
});

test('each catalog is owned only by its content pack and resource pack', async () => {
  const textures = await read('data/upstream/textures.json');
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
  const owners = [['miniblock', 'mini_blocks_bp', 'mini_blocks_rp'], ['mob_head', 'more_mob_heads_bp', 'mob_heads_vt_rp'], ['hermit', 'hermit_heads_bp', 'hermit_heads_rp']];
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
      assert.equal(model.bones[0].cubes.length, 2);
      const [cube, overlay] = model.bones[0].cubes;
      assert.deepEqual(cube.size, [8, 8, 8]);
      assert.deepEqual(Object.keys(cube.uv).sort(), ['down', 'east', 'north', 'south', 'up', 'west']);
      assert.deepEqual(overlay.origin, cube.origin);
      assert.deepEqual(overlay.size, cube.size);
      assert.equal(overlay.inflate, 0.5);
      for (const [face, { uv: [x, y], uv_size }] of Object.entries(cube.uv)) {
        assert.deepEqual(overlay.uv[face], { uv: [x + 32, y], uv_size });
      }
      assert.deepEqual(model.item_display_transforms.gui, {
        fit_to_frame: false,
        rotation: [30, 45, 0],
        scale: [1, 1, 1],
        translation: [0, 3, 0],
        rotation_pivot: [0, 0, 0],
        scale_pivot: [0, 0, 0],
      });
      assert.deepEqual(model.item_display_transforms.head, {
        rotation: [0, 180, 0],
        scale: [1.9, 1.9, 1.9],
        translation: [0, 8, 0],
        rotation_pivot: [0, 0, 0],
        scale_pivot: [0, 0, 0],
      });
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
      const { width, height } = entry.textureSize ?? { width: 64, height: 64 };
      const model = kind === 'mob_head'
        ? mobHeadModelKeys.get(entry.id)
        : `head_${width}_${height}`;
      assert.equal(geometry.identifier, `geometry.${namespaces[kind]}.${model}`);
      assert.deepEqual(geometry.n_way_visual_rotation, { y: 'minecraft:sixteen_way_rotation' });
      assert.deepEqual(block.description.traits['minecraft:placement_direction'], {
        enabled_states: ['minecraft:sixteen_way_rotation'],
        y_rotation_offset: 180,
      });
      assert.deepEqual(block.components['minecraft:connection_rule'], {
        accepts_connections_from: 'none',
      });
      assert.deepEqual(block.components['minecraft:precipitation_interactions'], {
        precipitation_behavior: 'none',
      });
      assert.equal(block.components['minecraft:placement_filter'], undefined);
      assert.equal(block.components['minecraft:loot'], undefined);
      assert.deepEqual(block.components['minecraft:destructible_by_explosion'], {
        explosion_resistance: 5,
      });
      assert.deepEqual(block.components['minecraft:destructible_by_mining'], { seconds_to_destroy: 1 });
      assert.deepEqual(block.components['minecraft:destruction_particles'], {
        particle_count: 48,
        texture: 'soul_sand',
      });
      assert.deepEqual(block.components['minecraft:movable'], { movement_type: 'popped' });
      assert.deepEqual(block.components['minecraft:liquid_detection'], {
        detection_rules: [{
          liquid_type: 'water',
          can_contain_liquid: true,
          on_liquid_touches: 'popped',
        }],
      });
      assert.deepEqual(block.components['minecraft:sound'], { sound: 'stone' });
      assert.ok(models.has(geometry.identifier));
      const texturePath = `textures/${kind}/${entry.id}`;
      assert.deepEqual(atlas.texture_data[`${namespaces[kind]}.${entry.id}`].textures, [texturePath]);
      const bytes = await readFile(path.join(root, library(resources), `${texturePath}.png`));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), textures[sourceById.get(entry.id).texture].sha256);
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
    more_mob_heads_bp: ['mob_heads_vt_rp'],
    mob_heads_rp: ['mob_heads_vt_rp'],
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

test('the published head modifiers preserve the Vanilla Tweaks pools, weights and chances', async () => {
  const regenerated = compileHeadDrops(source.loot, source.catalog.entries, entities);
  const byEntity = (a, b) => a.entity.localeCompare(b.entity);
  assert.deepEqual(prepared.toSorted(byEntity), regenerated.modifiers.toSorted(byEntity));
  assert.deepEqual(coverage, regenerated.coverage);
  const directory = path.join(root, library('more_mob_heads_bp'));
  const manifest = await read(`${library('more_mob_heads_bp')}/manifest.json`);
  const entry = manifest.modules.find(module => module.type === 'script').entry;
  const script = await readFile(path.join(directory, entry), 'utf8');

  // Builder publishes the pack's loot as a JSON string in its script entry point.
  const syntax = ts.createSourceFile(entry, script, ts.ScriptTarget.Latest);
  function publishedModifiers(node) {
    if (ts.isStringLiteral(node) && node.text.startsWith('{')
      && node.text.includes('"modifiers"') && node.text.includes(`"${namespaces.mob_head}:`)) {
      return JSON.parse(node.text).modifiers;
    }
    return ts.forEachChild(node, publishedModifiers);
  }
  const modifiers = publishedModifiers(syntax);
  assert.ok(Array.isArray(modifiers), 'Missing published head modifiers');

  const byId = new Map(modifiers.map(modifier => [modifier.id, modifier]));
  assert.equal(byId.size, modifiers.length);
  assert.deepEqual([...byId.keys()].sort(), coverage.implemented.map(mob => `${namespaces.mob_head}:${mob}`).sort());
  assert.deepEqual(prepared.map(rule => rule.entity).sort(), [...coverage.implemented].sort());
  assert.deepEqual([...coverage.implemented, ...coverage.pending.map(rule => rule.entity)].sort(), Object.keys(upstream).sort());

  const aliases = { villager: 'villager_v2', zombie_villager: 'zombie_villager_v2', evoker: 'evocation_illager', tropical_fish: 'tropicalfish', zombified_piglin: 'zombie_pigman' };
  const flatten = check => !check ? [] : check.type.endsWith('all_of') ? check.terms.flatMap(flatten) : [check];
  for (const rule of prepared) {
    const source = upstream[rule.entity];
    const shipped = byId.get(`${namespaces.mob_head}:${rule.entity}`);
    assert.deepEqual(shipped.target, { source: 'entity_death', entity: `minecraft:${aliases[rule.entity] ?? rule.entity}` });
    assert.ok(entities.has(shipped.target.entity), rule.entity);
    assert.deepEqual(shipped.pools, rule.pools);
    assert.equal(shipped.pools.length, source.pools.length, rule.entity);
    for (const [i, pool] of shipped.pools.entries()) {
      const expected = source.pools[i];
      assert.equal(pool.rolls, expected.rolls);
      const checks = flatten(expected.condition);
      assert.equal(pool.conditions.length, checks.length + Number(!!expected.modifier?.length));
      for (const check of checks) {
        switch (check.type.replace('minecraft:', '')) {
          case 'killed_by_player':
            assert.ok(pool.conditions.some(item => item.condition === 'killed_by_player'));
            break;
          case 'random_chance':
            assert.ok(pool.conditions.some(item => item.condition === 'random_chance' && item.chance === check.chance));
            break;
          case 'entity_properties':
            assert.equal(rule.entity, 'creeper');
            assert.deepEqual(check.predicate, { nbt: '{powered:1b}' });
            assert.ok(pool.conditions.some(item => item.condition === 'core:has_component'
              && item.target === 'this' && item.component === 'minecraft:is_charged'));
            break;
          case 'random_chance_with_enchanted_bonus': {
            const bonus = pool.conditions.find(item => item.condition === 'core:table_bonus');
            assert.equal(bonus.enchantment, check.enchantment);
            assert.equal(bonus.chances.length, 4);
            for (const [level, chance] of bonus.chances.entries()) {
              const { base, per_level_above_first: step } = check.enchanted_chance;
              const probability = level ? base + (level - 1) * step : check.unenchanted_chance;
              assert.ok(Math.abs(chance - Math.min(1, Math.max(0, probability))) < 1e-12, `${rule.entity} Looting ${level}`);
            }
            break;
          }
          default:
            assert.fail(`Unverified source condition ${check.type}`);
        }
      }
      assert.equal(pool.entries.length, expected.entries.length);
      function verifyEntry(item, source) {
        const type = source.type.replace('minecraft:', '');
        if (type === 'alternatives' || type === 'group') {
          assert.equal(item.type, `core:${type}`);
          assert.equal(item.children.length, source.children.length);
          for (const [i, child] of source.children.entries()) verifyEntry(item.children[i], child);
          return;
        }
        let leaf = source;
        if (type === 'loot_table') {
          const nestedPool = nested[source.value].pools[0];
          leaf = nestedPool.entries[0];
          const subchance = flatten(nestedPool.condition).find(check => check.type.endsWith('random_chance_with_enchanted_bonus'));
          const discard = item.functions[0];
          assert.equal(discard.function, 'core:discard');
          const bonus = discard.conditions[0].term.terms.find(check => check.condition === 'core:table_bonus');
          assert.equal(bonus.chances[0], subchance.unenchanted_chance);
        }
        assert.equal(item.type, 'item');
        assert.equal(item.weight, source.weight ?? 1);
        const replacements = (item.functions ?? []).filter(fn => fn.function === 'core:set_item');
        const choices = item.name === 'minecraft:player_head' ? [] : [item.name];
        choices.push(...replacements.map(fn => fn.item));
        assert.equal(choices.length, leaf.modifier.length);
        for (const [i, modifier] of leaf.modifier.entries()) {
          const head = catalog.find(entry => entry.kind === 'mob_head' && `${namespaces.mob_head}:${entry.id}` === choices[i]);
          const components = modifier.components;
          const skin = components['minecraft:profile'].properties.find(property => property.name === 'textures');
          const url = JSON.parse(Buffer.from(skin.value, 'base64').toString('utf8')).textures.SKIN.url;
          assert.equal(head.name, components['minecraft:item_name']);
          assert.equal(sourceById.get(head.id).texture, new URL(url).pathname.split('/').at(-1));
        }
      }
      for (const [j, item] of pool.entries.entries()) verifyEntry(item, expected.entries[j]);
    }
  }
  for (const mob of ['allay', 'creeper', 'elder_guardian', 'evoker', 'slime', 'strider', 'vex', 'wither']) {
    assert.ok(byId.has(`${namespaces.mob_head}:${mob}`), mob);
  }
  for await (const file of glob('entities/**/*.json', { cwd: directory })) {
    const entity = JSON.parse(await readFile(path.join(directory, file), 'utf8'));
    assert.ok(!entity['minecraft:entity'].description.identifier.startsWith('minecraft:'), file);
  }
  assert.deepEqual(await Array.fromAsync(glob('loot_tables/mob_drops/*.json', { cwd: directory })), []);
});

test('variant branches retain exact names, phenotype IDs and the original site of each roll', () => {
  const pool = entity => prepared.find(rule => rule.entity === entity).pools[0];
  const [goat, screaming] = pool('goat').entries[0].children;
  assert.deepEqual(goat.conditions.map(check => check.condition), ['core:entity_component_value', 'core:table_bonus']);
  assert.deepEqual(goat.conditions[1].chances, [0.01, 0.011, 0.012, 0.013]);
  assert.deepEqual(screaming.conditions[1].chances, [1, 1, 1, 1]);
  const panda = pool('panda').entries[0];
  assert.equal(panda.conditions[1].chances[0], 0.27);
  assert.deepEqual(panda.children.map(c => c.conditions?.[0].value), [6, 1, 3, 2, 4, 5, undefined]);
  assert.equal(pool('villager').entries[0].children[0].conditions[0].value, 8);
  assert.deepEqual(pool('zombie_nautilus').entries[0].functions.map(fn => fn.conditions[0].value), ['default', 'coral']);
  assert.deepEqual(pool('chicken').entries[0].functions.map(fn => fn.conditions[0].value), ['temperate', 'cold', 'warm']);
  assert.deepEqual(pool('rabbit').conditions[1], { condition: 'core:entity_name', target: 'this', name: 'Toast' });
  assert.equal(pool('sheep').conditions[1].name, 'jeb_');
  assert.equal(Object.keys(nested).length, 17);
});

test('unsupported head rules stay pending as complete tables', () => {
  const { pending } = coverage;
  for (const { entity, reason } of pending) {
    assert.throws(() => translateDrop(entity, upstream[entity], source.catalog.entries, entities, nested), { message: reason });
  }
  assert.deepEqual(pending.map(rule => rule.entity), ['illusioner']);
  const conditional = structuredClone(upstream.allay);
  conditional.pools[0].entries[0].modifier[0].condition = { type: 'entity_properties' };
  assert.throws(() => translateDrop('allay', conditional, source.catalog.entries, entities), /requires a Bedrock mapping/);
});

test('recipes and trades reference valid Bedrock inputs and their owning outputs', async () => {
  const items = new Set(Object.values(MinecraftItemTypes));
  const recipes = source.catalog.entries.flatMap(({ id, recipe }) => recipe ? [{ id, ...recipe }] : []);
  for (const source of recipes) {
    const recipe = (await read(`${library('mini_blocks_recipes')}/recipes/${source.id}.json`))['minecraft:recipe_shapeless'];
    assert.deepEqual(recipe.tags, ['stonecutter']);
    assert.deepEqual(recipe.ingredients, [{ item: bedrockItem(source.ingredient) }]);
    assert.ok(items.has(recipe.ingredients[0].item), recipe.ingredients[0].item);
    assert.deepEqual(recipe.unlock, [{ item: recipe.ingredients[0].item }]);
    assert.equal(recipe.result.item, `bt_dc_mini_blocks:${source.id}`);
    assert.equal(recipe.result.count, source.count);
  }
  const expectedPools = { wandering_trades: ['miniblock'], hermit_trades: ['hermit'], combined_trades: ['miniblock', 'hermit'] };
  for (const [id, pools] of Object.entries(expectedPools)) {
    const table = await read(`${library(id)}/trading/economy_trades/wandering_trader_trades.json`);
    assert.deepEqual(table.tiers[0].groups.slice(0, vanilla.tiers[0].groups.length), vanilla.tiers[0].groups);
    const added = table.tiers[0].groups.slice(vanilla.tiers[0].groups.length);
    assert.deepEqual(added.map(group => group.num_to_select), pools.map(kind => kind === 'miniblock' ? 15 : 2));
    for (const [index, group] of added.entries()) {
      const kind = pools[index];
      const offers = source.catalog.entries
        .filter(entry => entry.kind === kind)
        .flatMap(entry => (entry.offers ?? []).map(offer => ({ id: entry.id, ...offer })))
        .sort((a, b) => a.order - b.order);
      assert.equal(group.trades.length, offers.length);
      for (const [position, trade] of group.trades.entries()) {
        const offer = offers[position];
        assert.deepEqual(trade.wants, offer.wants.map(({ item, quantity }) => ({
          item: bedrockItem(item), quantity,
        })));
        for (const wanted of trade.wants) assert.ok(items.has(wanted.item), wanted.item);
        assert.deepEqual(trade.gives, [{ item: `${namespaces[kind]}:${offer.id}`, quantity: offer.count }]);
        assert.equal(trade.max_uses, offer.maxUses);
      }
    }
  }
});

test('production excludes GameTest', async () => {
  await assert.rejects(read(`${library('mini_blocks_bp')}/test_data/head_drops.json`), { code: 'ENOENT' });
  await assert.rejects(readFile(path.join(root, library('mini_blocks_bp'), 'test_data/head_drops.ts')), { code: 'ENOENT' });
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
