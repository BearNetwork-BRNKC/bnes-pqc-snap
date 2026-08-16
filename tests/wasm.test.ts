import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bytesToHex } from '../src/bytes.js';
import { MlDsa87Wasm } from '../src/wasm.js';

const seed = Uint8Array.from({ length: 32 }, (_, index) => 255 - index);
const hash = Uint8Array.from({ length: 32 }, (_, index) => index + 1);

describe('ML-DSA-87 WASM', () => {
  it('deterministically derives, signs, and rejects tampering', async () => {
    const wasm = await MlDsa87Wasm.load(await readFile(resolve('dist/bnes_pqc_wasm_bg.wasm')));
    const publicKey = wasm.publicKey(Uint8Array.from(seed));
    const signature = wasm.sign(Uint8Array.from(seed), Uint8Array.from(hash));
    expect(publicKey).toHaveLength(2592);
    expect(signature).toHaveLength(4627);
    expect(bytesToHex(publicKey)).toMatch(/^0x[0-9a-f]{5184}$/u);
    expect(wasm.sign(Uint8Array.from(seed), Uint8Array.from(hash))).toEqual(signature);
    expect(wasm.verify(publicKey, hash, signature)).toBe(true);

    const changedHash = Uint8Array.from(hash);
    changedHash[0] ^= 1;
    const changedSignature = Uint8Array.from(signature);
    changedSignature[0] ^= 1;
    const changedPublicKey = Uint8Array.from(publicKey);
    changedPublicKey[0] ^= 1;
    expect(wasm.verify(publicKey, changedHash, signature)).toBe(false);
    expect(wasm.verify(publicKey, hash, changedSignature)).toBe(false);
    expect(wasm.verify(changedPublicKey, hash, signature)).toBe(false);
  });
});
