import { keccak_256 } from '@noble/hashes/sha3.js';
import { bigintToMinimalBytes, concatBytes, hexToBytes } from './bytes.js';

type RlpValue = Uint8Array | readonly RlpValue[];

function lengthBytes(length: number): Uint8Array {
  return bigintToMinimalBytes(BigInt(length));
}

export function rlpEncode(value: RlpValue): Uint8Array {
  if (value instanceof Uint8Array) {
    if (value.length === 1 && value[0] < 0x80) {
      return value;
    }
    if (value.length < 56) {
      return concatBytes(new Uint8Array([0x80 + value.length]), value);
    }
    const length = lengthBytes(value.length);
    return concatBytes(new Uint8Array([0xb7 + length.length]), length, value);
  }
  const body = concatBytes(...value.map((item) => rlpEncode(item)));
  if (body.length < 56) {
    return concatBytes(new Uint8Array([0xc0 + body.length]), body);
  }
  const length = lengthBytes(body.length);
  return concatBytes(new Uint8Array([0xf7 + length.length]), length, body);
}

export type QuantumEnvelopeSigningFields = {
  chainId: string;
  nonce: string;
  gasPrice: string;
  gas: string;
  to?: string | null;
  value: string;
  data?: string;
  accessList?: readonly {
    address: string;
    storageKeys: readonly string[];
  }[];
};

function parseQuantity(value: string, label: string): bigint {
  if (!/^0x[0-9a-fA-F]+$/u.test(value)) {
    throw new Error(`${label} must be a hexadecimal quantity`);
  }
  return BigInt(value);
}

function encodeQuantity(value: string, label: string): Uint8Array {
  return bigintToMinimalBytes(parseQuantity(value, label));
}

function encodeAccessList(accessList: QuantumEnvelopeSigningFields['accessList'] = []): RlpValue {
  return accessList.map(({ address, storageKeys }) => [
    hexToBytes(address, 20),
    storageKeys.map((key) => hexToBytes(key, 32)),
  ]);
}

/** Matches BNES_Node QuantumEnvelopeTx.PQCSigningHash exactly. */
export function computePqcSigningHash(fields: QuantumEnvelopeSigningFields): Uint8Array {
  const encoded = rlpEncode([
    encodeQuantity(fields.chainId, 'chainId'),
    encodeQuantity(fields.nonce, 'nonce'),
    encodeQuantity(fields.gasPrice, 'gasPrice'),
    encodeQuantity(fields.gas, 'gas'),
    fields.to ? hexToBytes(fields.to, 20) : new Uint8Array(),
    encodeQuantity(fields.value, 'value'),
    hexToBytes(fields.data ?? '0x'),
    encodeAccessList(fields.accessList),
  ]);
  return keccak_256(encoded);
}
