// Extracts a .mcpack/.mcaddon (zip) archive. GNU tar, the tar on Linux, cannot read zip files.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';

const [archive, target] = process.argv.slice(2);

for (const [name, data] of Object.entries(unzipSync(readFileSync(archive)))) {
  if (name.endsWith('/')) {
    continue;
  }

  const file = join(target, name);

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}
