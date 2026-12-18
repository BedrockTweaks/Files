import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { verifyAddons } from './index.mts';

const catalog = {
  section: 'addons',
  categories: [{ id: 'group', packs: [
    { path: 'example/main', name: 'Example' }, { path: 'example/option' }, { path: 'unfinished/bp', disabled: true },
  ] }],
  combinations: [{ id: 'group/example/both', combines: ['group/example/main', 'group/example/option'] }],
};

function fixture(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'bt-addon-'));

  t.after(() => rmSync(root, { force: true, recursive: true }));
  writeFileSync(join(root, 'packs.json'), JSON.stringify(catalog));

  mkdirSync(join(root, 'dependencies'));
  const ui = { header: { uuid: 'ui', version: '1.0.0' }, modules: [{ type: 'resources' }] };

  writeFileSync(join(root, 'dependencies/ui.mcpack'), zipSync({
    'manifest.json': strToU8(JSON.stringify(ui)),
    'textures/ui/guide.png': strToU8('icon'),
  }));

  for (const pack of ['main', 'option', 'both']) {
    const project = 'files/group/example';
    const build = join(root, project, 'build', pack);
    const dist = join(root, project, 'dist', pack);
    const header = { uuid: pack, version: '1.0.0' };
    const manifest = { header, dependencies: [
      { uuid: 'ui', version: [1, 0, 0] }, { module_name: '@minecraft/server' },
    ] };

    mkdirSync(build, { recursive: true });
    mkdirSync(dist, { recursive: true });
    writeFileSync(join(build, 'manifest.json'), JSON.stringify(manifest));
    writeFileSync(join(build, 'pack_icon.png'), 'icon');
    writeFileSync(join(build, 'main.js'), 'script');
    const optimized = { ...manifest, header: { ...header, pack_optimization_version: '1.0.0' } };

    writeFileSync(join(dist, `${pack}.brpak`), zipSync({ 'manifest.json': strToU8(JSON.stringify(optimized)) }));
  }

  return root;
}

void test('stages the catalog, manifest, icon and BRPAK for each published pack', t => {
  const root = fixture(t);
  const stage = join(root, 'stage');

  assert.equal(verifyAddons(root, stage), 4);
  assert.deepEqual(JSON.parse(readFileSync(join(stage, 'packs.json'), 'utf8')), catalog);
  assert.ok(existsSync(join(stage, 'files/group/example/build/main/pack_icon.png')));
  assert.ok(existsSync(join(stage, 'files/group/example/build/both/manifest.json')));
  assert.deepEqual(readdirSync(join(stage, 'dependencies')), ['ui.mcpack']);
  assert.deepEqual(readFileSync(join(stage, 'dependencies/ui.mcpack')), readFileSync(join(root, 'dependencies/ui.mcpack')));
  assert.ok(!existsSync(join(stage, 'files/group/example/build/main/main.js')));
  assert.ok(!existsSync(join(stage, 'files/group/unfinished')));
});

void test('rejects stale archives and missing dependencies before staging', t => {
  const root = fixture(t);
  const stage = join(root, 'stage');

  writeFileSync(join(root, 'files/group/example/build/main/manifest.json'), JSON.stringify({ header: { uuid: 'old' } }));
  assert.throws(() => verifyAddons(root, stage), /Stale packaged manifest/);
  const missing = fixture(t);

  rmSync(join(missing, 'dependencies/ui.mcpack'));
  assert.throws(() => verifyAddons(missing, stage), /Missing dependency ui@1.0.0/);
  assert.ok(!existsSync(stage));
});

void test('checks dependencies inside shared packs and rejects duplicate identities', t => {
  const root = fixture(t);
  const dependency = join(root, 'dependencies/other.mcpack');
  const ui = join(root, 'dependencies/ui.mcpack');

  writeFileSync(dependency, readFileSync(ui));
  assert.throws(() => verifyAddons(root), /Duplicate addon ui@1.0.0/);
  writeFileSync(dependency, zipSync({ 'inner/manifest.json': strToU8('{}') }));
  assert.throws(() => verifyAddons(root), /Missing manifest/);
  const manifest = {
    header: { uuid: 'other', version: [1, 0, 0] },
    dependencies: [{ uuid: 'extra', version: '2.0.0' }],
  };

  writeFileSync(dependency, zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)) }));
  assert.throws(() => verifyAddons(root), /Missing dependency extra@2.0.0/);
});

void test('rejects addon root versions, unsafe paths and missing combinations', t => {
  const root = fixture(t);
  const check = (invalid: object, pattern: RegExp): void => {
    writeFileSync(join(root, 'packs.json'), JSON.stringify({ ...catalog, ...invalid }));
    assert.throws(() => verifyAddons(root), pattern);
  };

  check({ version: [1, 26, 50] }, /additional properties/);
  check({ categories: [...catalog.categories, ...catalog.categories] }, /Duplicate addon category/);
  check({ categories: [{ id: 'group', packs: [{ path: 'example/main' }, { path: 'example/main' }] }] }, /Duplicate addon entry/);
  check({ categories: [{ id: 'group', packs: [{ path: '../escape' }] }] }, /pattern/);
  check({ combinations: [{ ...catalog.combinations[0], id: 'group/example/unknown' }] }, /Missing addon packs/);
});
