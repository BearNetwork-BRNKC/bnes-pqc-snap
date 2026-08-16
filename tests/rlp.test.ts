import { describe, expect, it } from 'vitest';
import { bytesToHex } from '../src/bytes.js';
import { computePqcSigningHash, rlpEncode } from '../src/rlp.js';

const VECTOR = {
  chainId: '0x9c8ce',
  nonce: '0x2a',
  gasPrice: '0x3b9aca00',
  gas: '0x5208',
  to: '0x1111111111111111111111111111111111111111',
  value: '0x2386f26fc10000',
  data: '0xdeadbeef',
  accessList: [{
    address: '0x2222222222222222222222222222222222222222',
    storageKeys: ['0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'],
  }],
} as const;

describe('BNES Quantum Envelope hash', () => {
  it('uses canonical RLP scalar encoding', () => {
    expect(bytesToHex(rlpEncode([new Uint8Array(), new Uint8Array([0x7f])]))).toBe('0xc2807f');
  });

  it('reproduces the frozen mainnet PQCSigningHash vector', () => {
    expect(bytesToHex(computePqcSigningHash(VECTOR))).toBe('0xa715bcea0bf14b5047e0a0b24a3633e33b94857589bac463b095dd8c16dad6bb');
  });

  it('changes when a signed transaction field is tampered with', () => {
    const original = bytesToHex(computePqcSigningHash(VECTOR));
    const tampered = bytesToHex(computePqcSigningHash({ ...VECTOR, value: '0x01' }));
    expect(tampered).not.toBe(original);
  });
});
