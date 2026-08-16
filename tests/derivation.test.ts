import { describe, expect, it } from 'vitest';
import { bytesToHex } from '../src/bytes.js';
import { deriveMlDsaSeed } from '../src/derivation.js';

const SNAP_ENTROPY_VECTOR = Uint8Array.from({ length: 32 }, (_, index) => index);

describe('PQC Wallet Derivation v1', () => {
  it('reproduces the frozen HKDF-SHA-512 test vector', () => {
    expect(bytesToHex(deriveMlDsaSeed(SNAP_ENTROPY_VECTOR))).toBe(
      '0x9f48a59eee7a59c00aeeff6c7aef2aafc06e929bc59a20ad10a53d23b334e09f',
    );
  });

  it('restores the same seed after a reinstall when Snap entropy is unchanged', () => {
    const before = deriveMlDsaSeed(SNAP_ENTROPY_VECTOR);
    const after = deriveMlDsaSeed(Uint8Array.from(SNAP_ENTROPY_VECTOR));
    expect(after).toEqual(before);
  });

  it('rejects entropy of any other length', () => {
    expect(() => deriveMlDsaSeed(new Uint8Array(31))).toThrow('exactly 32 bytes');
  });
});
