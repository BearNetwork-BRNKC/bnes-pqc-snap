import {
  ML_DSA_87_PUBLIC_KEY_LENGTH,
  ML_DSA_87_SIGNATURE_LENGTH,
  PQC_SIGNING_HASH_LENGTH,
} from './constants.js';
import { wipe } from './bytes.js';

type WasmExports = {
  memory: WebAssembly.Memory;
  bnes_alloc(length: number): number;
  bnes_free(pointer: number, length: number): void;
  bnes_public_key(seedPointer: number, outputPointer: number): number;
  bnes_sign(seedPointer: number, messagePointer: number, messageLength: number, outputPointer: number): number;
  bnes_verify(publicKeyPointer: number, messagePointer: number, messageLength: number, signaturePointer: number): number;
};

export class MlDsa87Wasm {
  #exports: WasmExports;

  private constructor(exports: WasmExports) {
    this.#exports = exports;
  }

  static async load(wasmBytes: BufferSource): Promise<MlDsa87Wasm> {
    const instance = await WebAssembly.instantiate(wasmBytes, {});
    return new MlDsa87Wasm(instance.instance.exports as unknown as WasmExports);
  }

  publicKey(seed: Uint8Array): Uint8Array {
    return this.#withSeed(seed, (seedPointer) => {
      const outputPointer = this.#exports.bnes_alloc(ML_DSA_87_PUBLIC_KEY_LENGTH);
      try {
        this.#assertSuccess(this.#exports.bnes_public_key(seedPointer, outputPointer));
        return this.#copy(outputPointer, ML_DSA_87_PUBLIC_KEY_LENGTH);
      } finally {
        this.#exports.bnes_free(outputPointer, ML_DSA_87_PUBLIC_KEY_LENGTH);
      }
    });
  }

  sign(seed: Uint8Array, hash: Uint8Array): Uint8Array {
    if (hash.length !== PQC_SIGNING_HASH_LENGTH) {
      throw new Error('PQC signing hash must be 32 bytes');
    }
    return this.#withSeed(seed, (seedPointer) => {
      const messagePointer = this.#write(hash);
      const outputPointer = this.#exports.bnes_alloc(ML_DSA_87_SIGNATURE_LENGTH);
      try {
        this.#assertSuccess(this.#exports.bnes_sign(seedPointer, messagePointer, hash.length, outputPointer));
        return this.#copy(outputPointer, ML_DSA_87_SIGNATURE_LENGTH);
      } finally {
        this.#exports.bnes_free(messagePointer, hash.length);
        this.#exports.bnes_free(outputPointer, ML_DSA_87_SIGNATURE_LENGTH);
      }
    });
  }

  verify(publicKey: Uint8Array, hash: Uint8Array, signature: Uint8Array): boolean {
    if (publicKey.length !== ML_DSA_87_PUBLIC_KEY_LENGTH || hash.length !== PQC_SIGNING_HASH_LENGTH || signature.length !== ML_DSA_87_SIGNATURE_LENGTH) {
      return false;
    }
    const publicKeyPointer = this.#write(publicKey);
    const messagePointer = this.#write(hash);
    const signaturePointer = this.#write(signature);
    try {
      return this.#exports.bnes_verify(publicKeyPointer, messagePointer, hash.length, signaturePointer) === 1;
    } finally {
      this.#exports.bnes_free(publicKeyPointer, publicKey.length);
      this.#exports.bnes_free(messagePointer, hash.length);
      this.#exports.bnes_free(signaturePointer, signature.length);
    }
  }

  #withSeed<T>(seed: Uint8Array, operation: (pointer: number) => T): T {
    if (seed.length !== 32) {
      throw new Error('ML-DSA seed must be 32 bytes');
    }
    const pointer = this.#write(seed);
    try {
      return operation(pointer);
    } finally {
      this.#exports.bnes_free(pointer, seed.length);
      wipe(seed);
    }
  }

  #write(bytes: Uint8Array): number {
    const pointer = this.#exports.bnes_alloc(bytes.length);
    new Uint8Array(this.#exports.memory.buffer, pointer, bytes.length).set(bytes);
    return pointer;
  }

  #copy(pointer: number, length: number): Uint8Array {
    return new Uint8Array(new Uint8Array(this.#exports.memory.buffer, pointer, length));
  }

  #assertSuccess(status: number): void {
    if (status !== 0) {
      throw new Error(`ML-DSA-87 WASM operation failed with status ${status}`);
    }
  }
}
