import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'packs/more_mob_heads_rp/subpacks/vanilla');
const output = path.join(root, 'build/more_mob_heads_rp/subpacks/vanilla');
const read = async file => JSON.parse(await readFile(file, 'utf8'));
const catalog = await read(path.join(root, 'data/catalog.json'));
const { namespace } = await read(path.join(root, 'packs/more_mob_heads_bp/manifest.json'));
const heads = catalog.filter(entry => entry.kind === 'mob_head');
const assignments = await read(path.join(root, 'data/mob-head-models.json'));
const nativeShapes = await read(path.join(root, 'tests/fixtures/vanilla-head-shapes.json'));
const modelKeys = new Map(Object.entries(assignments).flatMap(
  ([model, entries]) => entries.map(id => [id, model]),
));

function uvRects(cube) {
  if (!Array.isArray(cube.uv)) return Object.values(cube.uv);
  const [u, v] = cube.uv;
  const [width, height, depth] = cube.size.map(Math.floor);
  return [
    { uv: [u + depth, v + depth], uv_size: [width, height] },
    { uv: [u, v + depth], uv_size: [depth, height] },
    { uv: [u + 2 * depth + width, v + depth], uv_size: [width, height] },
    { uv: [u + depth + width, v + depth], uv_size: [depth, height] },
    { uv: [u + depth, v], uv_size: [width, depth] },
    { uv: [u + depth + width, v + depth], uv_size: [width, -depth] },
  ].filter(face => face.uv_size.every(value => value !== 0));
}

function nativeShapeHash(bones) {
  const list = bones.filter(bone => bone.name !== 'head_root')
    .toSorted((a, b) => a.name.localeCompare(b.name));
  const anchor = list.find(bone => bone.cubes?.length).cubes[0].origin;
  const relative = point => point.map((value, axis) =>
    Math.round((value - anchor[axis]) * 1e9) / 1e9 || 0);
  const shape = list.map(bone => ({
    name: bone.name,
    parent: bone.parent === 'head_root' ? null : bone.parent ?? null,
    pivot: relative(bone.pivot ?? [0, 0, 0]),
    rotation: bone.rotation ?? [0, 0, 0],
    mirror: bone.mirror ?? null,
    cubes: (bone.cubes ?? []).map(cube => ({
      origin: relative(cube.origin),
      size: cube.size,
      inflate: cube.inflate ?? 0,
      rotation: cube.rotation ?? [0, 0, 0],
      pivot: cube.pivot ? relative(cube.pivot) : null,
      mirror: cube.mirror ?? null,
    })),
  }));
  return createHash('sha256').update(JSON.stringify(shape)).digest('hex');
}

test('both visual subpacks provide models and textures for every shared head ID', async () => {
  const sourceAtlas = await read(path.join(source, 'textures/terrain_texture.json'));
  const atlas = await read(path.join(output, 'textures/terrain_texture.json'));
  const resourcePack = await read(path.join(source, '../../manifest.json'));
  assert.deepEqual(atlas, {
    ...sourceAtlas,
    resource_pack_name: resourcePack.namespace,
    texture_data: Object.fromEntries(Object.entries(sourceAtlas.texture_data)
      .map(([id, entry]) => [`${namespace}.${id}`, entry])),
  });
  assert.deepEqual(Object.keys(atlas.texture_data).sort(),
    heads.map(entry => `${namespace}.${entry.id}`).sort());
  assert.deepEqual(Object.values(assignments).flat().sort(), heads.map(entry => entry.id).sort());
  assert.equal(modelKeys.size, heads.length);
  const files = Object.keys(assignments).map(model => `${model}.geo.json`).sort();
  assert.deepEqual((await readdir(path.join(source, 'models/blocks')))
    .filter(file => file.endsWith('.geo.json')).sort(), files);
  assert.deepEqual((await readdir(path.join(output, 'models/blocks'))).sort(), files);
  const models = new Map();
  const shapes = new Set();
  for (const id of Object.keys(assignments)) {
    const file = `models/blocks/${id}.geo.json`;
    const authored = await read(path.join(source, file));
    const document = await read(path.join(output, file));
    const [model] = authored['minecraft:geometry'];
    const { texture_width: width, texture_height: height } = model.description;
    const variants = assignments[id].map(head => ({
      ...model,
      description: { ...model.description, identifier: `geometry.${namespace}.${head}` },
    }));
    assert.deepEqual(document, { ...authored, 'minecraft:geometry': variants }, `${id} export`);
    for (const variant of variants) models.set(variant.description.identifier, variant);
    const shape = structuredClone(model);
    delete shape.description.identifier;
    const signature = JSON.stringify(shape);
    assert.ok(!shapes.has(signature), `${id} duplicates an existing model`);
    shapes.add(signature);
    assert.ok(width > 0 && height > 0, id);
    const names = new Set(model.bones.map(bone => bone.name));
    assert.equal(names.size, model.bones.length, `${id} unique bones`);
    assert.ok(model.bones.some(bone => bone.cubes?.length), `${id} visible geometry`);
    for (const bone of model.bones) {
      assert.ok(!bone.parent || names.has(bone.parent), `${id}/${bone.name} parent`);
      const visited = new Set([bone.name]);
      let ancestor = bone;
      while (ancestor.parent) {
        assert.ok(!visited.has(ancestor.parent), `${id} cyclic hierarchy`);
        visited.add(ancestor.parent);
        ancestor = model.bones.find(candidate => candidate.name === ancestor.parent);
      }
      for (const cube of bone.cubes ?? []) {
        assert.ok(cube.size.every(value => Number.isFinite(value) && value >= 0), id);
        for (const face of uvRects(cube)) {
          for (let axis = 0; axis < 2; axis++) {
            const start = face.uv[axis];
            const end = start + face.uv_size[axis];
            assert.ok(Math.min(start, end) >= 0, `${id} UV minimum`);
            assert.ok(Math.max(start, end) <= (axis ? height : width), `${id} UV maximum`);
          }
        }
      }
    }
  }
  const defaultModels = new Map((await read(path.join(root,
    'build/more_mob_heads_rp/subpacks/classic/models/blocks/head.geo.json')))['minecraft:geometry']
    .map(model => [model.description.identifier, model]));
  const geometryIds = heads.map(({ id }) => `geometry.${namespace}.${id}`).sort();
  assert.deepEqual([...defaultModels.keys()].sort(), geometryIds);
  assert.deepEqual([...models.keys()].sort(), geometryIds);
  const classicAtlas = await read(path.join(root,
    'build/more_mob_heads_rp/subpacks/classic/textures/terrain_texture.json'));
  assert.deepEqual(Object.keys(classicAtlas.texture_data).sort(),
    Object.keys(atlas.texture_data).sort());
  for (const { id } of heads) {
    const model = models.get(`geometry.${namespace}.${id}`);
    const classic = defaultModels.get(model.description.identifier);
    assert.equal(classic.bones.length, 1);
    assert.equal(classic.bones[0].cubes.length, 2);
    assert.deepEqual(classicAtlas.texture_data[`${namespace}.${id}`].textures,
      [`textures/mob_head/${id}`]);
    const { texture_width: width, texture_height: height } = model.description;
    const { 'minecraft:block': block } = await read(path.join(root,
      `build/more_mob_heads_bp/blocks/${id}.json`));
    assert.equal(block.components['minecraft:geometry'].identifier, model.description.identifier);
    for (const permutation of block.permutations) {
      const geometry = permutation.components['minecraft:geometry'];
      if (geometry) assert.equal(geometry, model.description.identifier);
    }
    assert.equal(block.components['minecraft:material_instances']['*'].texture,
      `${namespace}.${id}`);
    const [texture] = atlas.texture_data[`${namespace}.${id}`].textures;
    assert.ok(texture.startsWith('textures/entity/') || texture.startsWith('textures/mob_head/'));
    if (texture.startsWith('textures/mob_head/')) {
      const bytes = await readFile(path.join(source, `${texture}.png`));
      assert.equal(bytes.readUInt32BE(16), width, `${id} texture width`);
      assert.equal(bytes.readUInt32BE(20), height, `${id} texture height`);
      assert.deepEqual(await readFile(path.join(output, `${texture}.png`)), bytes);
    }
  }
});

test('head sizes and relative poses match the pinned vanilla samples', async () => {
  assert.deepEqual(Object.keys(nativeShapes.models).sort(), Object.keys(assignments).sort());
  for (const [id, expected] of Object.entries(nativeShapes.models)) {
    const [model] = (await read(path.join(source, `models/blocks/${id}.geo.json`)))['minecraft:geometry'];
    const placement = model.bones.find(bone => bone.name === 'head_root');
    assert.ok(placement, `${id} placement root`);
    assert.equal(placement.parent, undefined);
    assert.equal(placement.cubes, undefined);
    assert.ok(placement.pivot.every(Number.isFinite), id);
    assert.ok(placement.rotation.every(Number.isFinite), id);
    assert.ok(model.bones.every(bone => !Object.hasOwn(bone, 'scale')), id);
    assert.equal(nativeShapeHash(model.bones), expected.sha256, `${id} authored geometry`);
  }
});

test('vanilla head bases retain characteristic head parts without mob limbs', async () => {
  const examples = {
    axolotl_head: ['head', 'left_gills', 'right_gills', 'top_gills'],
    parrot_head: ['head', 'head2', 'beak1', 'beak2', 'feather'],
    villager_brim_head: ['head', 'nose', 'helmet', 'brim'],
    goat_head: ['head', 'right_horn', 'left_horn'],
    warden_head: ['head', 'right_tendril', 'left_tendril'],
  };
  for (const [id, expected] of Object.entries(examples)) {
    const [model] = (await read(path.join(source, `models/blocks/${id}.geo.json`)))['minecraft:geometry'];
    const populated = model.bones.filter(bone => bone.cubes?.length).map(bone => bone.name);
    for (const name of expected) assert.ok(populated.includes(name), `${id}/${name}`);
    assert.ok(populated.every(name => !/arm|leg|body|tail/i.test(name)), id);
  }
});

test('matching mob variants use one model per family', () => {
  const families = {
    wolf_head: /_wolf_head$/,
    sheep_head: /_sheep_head$/,
    horse_head: /_horse_head$/,
    axolotl_head: /_axolotl_head$/,
    parrot_head: /_parrot_head$/,
  };
  for (const [model, pattern] of Object.entries(families)) {
    const variants = heads.filter(entry => pattern.test(entry.id));
    assert.ok(variants.length > 1, model);
    for (const { id } of variants) assert.equal(modelKeys.get(id), model, id);
  }
});
