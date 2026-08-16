import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = resolve(root, 'dist');
const files = (await readdir(dist)).filter((file) => file !== 'integrity.json').sort();
const entries = [];
for (const file of files) {
  const body = await readFile(resolve(dist, file));
  entries.push({ file, sha256: createHash('sha256').update(body).digest('hex') });
}
await writeFile(resolve(dist, 'integrity.json'), `${JSON.stringify({ algorithm: 'sha256', files: entries }, null, 2)}\n`);
