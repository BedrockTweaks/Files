import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { argv } from 'node:process';
import vanillaTweaks from '../data/upstream/vanilla-tweaks.json' with { type: 'json' };
import overridesData from '../data/upstream/texture-overrides.json' with { type: 'json' };
import type { SourceEntry } from './import-vt.ts';

interface TextureRecord {
  sha256: string;
  width: number;
  height: number;
}

function checksum(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

async function readIfExists(file: string): Promise<Buffer | undefined> {
  try {
    return await readFile(file);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return undefined;
    }

    throw error;
  }
}

async function downloadTexture(hash: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`https://textures.minecraft.net/texture/${hash}`, {
        signal: AbortSignal.timeout(30000),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching texture ${hash}`);
      }

      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === 3) {
        throw error;
      }
    }
  }
}

const root = join(import.meta.dirname, '..');
const texturesPath = join(root, 'data', 'upstream', 'textures.json');
const overrides: Record<string, { source: string; sha256: string }> = overridesData;
const owners = new Map([
  ['miniblock', 'mini_blocks_rp'],
  ['mob_head', 'more_mob_heads_rp/subpacks/classic'],
  ['hermit', 'hermit_heads_rp'],
]);

type TextureRecords = Record<string, TextureRecord | undefined>;

function parseRecords(contents: string | undefined): TextureRecords {
  return contents === undefined ? {} : JSON.parse(contents);
}

export async function prepareTextureRecords(
  entries: SourceEntry[],
): Promise<TextureRecords> {
  const previous = parseRecords((await readIfExists(texturesPath))?.toString('utf8'));
  const missing = entries.filter(entry => !previous[entry.texture]);

  return missing.length ? fetchTextures(missing, true) : previous;
}

async function fetchTextures(
  entries: SourceEntry[],
  preserveOtherRecords: boolean,
): Promise<TextureRecords> {
  // Entries can share one source hash while keeping filenames based on catalog IDs.
  const destinations = new Map<string, Set<string>>();

  for (const entry of entries) {
    const owner = owners.get(entry.kind);

    if (!owner) {
      throw new Error(`Unknown texture kind: ${entry.kind}`);
    }

    const files = destinations.get(entry.texture) ?? new Set<string>();

    files.add(
      join(root, 'packs', owner, 'textures', entry.kind, `${entry.id}.png`),
    );
    destinations.set(entry.texture, files);
  }

  // Check texture bytes against previous checksum pins before writing copies.
  const storedRecords = (await readIfExists(texturesPath))?.toString('utf8');
  const previous = parseRecords(storedRecords);
  const knownChecksums = new Set(
    Object.values(previous).map(record => record?.sha256),
  );
  const pending = [...destinations].sort(([a], [b]) => a.localeCompare(b));
  const records = new Map<string, TextureRecord>();

  if (preserveOtherRecords) {
    for (const [hash, record] of Object.entries(previous)) {
      if (record && !destinations.has(hash)) {
        records.set(hash, record);
      }
    }
  }

  let completed = 0;

  async function worker(): Promise<void> {
    for (;;) {
      // Claim a hash before awaiting I/O so only one worker handles it.
      const texture = pending.shift();

      if (!texture) {
        return;
      }

      const [hash, paths] = texture;
      const previousRecord = previous[hash];
      const onDisk = new Map<string, string | undefined>();
      let bytes: Buffer | undefined;

      // A readable filename can outlast its source hash when the catalog changes.
      for (const file of paths) {
        const cached = await readIfExists(file);
        const cachedChecksum = cached && checksum(cached);
        const override = overrides[relative(root, file).split(sep).join('/')];

        if (override?.source === hash) {
          if (cachedChecksum !== override.sha256) {
            throw new Error(`Texture override checksum changed: ${file}`);
          }

          continue;
        }

        onDisk.set(file, cachedChecksum);

        if (cached && cachedChecksum === previousRecord?.sha256) {
          bytes ??= cached;
        }
      }

      bytes ??= await downloadTexture(hash);

      if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
        throw new Error(`Not a PNG: ${hash}`);
      }

      const sha256 = checksum(bytes);

      if (previousRecord && previousRecord.sha256 !== sha256) {
        throw new Error(`Texture checksum changed: ${hash}`);
      }

      for (const [file, cachedChecksum] of onDisk) {
        if (
          cachedChecksum
          && cachedChecksum !== sha256
          && !knownChecksums.has(cachedChecksum)
        ) {
          throw new Error(`Texture checksum changed: ${file}`);
        }
      }

      records.set(hash, {
        sha256,
        width: bytes.readUInt32BE(16),
        height: bytes.readUInt32BE(20),
      });

      for (const [destination, cachedChecksum] of onDisk) {
        if (cachedChecksum === sha256) {
          continue;
        }

        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, bytes);
      }

      completed++;

      if (completed % 50 === 0) {
        console.info(`Textures: ${completed}`);
      }
    }
  }

  await Promise.all(Array.from({ length: 8 }, worker));

  // Use a stable order for the registry because downloads can finish in any order.
  const sortedRecords = Object.fromEntries(
    [...records].sort(([a], [b]) => a.localeCompare(b)),
  );
  const registry = `${JSON.stringify(sortedRecords, null, 2)}\n`;

  if (storedRecords?.replaceAll('\r\n', '\n') !== registry) {
    await writeFile(texturesPath, registry);
  }

  console.info(`Verified ${completed} textures.`);

  return sortedRecords;
}

if (import.meta.main) {
  const kind = argv[2];

  if (kind && !owners.has(kind)) {
    throw new Error(`Unknown catalog kind: ${kind}`);
  }

  const { entries } = vanillaTweaks.catalog;
  const selected = kind ? entries.filter(entry => entry.kind === kind) : entries;

  await fetchTextures(selected, kind !== undefined);
}
