import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import test from 'node:test';
import { validateManifest } from '@bedrock-core/builder/manifest';

const root = join(import.meta.dirname, '..');
const library = join(root, 'build');
const guides = [
  ['mini_blocks_bp', 'mini_blocks_rp'],
  ['hermit_heads_bp', 'hermit_heads_rp'],
  ['more_mob_heads_bp', 'more_mob_heads_rp'],
];

function read(...path: string[]): string {
  return readFileSync(join(...path), 'utf8');
}

function manifest(pack: string): ReturnType<typeof validateManifest> {
  return validateManifest(pack, JSON.parse(read(library, pack, 'manifest.json')));
}

for (const [behavior, resource] of guides) {
  test(`${behavior} registers only its own guide and links its compiled assets`, () => {
    const { namespace } = JSON.parse(read(root, 'packs', resource, 'manifest.json'));
    const bp = manifest(behavior);
    const rp = manifest(resource);

    assert.ok(bp.dependencies?.some(dep => 'uuid' in dep
      && dep.uuid === rp.header.uuid && dep.version === rp.header.version));
    const entry = bp.modules.find(module => module.type === 'script')?.entry;

    assert.ok(entry);
    const script = read(library, behavior, entry);
    const homes = [...script.matchAll(/(bt_dc_\w+):guide_home\b/g)]
      .map(match => match[1]);

    assert.deepEqual(new Set(homes), new Set([namespace]));
    assert.ok(script.includes(`${namespace}:guide_intro`));
    const { ui_defs: files }: { ui_defs: string[] }
      = JSON.parse(read(library, resource, 'ui/_ui_defs.json'));

    for (const file of files) {
      JSON.parse(read(library, resource, file));
    }

    for (const screen of ['guide_home', 'guide_intro']) {
      assert.ok(files.includes(`ui/core-ui/screens/${namespace}/${screen}.json`));
    }

    const page = read(root, 'packs', resource, 'guides/en_US/intro.mdx');
    const title = page.match(/^title: (.+)$/m)?.[1];

    assert.ok(title);
    assert.ok(read(library, resource, 'texts/en_US.lang')
      .includes(`${namespace}.guides.intro.title=${title}`));
  });
}

const options = [
  ['mini_blocks_recipes_bp', ['mini_blocks_bp'], ['bt_dc_mini_blocks/recipes']],
  ['wandering_trades_bp', ['mini_blocks_bp'], ['bt_dc_mini_blocks/trades']],
  ['hermit_trades_bp', ['hermit_heads_bp'], ['bt_dc_hermit_heads/trades']],
  ['combined_trades_bp', ['mini_blocks_bp', 'hermit_heads_bp'],
    ['bt_dc_mini_blocks/trades', 'bt_dc_hermit_heads/trades']],
] as const;

for (const [pack, owners, markers] of options) {
  test(pack + ' contains only data and links to the content it offers', () => {
    const data = manifest(pack);

    assert.deepEqual(data.modules.map(module => module.type), ['data']);
    assert.deepEqual(data.dependencies, owners.map((id) => {
      const { uuid, version } = manifest(id).header;

      return { uuid, version };
    }));
    assert.ok(!existsSync(join(library, pack, 'scripts')));
    const paths = readdirSync(join(library, pack, 'loot_tables'), { recursive: true })
      .map(path => path.toString().replaceAll(sep, '/'))
      .filter(path => path.endsWith('.json'));

    assert.deepEqual(paths.sort(), markers.map(marker => marker + '.json').sort());

    for (const path of paths) {
      const marker = JSON.parse(read(library, pack, 'loot_tables', path));

      assert.deepEqual(marker, { pools: [] });
    }
  });
}

test('guide editions expose exactly the acquisition methods available', () => {
  for (const [resource, editions] of [
    ['mini_blocks_rp', {
      recipes: ['recipes'], trades: ['trades'], both: ['recipes', 'trades'],
    }],
    ['hermit_heads_rp', { trades: ['trades'] }],
  ] as const) {
    const { ui_defs: files }: { ui_defs: string[] }
      = JSON.parse(read(library, resource, 'ui/_ui_defs.json'));
    const screens = files.map(file => file.split('/').at(-1));

    assert.ok(!screens.includes('guide_trades.json'));
    assert.ok(!screens.includes('guide_recipes.json'));

    for (const [name, pages] of Object.entries(editions)) {
      const prefix = 'edition_' + name + '_';

      const common = ['home', 'home_back', 'index', 'intro'];

      for (const page of [...common, 'recipes', 'trades']) {
        const available = [...common, ...pages].includes(page);

        assert.equal(screens.includes(prefix + 'guide_' + page + '.json'), available);
      }
    }
  }
});

test('only More Mob Heads offers visual subpacks', () => {
  const local = readdirSync(library, { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

  assert.deepEqual(local, [...guides.flat(), ...options.map(([id]) => id)].sort());

  for (const id of local) {
    const { subpacks } = JSON.parse(read(library, id, 'manifest.json'));

    assert.deepEqual(subpacks, id === 'more_mob_heads_rp'
      ? ['Vanilla', 'Classic'].map(name => ({
          folder_name: name.toLowerCase(), name, memory_performance_tier: 1,
        }))
      : undefined);
  }
});
