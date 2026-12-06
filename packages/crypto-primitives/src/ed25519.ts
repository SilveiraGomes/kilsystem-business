import { createHash } from 'node:crypto';

import { ed25519 } from '@noble/curves/ed25519.js';

export interface Ed25519VerificationInput {
  readonly publicKey: Uint8Array;
  readonly message: Uint8Array;
  readonly signature: Uint8Array;
}

const POINT_BYTES = 32;
const SIGNATURE_BYTES = 64;
const GROUP_ORDER = (1n << 252n) + 27742317777372353535851937790883648493n;
const Point = ed25519.Point;

const readBytes = (input: object, key: keyof Ed25519VerificationInput): Uint8Array | null => {
  const value: unknown = Object.getOwnPropertyDescriptor(input, key)?.value;
  return ArrayBuffer.isView(value) && value instanceof Uint8Array ? value : null;
};

const fromLittleEndian = (bytes: Uint8Array): bigint =>
  bytes.reduceRight((value, byte) => (value << 8n) | BigInt(byte), 0n);

const decodeCanonicalPoint = (bytes: Uint8Array): ReturnType<typeof Point.fromBytes> | null => {
  const point = Point.fromBytes(bytes, false);
  return point.toBytes().every((byte, index) => byte === bytes[index]) ? point : null;
};

/** Verifies a detached PureEdDSA signature over the supplied message bytes. */
export const verifyEd25519 = (input: Ed25519VerificationInput): boolean => {
  try {
    if (input === null || typeof input !== 'object') return false;
    const publicKey = readBytes(input, 'publicKey');
    const signature = readBytes(input, 'signature');
    const message = readBytes(input, 'message');
    if (publicKey?.length !== POINT_BYTES || signature?.length !== SIGNATURE_BYTES || !message) {
      return false;
    }

    const aBytes = new Uint8Array(publicKey);
    const signatureBytes = new Uint8Array(signature);
    if (aBytes.length !== POINT_BYTES || signatureBytes.length !== SIGNATURE_BYTES) return false;
    const rBytes = signatureBytes.subarray(0, POINT_BYTES);
    const s = fromLittleEndian(signatureBytes.subarray(POINT_BYTES));
    if (s >= GROUP_ORDER) return false;

    const a = decodeCanonicalPoint(aBytes);
    if (a === null || a.is0() || !a.isTorsionFree()) return false;

    const r = decodeCanonicalPoint(rBytes);
    if (r === null || r.is0() || !r.isTorsionFree()) return false;

    // PureEdDSA hashes the exact encodings and the original message, with no dom2 prefix.
    const challenge = createHash('sha512')
      .update(rBytes)
      .update(aBytes)
      .update(new Uint8Array(message))
      .digest();
    const k = fromLittleEndian(challenge) % GROUP_ORDER;

    // Both scalars are public. multiplyUnsafe also admits zero without reducing S.
    return Point.BASE.multiplyUnsafe(s).equals(r.add(a.multiplyUnsafe(k)));
  } catch {
    return false;
  }
};
