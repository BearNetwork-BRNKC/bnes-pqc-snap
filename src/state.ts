import { bytesToHex } from './bytes.js';
import { DERIVATION_VERSION } from './constants.js';

export type PqcSnapState = {
  derivationVersion: number;
  publicKey: string;
  initializedAt: string;
};

export async function getStoredState(): Promise<PqcSnapState | null> {
  const state = await snap.request({ method: 'snap_manageState', params: { operation: 'get' } });
  if (state === null || typeof state !== 'object') {
    return null;
  }
  const candidate = state as Partial<PqcSnapState>;
  if (
    candidate.derivationVersion !== DERIVATION_VERSION ||
    typeof candidate.publicKey !== 'string' ||
    typeof candidate.initializedAt !== 'string'
  ) {
    return null;
  }
  return candidate as PqcSnapState;
}

export async function savePublicState(publicKey: Uint8Array): Promise<PqcSnapState> {
  const state: PqcSnapState = {
    derivationVersion: DERIVATION_VERSION,
    publicKey: bytesToHex(publicKey),
    initializedAt: new Date().toISOString(),
  };
  await snap.request({ method: 'snap_manageState', params: { operation: 'update', newState: state } });
  return state;
}
