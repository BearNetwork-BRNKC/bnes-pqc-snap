import { beforeEach, describe, expect, it } from 'vitest';
import { createPqcSnap } from '../src/snap.js';
import type { MlDsa87Wasm } from '../src/wasm.js';

const entropyHex = `0x${'42'.repeat(32)}`;
const request = {
  chainId: '0x9c8ce',
  nonce: '0x0',
  gasPrice: '0x1',
  gas: '0x5208',
  to: '0x1111111111111111111111111111111111111111',
  value: '0x0',
  data: '0x',
  accessList: [],
};

describe('BNES PQC Snap RPC boundary', () => {
  let state: unknown = null;
  let dialogs = 0;
  const fakeWasm = {
    publicKey: () => new Uint8Array(2592).fill(7),
    sign: () => new Uint8Array(4627).fill(9),
  } as unknown as MlDsa87Wasm;

  beforeEach(() => {
    state = null;
    dialogs = 0;
    (globalThis as typeof globalThis & { snap: { request: (value: { method: string; params?: unknown }) => Promise<unknown> } }).snap = {
      async request({ method, params }) {
        if (method === 'snap_getEntropy') {
          return entropyHex;
        }
        if (method === 'snap_manageState') {
          const stateParams = params as { operation: string; newState?: unknown };
          if (stateParams.operation === 'get') {
            return state;
          }
          state = stateParams.newState;
          return null;
        }
        if (method === 'snap_dialog') {
          dialogs += 1;
          return true;
        }
        throw new Error(`unexpected Snap method ${method}`);
      },
    };
  });

  it('does not serve an untrusted origin', async () => {
    const handler = createPqcSnap(async () => fakeWasm);
    await expect(handler.onRpcRequest({ origin: 'https://attacker.example', request: { method: 'bnes_getPqcStatus' } }))
      .rejects.toThrow('not authorized');
  });

  it('allows only the declared BearNetwork HTTPS and BNS origin suffixes', async () => {
    const handler = createPqcSnap(async () => fakeWasm);
    await expect(handler.onRpcRequest({ origin: 'https://bridge.bearnetwork.net', request: { method: 'bnes_getPqcStatus' } }))
      .resolves.toEqual({ initialized: false, derivationVersion: 1, publicKey: undefined });
    await expect(handler.onRpcRequest({ origin: 'bnes://alice.bnes', request: { method: 'bnes_getPqcStatus' } }))
      .resolves.toEqual({ initialized: false, derivationVersion: 1, publicKey: undefined });
    await expect(handler.onRpcRequest({ origin: 'https://evilbearnetwork.net', request: { method: 'bnes_getPqcStatus' } }))
      .rejects.toThrow('not authorized');
    await expect(handler.onRpcRequest({ origin: 'https://alice.bnes', request: { method: 'bnes_getPqcStatus' } }))
      .rejects.toThrow('not authorized');
  });

  it('persists only public state and restores it without a second key derivation', async () => {
    const handler = createPqcSnap(async () => fakeWasm);
    const first = await handler.onRpcRequest({ origin: 'https://wallet.bearnetwork.net', request: { method: 'bnes_getPqcPublicKey' } });
    const second = await handler.onRpcRequest({ origin: 'https://wallet.bearnetwork.net', request: { method: 'bnes_getPqcPublicKey' } });
    expect(second).toEqual(first);
    expect(JSON.stringify(state)).not.toMatch(/seed|private|entropy/i);
    expect(JSON.stringify(state)).toContain('publicKey');
  });

  it('refuses non-mainnet signatures before showing a confirmation', async () => {
    const handler = createPqcSnap(async () => fakeWasm);
    await expect(handler.onRpcRequest({
      origin: 'https://wallet.bearnetwork.net',
      request: { method: 'bnes_signQuantumTransaction', params: { ...request, chainId: '0x1' } },
    })).rejects.toThrow('mainnet');
    expect(dialogs).toBe(0);
  });

  it('returns the raw 4627-byte signature only after a confirmation', async () => {
    const handler = createPqcSnap(async () => fakeWasm);
    const result = await handler.onRpcRequest({
      origin: 'https://wallet.bearnetwork.net',
      request: { method: 'bnes_signQuantumTransaction', params: request },
    });
    expect(result).toEqual({ signature: `0x${'09'.repeat(4627)}` });
    expect(dialogs).toBe(1);
  });
});
