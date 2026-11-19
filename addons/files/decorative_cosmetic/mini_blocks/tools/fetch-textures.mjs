import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalog = JSON.parse(await readFile(path.join(root, 'data/catalog.json'), 'utf8'));
const owners = { miniblock: 'resources', mob_head: 'mob_heads_resources', hermit: 'hermit_heads_resources' };
const destinations = new Map();
for (const entry of catalog) {
  const files = destinations.get(entry.texture) ?? new Set();
  files.add(path.join(root, 'packs', owners[entry.kind], 'textures', entry.kind, `${entry.texture}.png`));
  destinations.set(entry.texture, files);
}
let previous = {};
try { previous = JSON.parse(await readFile(path.join(root, 'data/textures.json'), 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const pending = [...new Set(catalog.map(entry => entry.texture))].sort();
const records = {};
let completed = 0;
async function worker() {
  for (;;) {
    const hash = pending.shift();
    if (!hash) return;
    const files = [...destinations.get(hash)];
    const file = files[0];
    let bytes;
    try { bytes = await readFile(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!bytes) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(`https://textures.minecraft.net/texture/${hash}`, { signal: AbortSignal.timeout(30000) });
          if (!response.ok) throw new Error(`HTTP ${response.status} fetching texture ${hash}`);
          bytes = Buffer.from(await response.arrayBuffer());
          break;
        } catch (error) { if (attempt === 2) throw error; }
      }
    }
    if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`Not a PNG: ${hash}`);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (previous[hash] && previous[hash].sha256 !== sha256) throw new Error(`Texture checksum changed: ${hash}`);
    records[hash] = { sha256, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
    for (const destination of files) {
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, bytes);
    }
    if (++completed % 50 === 0) console.info(`Textures: ${completed}`);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
await writeFile(path.join(root, 'data/textures.json'), `${JSON.stringify(Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
console.info(`Verified ${completed} textures.`);
