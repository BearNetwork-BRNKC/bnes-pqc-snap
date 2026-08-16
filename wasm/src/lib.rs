//! Minimal, auditable C ABI for ML-DSA-87 in the Snap sandbox.

use core::slice;
use fips204::ml_dsa_87::{KG, PublicKey};
use fips204::traits::{KeyGen, SerDes, Signer, Verifier};
use sha3::{Digest, Sha3_256};
use zeroize::Zeroize;

pub const SEED_LEN: usize = 32;
pub const PUBLIC_KEY_LEN: usize = 2592;
pub const SIGNATURE_LEN: usize = 4627;

/// Returns a pointer to linear memory used by the JavaScript host.
#[no_mangle]
pub extern "C" fn bnes_alloc(length: usize) -> *mut u8 {
    let mut bytes = Vec::<u8>::with_capacity(length);
    let ptr = bytes.as_mut_ptr();
    core::mem::forget(bytes);
    ptr
}

/// Zeroes and releases a buffer allocated by `bnes_alloc`.
#[no_mangle]
pub unsafe extern "C" fn bnes_free(ptr: *mut u8, length: usize) {
    if !ptr.is_null() {
        // SAFETY: caller must pass a pointer returned by bnes_alloc with its length.
        let mut bytes = unsafe { Vec::from_raw_parts(ptr, 0, length) };
        bytes.resize(length, 0);
        bytes.zeroize();
    }
}

/// Deterministically derives the serialized ML-DSA-87 public key from a 32-byte seed.
#[no_mangle]
pub unsafe extern "C" fn bnes_public_key(seed_ptr: *const u8, out_ptr: *mut u8) -> i32 {
    if seed_ptr.is_null() || out_ptr.is_null() { return -1; }
    // SAFETY: ABI caller guarantees fixed input/output lengths.
    let seed = unsafe { slice::from_raw_parts(seed_ptr, SEED_LEN) };
    let mut fixed_seed = [0u8; SEED_LEN];
    fixed_seed.copy_from_slice(seed);
    let (public_key, mut private_key) = KG::keygen_from_seed(&fixed_seed);
    let encoded = public_key.into_bytes();
    // SAFETY: ABI caller allocated PUBLIC_KEY_LEN bytes.
    unsafe { slice::from_raw_parts_mut(out_ptr, PUBLIC_KEY_LEN) }.copy_from_slice(&encoded);
    fixed_seed.zeroize();
    private_key.zeroize();
    0
}

/// Signs an already-canonical BNES `PQCSigningHash` without serializing private key material.
#[no_mangle]
pub unsafe extern "C" fn bnes_sign(
    seed_ptr: *const u8,
    message_ptr: *const u8,
    message_len: usize,
    out_ptr: *mut u8,
) -> i32 {
    if seed_ptr.is_null() || message_ptr.is_null() || out_ptr.is_null() || message_len != 32 { return -1; }
    // SAFETY: ABI caller guarantees the advertised input lengths.
    let seed = unsafe { slice::from_raw_parts(seed_ptr, SEED_LEN) };
    let message = unsafe { slice::from_raw_parts(message_ptr, message_len) };
    let mut fixed_seed = [0u8; SEED_LEN];
    fixed_seed.copy_from_slice(seed);
    let (_, mut private_key) = KG::keygen_from_seed(&fixed_seed);

    // Deterministic per-message signing randomness. The seed is never returned.
    let mut nonce_hasher = Sha3_256::new();
    nonce_hasher.update(b"BNES_WALLET_QTX_SIGN_V1:");
    nonce_hasher.update(&fixed_seed);
    nonce_hasher.update(message);
    let mut nonce_seed = [0u8; SEED_LEN];
    nonce_seed.copy_from_slice(&nonce_hasher.finalize());

    let signature = private_key.try_sign_with_seed(&nonce_seed, message, &[]);
    nonce_seed.zeroize();
    fixed_seed.zeroize();
    private_key.zeroize();
    let signature = match signature {
        Ok(value) => value,
        Err(_) => return -2,
    };
    // SAFETY: ABI caller allocated SIGNATURE_LEN bytes.
    unsafe { slice::from_raw_parts_mut(out_ptr, SIGNATURE_LEN) }.copy_from_slice(&signature);
    0
}

/// Verifies a raw ML-DSA-87 signature against an already-canonical PQC signing hash.
#[no_mangle]
pub unsafe extern "C" fn bnes_verify(
    public_key_ptr: *const u8,
    message_ptr: *const u8,
    message_len: usize,
    signature_ptr: *const u8,
) -> i32 {
    if public_key_ptr.is_null() || message_ptr.is_null() || signature_ptr.is_null() || message_len != 32 {
        return -1;
    }
    // SAFETY: ABI caller guarantees the advertised input lengths.
    let public_key_bytes = unsafe { slice::from_raw_parts(public_key_ptr, PUBLIC_KEY_LEN) };
    let message = unsafe { slice::from_raw_parts(message_ptr, message_len) };
    let signature_bytes = unsafe { slice::from_raw_parts(signature_ptr, SIGNATURE_LEN) };
    let mut public_key_array = [0u8; PUBLIC_KEY_LEN];
    public_key_array.copy_from_slice(public_key_bytes);
    let public_key = match PublicKey::try_from_bytes(public_key_array) {
        Ok(value) => value,
        Err(_) => return 0,
    };
    let mut signature = [0u8; SIGNATURE_LEN];
    signature.copy_from_slice(signature_bytes);
    if public_key.verify(message, &signature, &[]) { 1 } else { 0 }
}
