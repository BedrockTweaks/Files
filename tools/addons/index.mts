import { deepStrictEqual, ok } from 'node:assert';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import Ajv from 'ajv';
import { strFromU8, unzipSync } from 'fflate';

interface Catalog {
  categories: { id: string; packs: { path: string; disabled?: boolean }[] }[];
  combinations?: { id: string; combines: string[] }[];
}

interface Identity {
  uuid: string;
  version: string | number[];
}

interface Manifest {
  header: Identity & { pack_optimization_version?: string };
  dependencies?: (Identity | { module_name: string })[];
}

const root = join(import.meta.dirname, '../..');

function identity({ uuid, version }: Identity): string {
  return `${uuid.toLowerCase()}@${Array.isArray(version) ? version.join('.') : version}`;
}

function catalogEntries(catalog: Catalog): Set<string> {
  const ajv = new Ajv({ allErrors: true });

  ajv.addSchema(JSON.parse(readFileSync(join(root, 'schemas/packs.schema.json'), 'utf8')), 'packs.schema.json');
  const schema = JSON.parse(readFileSync(join(root, 'schemas/addons.schema.json'), 'utf8'));

  if (!ajv.validate(schema, catalog)) { throw new Error(ajv.errorsText()); }

  const entries = new Set<string>();
  const categories = new Set<string>();
  const options = new Set<string>();

  for (const category of catalog.categories) {
    ok(!categories.has(category.id), `Duplicate addon category: ${category.id}`);
    categories.add(category.id);

    for (const pack of category.packs) {
      const path = `${category.id}/${pack.path}`;

      ok(!options.has(path), `Duplicate addon entry: ${path}`);
      options.add(path);

      if (!pack.disabled) { entries.add(path); }
    }
  }

  for (const { id, combines } of catalog.combinations ?? []) {
    ok(id.split('/').length >= 3, `Invalid addon combination path: ${id}`);

    for (const path of combines) { ok(options.has(path), `Unknown addon in ${id}: ${path}`); }

    entries.add(id);
  }

  return new Set([...entries].map(path => `files/${path}`));
}

function archiveManifest(source: string, archive: string): Manifest {
  const names = new Set<string>();
  const contents = unzipSync(readFileSync(join(source, archive)), {
    filter: ({ name }) => {
      if (name.endsWith('/')) { return false; }

      const key = name.toLowerCase();
      const unsafe = key.includes('\\') || key.includes(':') || key.includes('\0')
        || key.split('/').some(part => !part || part === '.' || part === '..');

      ok(!unsafe && !names.has(key), `Invalid or duplicate entry in ${archive}: ${name}`);
      names.add(key);

      return name === 'manifest.json';
    },
  });

  ok(contents['manifest.json'], `Missing manifest in ${archive}`);

  return JSON.parse(strFromU8(contents['manifest.json']));
}

/** Verify packaged manifests before exposing the deployment files to the API. */
export function verifyAddons(source: string, stage?: string): number {
  const entries = catalogEntries(JSON.parse(readFileSync(join(source, 'packs.json'), 'utf8')));
  const projects = new Set([...entries].map(path => posix.dirname(path)));
  const ids = new Set<string>();
  const dependencies = new Map<string, string>();
  const files = ['packs.json'];

  function register(manifest: Manifest, file: string): void {
    const id = identity(manifest.header);

    ok(!ids.has(id), `Duplicate addon ${id} in ${file}`);
    ids.add(id);

    for (const dependency of manifest.dependencies ?? []) {
      if ('uuid' in dependency) { dependencies.set(identity(dependency), file); }
    }
  }

  const shared = join(source, 'dependencies');

  if (existsSync(shared)) {
    for (const file of readdirSync(shared, { withFileTypes: true })) {
      if (!file.isFile() || !/\.mcpack$/i.test(file.name)) { continue; }

      ok(/^[@\w+-][@\w.+-]*\.mcpack$/i.test(file.name), `Invalid dependency filename: ${file.name}`);
      const archive = join('dependencies', file.name);

      register(archiveManifest(source, archive), archive);
      files.push(archive);
    }
  }

  for (const project of projects) {
    const build = join(project, 'build');

    for (const pack of readdirSync(join(source, build), { withFileTypes: true })) {
      if (!pack.isDirectory()) { continue; }

      const directory = join(build, pack.name);
      const loose = join(directory, 'manifest.json');
      const archive = join(project, 'dist', pack.name, `${pack.name}.brpak`);
      const manifest: Manifest = JSON.parse(readFileSync(join(source, loose), 'utf8'));
      const optimized = archiveManifest(source, archive);

      // BDS marks the packed copy with the optimization format.
      delete optimized.header.pack_optimization_version;
      deepStrictEqual(optimized, manifest, `Stale packaged manifest in ${archive}`);

      register(manifest, loose);
      entries.delete(`${project}/${pack.name}`);
      files.push(loose, archive);

      for (const name of readdirSync(join(source, directory))) {
        if (/^pack_icon\.(png|gif)$/.test(name)) { files.push(join(directory, name)); }
      }
    }
  }

  for (const [id, file] of dependencies) { ok(ids.has(id), `Missing dependency ${id} required by ${file}`); }

  ok(!entries.size, `Missing addon packs: ${[...entries].join(', ')}`);

  if (stage) {
    mkdirSync(stage);

    for (const file of files) {
      mkdirSync(dirname(join(stage, file)), { recursive: true });
      copyFileSync(join(source, file), join(stage, file));
    }
  }

  return ids.size;
}

if (import.meta.main) {
  const [, , option, stage] = process.argv;

  if (option && (option !== '--stage' || !stage)) { throw new Error('Usage: yarn verify:addons [--stage <new directory>]'); }

  console.info(`Verified ${verifyAddons(join(root, 'addons'), stage)} addon packs.`);
}
