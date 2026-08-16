import { Box, Heading, Text } from '@metamask/snaps-sdk/jsx';
import { bytesToHex, hexToBytes, wipe } from './bytes.js';
import {
  BNES_MAINNET_CHAIN_ID,
  BNES_MAINNET_CHAIN_ID_HEX,
  DERIVATION_VERSION,
  ML_DSA_87_PUBLIC_KEY_LENGTH,
  PQC_SIGNING_HASH_LENGTH,
  TRUSTED_BNS_ORIGIN_SUFFIX,
  TRUSTED_HTTPS_ORIGIN_SUFFIX,
  TRUSTED_ORIGINS,
} from './constants.js';
import { deriveMlDsaSeed } from './derivation.js';
import { computePqcSigningHash, type QuantumEnvelopeSigningFields } from './rlp.js';
import { getStoredState, savePublicState } from './state.js';
import { MlDsa87Wasm } from './wasm.js';

export type QuantumSignRequest = QuantumEnvelopeSigningFields & {
  expectedHash?: string;
};

export type SnapWasmLoader = () => Promise<MlDsa87Wasm>;

function isTrustedOrigin(origin: string): boolean {
  if (TRUSTED_ORIGINS.has(origin)) {
    return true;
  }
  try {
    const url = new URL(origin);
    return (
      (url.protocol === 'https:' && url.hostname.endsWith(TRUSTED_HTTPS_ORIGIN_SUFFIX)) ||
      (url.protocol === 'bnes:' && url.hostname.endsWith(TRUSTED_BNS_ORIGIN_SUFFIX))
    );
  } catch {
    return false;
  }
}

function assertTrustedOrigin(origin: string): void {
  if (!isTrustedOrigin(origin)) {
    throw new Error(`Origin is not authorized to use the BNES PQC Snap: ${origin}`);
  }
}

function assertMainnet(chainId: string): void {
  if (BigInt(chainId) !== BNES_MAINNET_CHAIN_ID) {
    throw new Error(`Only BearNetworkChain mainnet (${BNES_MAINNET_CHAIN_ID_HEX}) is supported`);
  }
}

function formatQuantity(value: string): string {
  return BigInt(value).toString(10);
}

async function getEntropy(): Promise<Uint8Array> {
  const entropy = await snap.request({
    method: 'snap_getEntropy',
    params: { version: DERIVATION_VERSION, salt: 'BNES_WALLET_QTX_V1' },
  });
  if (typeof entropy !== 'string') {
    throw new Error('Snap entropy response is invalid');
  }
  return hexToBytes(entropy, 32);
}

export function createPqcSnap(loadWasm: SnapWasmLoader) {
  let wasmPromise: Promise<MlDsa87Wasm> | undefined;
  const getWasm = (): Promise<MlDsa87Wasm> => {
    wasmPromise ??= loadWasm();
    return wasmPromise;
  };

  async function derivePublicKey(): Promise<Uint8Array> {
    const entropy = await getEntropy();
    const seed = deriveMlDsaSeed(entropy);
    wipe(entropy);
    try {
      const publicKey = (await getWasm()).publicKey(seed);
      if (publicKey.length !== ML_DSA_87_PUBLIC_KEY_LENGTH) {
        throw new Error('Unexpected ML-DSA-87 public key length');
      }
      await savePublicState(publicKey);
      return publicKey;
    } finally {
      wipe(seed);
    }
  }

  async function signQuantumTransaction(request: QuantumSignRequest): Promise<string> {
    assertMainnet(request.chainId);
    const signingHash = computePqcSigningHash(request);
    if (request.expectedHash !== undefined) {
      const expectedHash = hexToBytes(request.expectedHash, PQC_SIGNING_HASH_LENGTH);
      if (bytesToHex(expectedHash) !== bytesToHex(signingHash)) {
        throw new Error('Provided hash does not match the canonical BNES Quantum Envelope hash');
      }
    }
    const approved = await snap.request({
      method: 'snap_dialog',
      params: {
        type: 'confirmation',
        content: Box({
          children: [
            Heading({ children: '確認 BNES 量子交易簽章' }),
            Text({ children: `網路：BearNetworkChain Mainnet (${BNES_MAINNET_CHAIN_ID_HEX})` }),
            Text({ children: `收款地址：${request.to ?? '合約建立'}` }),
            Text({ children: `金額（wei）：${formatQuantity(request.value)}` }),
            Text({ children: `Nonce：${formatQuantity(request.nonce)}` }),
            Text({ children: `PQC 雜湊：${bytesToHex(signingHash)}` }),
          ],
        }),
      },
    });
    if (approved !== true) {
      throw new Error('User rejected the quantum transaction signature');
    }
    const entropy = await getEntropy();
    const seed = deriveMlDsaSeed(entropy);
    wipe(entropy);
    try {
      return bytesToHex((await getWasm()).sign(seed, signingHash));
    } finally {
      wipe(seed);
      wipe(signingHash);
    }
  }

  return {
    async onRpcRequest({ origin, request }: { origin: string; request: { method: string; params?: unknown } }): Promise<unknown> {
      assertTrustedOrigin(origin);
      switch (request.method) {
        case 'bnes_getPqcPublicKey': {
          const stored = await getStoredState();
          if (stored) {
            return { publicKey: stored.publicKey, derivationVersion: stored.derivationVersion };
          }
          const publicKey = await derivePublicKey();
          return { publicKey: bytesToHex(publicKey), derivationVersion: DERIVATION_VERSION };
        }
        case 'bnes_getPqcStatus': {
          const stored = await getStoredState();
          return { initialized: stored !== null, derivationVersion: DERIVATION_VERSION, publicKey: stored?.publicKey };
        }
        case 'bnes_signQuantumTransaction': {
          if (!request.params || typeof request.params !== 'object' || Array.isArray(request.params)) {
            throw new Error('A Quantum Envelope request object is required');
          }
          return { signature: await signQuantumTransaction(request.params as QuantumSignRequest) };
        }
        default:
          throw new Error(`Unsupported BNES PQC Snap method: ${request.method}`);
      }
    },
  };
}
