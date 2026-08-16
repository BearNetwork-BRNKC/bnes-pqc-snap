export const SNAP_ID = 'npm:@bearnetwork/bnes-pqc-snap';
export const DERIVATION_VERSION = 1;
export const BNES_MAINNET_CHAIN_ID = 641230n;
export const BNES_MAINNET_CHAIN_ID_HEX = '0x9c8ce';
export const HKDF_SALT_LABEL = 'BNES:WALLET-PQC:HKDF-SALT:v1';
export const HKDF_INFO_LABEL = 'BNES:WALLET-PQC:ML-DSA-87:v1';
export const WALLET_ROLE = 'BNES_WALLET_QTX_V1';
export const ML_DSA_87_PUBLIC_KEY_LENGTH = 2592;
export const ML_DSA_87_SIGNATURE_LENGTH = 4627;
export const PQC_SIGNING_HASH_LENGTH = 32;

export const TRUSTED_ORIGINS = new Set([
  'https://bearnetwork.net',
  'https://www.bearnetwork.net',
  'https://brnkc-mainnet.bearnetwork.net',
  'https://brnkc-mainnet1.bearnetwork.net',
  'https://rpc-ci.bearnetwork.net',
  'https://rpc-ci1.bearnetwork.net',
  'https://bnes-mainnet.bearnetwork.net',
  'https://bnes-mainnet1.bearnetwork.net',
]);

/** HTTPS first-party subdomains plus future BNS application origins. */
export const TRUSTED_HTTPS_ORIGIN_SUFFIX = '.bearnetwork.net';
export const TRUSTED_BNS_ORIGIN_SUFFIX = '.bnes';
