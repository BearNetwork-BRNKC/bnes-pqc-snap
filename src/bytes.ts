export function bytesToHex(value: Uint8Array): string {
  return `0x${Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function hexToBytes(value: string, expectedLength?: number): Uint8Array {
  if (!/^0x(?:[0-9a-fA-F]{2})*$/u.test(value)) {
    throw new Error('Expected an even-length 0x-prefixed hexadecimal value');
  }
  const result = new Uint8Array((value.length - 2) / 2);
  for (let index = 0; index < result.length; index += 1) {
    result[index] = Number.parseInt(value.slice(2 + index * 2, 4 + index * 2), 16);
  }
  if (expectedLength !== undefined && result.length !== expectedLength) {
    throw new Error(`Expected ${expectedLength} bytes, received ${result.length}`);
  }
  return result;
}

export function concatBytes(...values: readonly Uint8Array[]): Uint8Array {
  const length = values.reduce((total, value) => total + value.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const value of values) {
    result.set(value, offset);
    offset += value.length;
  }
  return result;
}

export function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

export function bigintToMinimalBytes(value: bigint): Uint8Array {
  if (value < 0n) {
    throw new Error('Unsigned integer cannot be negative');
  }
  if (value === 0n) {
    return new Uint8Array();
  }
  const hex = value.toString(16).padStart(value.toString(16).length + (value.toString(16).length % 2), '0');
  return hexToBytes(`0x${hex}`);
}

export function wipe(value: Uint8Array): void {
  value.fill(0);
}
