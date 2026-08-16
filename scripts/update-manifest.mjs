import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const manifestPath = resolve(root, 'snap.manifest.json');
const bundle = await readFile(resolve(root, 'dist', 'bundle.cjs'));
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
// MetaMask Snap manifests require the 32-byte SHA-256 checksum as Base64.
manifest.source.shasum = createHash('sha256').update(bundle).digest('base64');
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
