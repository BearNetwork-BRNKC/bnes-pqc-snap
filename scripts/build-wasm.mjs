import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const wasmDirectory = resolve(root, 'wasm');
const output = resolve(root, 'dist', 'bnes_pqc_wasm_bg.wasm');

await exec('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown'], {
  cwd: wasmDirectory,
  windowsHide: true,
});
await mkdir(dirname(output), { recursive: true });
await rm(output, { force: true });
await cp(resolve(wasmDirectory, 'target', 'wasm32-unknown-unknown', 'release', 'bnes_pqc_wasm.wasm'), output);
