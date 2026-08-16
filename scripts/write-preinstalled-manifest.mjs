import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const manifest = JSON.parse(
  await readFile(resolve(root, 'snap.manifest.json'), 'utf8'),
);
const bundlePath = 'dist/bundle.cjs';
const bundle = await readFile(resolve(root, bundlePath), 'utf8');

const preinstalled = {
  snapId: 'npm:@bearnetwork/bnes-pqc-snap',
  manifest,
  files: [{ path: bundlePath, value: bundle }],
  removable: false,
  hideSnapBranding: true,
};

await writeFile(
  resolve(root, 'dist', 'preinstalled-snap.json'),
  `${JSON.stringify(preinstalled)}\n`,
);
