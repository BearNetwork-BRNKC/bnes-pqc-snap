import { hmac } from '@noble/hashes/hmac.js';
import { sha512 } from '@noble/hashes/sha2.js';
import {
  BNES_MAINNET_CHAIN_ID,
  DERIVATION_VERSION,
  HKDF_INFO_LABEL,
  HKDF_SALT_LABEL,
  SNAP_ID,
  WALLET_ROLE,
} from './constants.js';
import { concatBytes, utf8, wipe } from './bytes.js';

function u64be(value: bigint): Uint8Array {
  const output = new Uint8Array(8);
  for (let index = 7; index >= 0; index -= 1) {
    output[index] = Number((value >> BigInt((7 - index) * 8)) & 0xffn);
  }
  return output;
}

/**
 * PQC Wallet Derivation v1.
 *
 * salt = SHA-512(UTF8("BNES:WALLET-PQC:HKDF-SALT:v1"))
 * info = UTF8("BNES:WALLET-PQC:ML-DSA-87:v1") || 0x00 ||
 *        UTF8("BNES_WALLET_QTX_V1") || 0x00 || U64BE(chainId) ||
 *        UTF8("npm:@bearnetwork/bnes-pqc-snap")
 */
export function deriveMlDsaSeed(snapEntropy: Uint8Array): Uint8Array {
  if (snapEntropy.length !== 32) {
    throw new Error('Snap entropy must be exactly 32 bytes');
  }
  const salt = sha512(utf8(HKDF_SALT_LABEL));
  const info = concatBytes(
    utf8(HKDF_INFO_LABEL),
    new Uint8Array([0]),
    utf8(WALLET_ROLE),
    new Uint8Array([0]),
    u64be(BNES_MAINNET_CHAIN_ID),
    utf8(SNAP_ID),
    new Uint8Array([DERIVATION_VERSION]),
  );
  const prk = hmac(sha512, salt, snapEntropy);
  const output = hmac(sha512, prk, concatBytes(info, new Uint8Array([1]))).slice(0, 32);
  wipe(prk);
  return output;
}
