import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const presets = {
  mini_blocks: ['miniBlocks'], more_mob_heads: ['mobHeads'],
  wandering_trades: ['wanderingTrades'], wandering_trades_hermit: ['hermitTrades'],
  all: ['miniBlocks', 'mobHeads', 'hermitTrades'],
};

export function resolvePacks(features) {
  const selected = new Set(features);
  if (!selected.size) throw new Error('Select at least one acquisition pack');
  for (const id of selected) if (!['miniBlocks', 'mobHeads', 'wanderingTrades', 'hermitTrades'].includes(id)) throw new Error(`Unknown feature: ${id}`);
  if (selected.has('hermitTrades')) selected.delete('wanderingTrades');
  const dependencies = {
    miniBlocks: ['resources', 'content'],
    mobHeads: ['mobHeadsResources'],
    wanderingTrades: ['resources', 'content'],
    hermitTrades: ['resources', 'content', 'hermitHeadsResources', 'hermitHeads'],
  };
  const packs = new Set();
  for (const feature of [...selected].sort()) {
    for (const dependency of dependencies[feature]) packs.add(dependency);
    packs.add(feature);
  }
  return [...packs];
}

async function descendants(directory, prefix = '') {
  const files = {};
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(directory, entry.name);
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) Object.assign(files, await descendants(file, `${name}/`));
    else if (entry.isFile()) files[name] = [new Uint8Array(await readFile(file)), { mtime: new Date('2000-01-01T00:00:00Z') }];
    else throw new Error(`Unexpected pack entry: ${file}`);
  }
  return files;
}

export async function assemble({ test = false, preset } = {}) {
  const definitions = JSON.parse(await readFile(path.join(root, 'data/packs.json'), 'utf8'));
  const library = path.join(root, 'build', test ? 'test-library' : 'library');
  const choices = test ? { test: presets.all } : preset ? { [preset]: presets[preset] ?? preset.split(',') } : presets;
  for (const [name, features] of Object.entries(choices)) {
    if (!/^[a-zA-Z0-9_,]+$/.test(name)) throw new Error(`Invalid bundle name: ${name}`);
    const destination = test ? path.join(root, 'build/test') : path.join(root, 'build/bundles', name);
    const relative = path.relative(path.join(root, 'build'), destination);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !relative) throw new Error('Bundle must be inside build/');
    const selected = resolvePacks(features);
    for (const id of selected) await readFile(path.join(library, definitions[id].output, 'manifest.json'));
    await rm(destination, { recursive: true, force: true });
    await mkdir(destination, { recursive: true });
    for (const id of selected) await cp(path.join(library, definitions[id].output), path.join(destination, definitions[id].output), { recursive: true });
    if (!test) {
      await mkdir(path.join(root, 'dist'), { recursive: true });
      const files = await descendants(destination);
      Object.assign(files, await descendants(path.join(root, 'licenses'), 'licenses/'));
      await writeFile(path.join(root, 'dist', `${name}.mcaddon`), zipSync(files, { level: 6 }));
    }
    console.info(`Assembled ${name}: ${selected.join(', ')}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await assemble({ test: process.argv.includes('--test'), preset: process.argv.find(argument => argument.startsWith('--preset='))?.slice(9) });
}
