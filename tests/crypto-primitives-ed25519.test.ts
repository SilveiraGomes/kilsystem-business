import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import {
  verifyEd25519,
  type Ed25519VerificationInput,
} from '../packages/crypto-primitives/src/index';
import rfc8032 from './fixtures/ed25519/rfc8032.json';
import wycheproof from './fixtures/ed25519/wycheproof.json';

vi.mock('node:crypto', { spy: true });

interface HexVector {
  readonly publicKey: string;
  readonly message: string;
  readonly signature: string;
}

const fromHex = (value: string): Uint8Array => {
  if (!/^(?:[0-9a-f]{2})*$/u.test(value)) throw new Error('Fixture contains malformed hex.');
  return Buffer.from(value, 'hex');
};

const decodeVector = (vector: HexVector): Ed25519VerificationInput => ({
  publicKey: fromHex(vector.publicKey),
  message: fromHex(vector.message),
  signature: fromHex(vector.signature),
});

const fixture = rfc8032.find(({ id }) => id === '7.1 TEST 2');
const mixed = wycheproof.find(({ id }) => id === 160);
if (!fixture || !mixed) throw new Error('Missing Ed25519 boundary fixtures.');
const valid = decodeVector(fixture);
const groupOrder = 'edd3f55c1a631258d69cf7a2def9de14' + '00'.repeat(15) + '10';

const replaceSignaturePart = (offset: 0 | 32, value: string): Uint8Array => {
  const signature = new Uint8Array(valid.signature);
  signature.set(fromHex(value), offset);
  return signature;
};

const flipFirstByte = (bytes: Uint8Array): Uint8Array =>
  Uint8Array.from(bytes, (byte, index) => index === 0 ? byte ^ 1 : byte);

const rejectBeforeHash = (input: Ed25519VerificationInput): void => {
  const hash = vi.mocked(createHash);
  hash.mockClear();
  expect(verifyEd25519(input)).toBe(false);
  expect(hash).not.toHaveBeenCalled();
};

describe('strict detached Ed25519', () => {
  it.each(rfc8032)('RFC 8032 $id gives $expected under the pure profile', (vector) => {
    expect(verifyEd25519(decodeVector(vector))).toBe(vector.expected);
  });

  it.each(wycheproof)('Wycheproof $id $result ($flags)', (vector) => {
    // The project's prime-subgroup requirement excludes the optional cases (152–180).
    expect(verifyEd25519(decodeVector(vector))).toBe(vector.result === 'valid');
  });

  it.each([
    ['publicKey', flipFirstByte(valid.publicKey)],
    ['message', flipFirstByte(valid.message)],
    ['signature', flipFirstByte(valid.signature)],
  ] as const)('rejects an altered %s', (field, bytes) => {
    expect(verifyEd25519({ ...valid, [field]: bytes })).toBe(false);
  });

  const pointCases = [
    ['identity', '01' + '00'.repeat(31)],
    ['small order (4)', '00'.repeat(32)],
    ['small order (2), y = p − 1', 'ec' + 'ff'.repeat(30) + '7f'],
    ['mixed order (Wycheproof 160 key)', mixed.publicKey],
    ['x = 0 with odd sign', '01' + '00'.repeat(30) + '80'],
    ['y = p', 'ed' + 'ff'.repeat(30) + '7f'],
    ['y = p + 1', 'ee' + 'ff'.repeat(30) + '7f'],
    ['y = 2, off curve', '02' + '00'.repeat(31)],
    ['largest encoded y', 'ff'.repeat(32)],
  ] as const;

  it.each(pointCases)('rejects A %s before hashing', (_label, encoding) => {
    rejectBeforeHash({ ...valid, publicKey: fromHex(encoding) });
  });

  it.each(pointCases)('rejects R %s before hashing', (_label, encoding) => {
    rejectBeforeHash({ ...valid, signature: replaceSignaturePart(0, encoding) });
  });

  it.each([
    ['L', groupOrder],
    ['L + 1', 'ee' + groupOrder.slice(2)],
    ['2^256 − 1', 'ff'.repeat(32)],
  ])('rejects S = %s before hashing', (_label, encoding) => {
    rejectBeforeHash({ ...valid, signature: replaceSignaturePart(32, encoding) });
  });

  it.each([
    ['0', '00'.repeat(32)],
    ['L − 1', 'ec' + groupOrder.slice(2)],
  ])('lets S = %s reach the equation', (_label, encoding) => {
    const hash = vi.mocked(createHash);
    hash.mockClear();
    expect(verifyEd25519({ ...valid, signature: replaceSignaturePart(32, encoding) })).toBe(false);
    expect(hash).toHaveBeenCalledExactlyOnceWith('sha512');
  });

  it.each([
    ['publicKey', 0],
    ['publicKey', 31],
    ['publicKey', 33],
    ['signature', 0],
    ['signature', 63],
    ['signature', 65],
    ['signature', 128],
  ] as const)('rejects %s with %i bytes', (field, length) => {
    rejectBeforeHash({ ...valid, [field]: new Uint8Array(length) });
  });

  it('rejects bad runtime types and a detached view', () => {
    const detached = new ArrayBuffer(1);
    const view = new Uint8Array(detached);
    structuredClone(detached, { transfer: [detached] });
    for (const invalid of [
      undefined,
      null,
      {},
      { ...valid, publicKey: new Uint8ClampedArray(32) },
      { ...valid, signature: '00'.repeat(64) },
      { ...valid, message: [] },
      { ...valid, message: new DataView(new ArrayBuffer(0)) },
      { ...valid, message: view },
    ]) {
      expect(Reflect.apply(verifyEd25519, undefined, [invalid])).toBe(false);
    }
  });

  it('rejects an accessor without invoking it', () => {
    const getMessage = vi.fn(() => valid.message);
    const input = Object.defineProperty({ ...valid }, 'message', { get: getMessage });
    rejectBeforeHash(input);
    expect(getMessage).not.toHaveBeenCalled();
  });

  it('uses the exact views passed by the caller without changing their bytes', () => {
    const input = {
      publicKey: Buffer.concat([Buffer.of(1), valid.publicKey, Buffer.of(2)]).subarray(1, -1),
      message: Buffer.concat([Buffer.of(1), valid.message, Buffer.of(2)]).subarray(1, -1),
      signature: Buffer.concat([Buffer.of(1), valid.signature, Buffer.of(2)]).subarray(1, -1),
    };
    const hash = vi.mocked(createHash);
    hash.mockClear();
    expect(verifyEd25519(input)).toBe(true);
    expect(hash).toHaveBeenCalledExactlyOnceWith('sha512');
    expect(input).toEqual(valid);
  });
});

// E1.07-CRYPTO-P1-T (PD-106): RV-03 and RV-06 of the independent P1-M review.
describe('P1-T lengths after the defensive copy', () => {
  const withOwnLength = (bytes: Uint8Array, length: number): Uint8Array =>
    Object.defineProperty(bytes, 'length', { value: length });
  const withOwnSizes = (bytes: Uint8Array, length: number): Uint8Array =>
    Object.defineProperty(withOwnLength(bytes, length), 'byteLength', { value: length });
  const appendZero = (bytes: Uint8Array): Uint8Array => Uint8Array.from([...bytes, 0]);
  const dropLast = (bytes: Uint8Array): Uint8Array => Uint8Array.from(bytes.subarray(0, -1));

  class LengthLie extends Uint8Array {}
  Object.defineProperty(LengthLie.prototype, 'length', { get: () => 64 });
  const realBytes = (view: Uint8Array): Uint8Array => new Uint8Array(view.buffer.slice(0));

  it('[P1T-E01] uses a control signature whose last byte is zero', () => {
    // A verifier that ignores the copied length reads the same S from 63, 64 or 65 bytes.
    expect(valid.signature.length).toBe(64);
    expect(valid.signature[63]).toBe(0);
    expect(verifyEd25519(valid)).toBe(true);
    expect(verifyEd25519({ ...valid, signature: appendZero(valid.signature).subarray(0, 64) }))
      .toBe(true);
  });

  it.each([
    ['65 bytes with own length 64', () => withOwnLength(appendZero(valid.signature), 64)],
    ['63 bytes with own length 64', () => withOwnLength(dropLast(valid.signature), 64)],
    ['65 bytes with own length and byteLength 64', () => withOwnSizes(appendZero(valid.signature), 64)],
    ['63 bytes with own length and byteLength 64', () => withOwnSizes(dropLast(valid.signature), 64)],
    ['65 bytes in a subclass reporting length 64', () => LengthLie.from(appendZero(valid.signature))],
    ['63 bytes in a subclass reporting length 64', () => LengthLie.from(dropLast(valid.signature))],
  ])('[P1T-E02] rejects a signature of %s by its verdict', (_label, build) => {
    const signature = build();
    const before = realBytes(signature);
    expect(before.length).not.toBe(64);
    expect(signature.length).toBe(64);
    expect(verifyEd25519({ ...valid, signature })).toBe(false);
    expect(realBytes(signature)).toEqual(before);
  });

  it.each([
    ['33 bytes with own length 32', () => withOwnLength(appendZero(valid.publicKey), 32)],
    ['31 bytes with own length 32', () => withOwnLength(dropLast(valid.publicKey), 32)],
    ['33 bytes with own length and byteLength 32', () => withOwnSizes(appendZero(valid.publicKey), 32)],
  ])('[P1T-E03] rejects a public key of %s by its verdict', (_label, build) => {
    const publicKey = build();
    expect(publicKey.length).toBe(32);
    expect(verifyEd25519({ ...valid, publicKey })).toBe(false);
  });

  it('[P1T-E04] hashes the real message bytes whatever its own length says', () => {
    expect(valid.message.length).toBe(1);
    expect(verifyEd25519({ ...valid, message: withOwnLength(Uint8Array.from(valid.message), 0) }))
      .toBe(true);
    expect(verifyEd25519({ ...valid, message: withOwnLength(appendZero(valid.message), 1) }))
      .toBe(false);
    expect(verifyEd25519({ ...valid, message: withOwnLength(new Uint8Array(0), 1) })).toBe(false);
  });
});

describe('P1-T runtime byte types and a missing message', () => {
  const emptyMessageVector = rfc8032.find(({ id }) => id === '7.1 TEST 1');
  if (!emptyMessageVector || emptyMessageVector.message !== '') {
    throw new Error('Missing the RFC 8032 empty-message fixture.');
  }
  const empty = decodeVector(emptyMessageVector);

  it('[P1T-E05] accepts the empty-message control as Uint8Array and Buffer', () => {
    expect(verifyEd25519(empty)).toBe(true);
    expect(
      verifyEd25519({
        publicKey: Uint8Array.from(empty.publicKey),
        message: new Uint8Array(0),
        signature: Uint8Array.from(empty.signature),
      }),
    ).toBe(true);
  });

  it.each([
    ['publicKey', () => Uint8ClampedArray.from(empty.publicKey)],
    ['publicKey', () => Int8Array.from(empty.publicKey, (byte) => (byte << 24) >> 24)],
    ['signature', () => Uint8ClampedArray.from(empty.signature)],
    ['signature', () => new DataView(Uint8Array.from(empty.signature).buffer)],
    ['message', () => new DataView(new ArrayBuffer(0))],
    ['message', () => new Uint8ClampedArray(0)],
    ['message', () => new Int8Array(0)],
    ['message', () => new Uint16Array(0)],
  ] as const)('[P1T-E06] rejects %s carried by another ArrayBufferView', (field, build) => {
    const view = build();
    expect(ArrayBuffer.isView(view)).toBe(true);
    expect(view instanceof Uint8Array).toBe(false);
    expect(Reflect.apply(verifyEd25519, undefined, [{ ...empty, [field]: view }])).toBe(false);
  });

  it.each([
    ['absent', { publicKey: empty.publicKey, signature: empty.signature }],
    ['undefined', { ...empty, message: undefined }],
    ['null', { ...empty, message: null }],
    ['zero', { ...empty, message: 0 }],
    ['an empty string', { ...empty, message: '' }],
    ['inherited', Object.assign(Object.create({ message: empty.message }) as object, {
      publicKey: empty.publicKey,
      signature: empty.signature,
    })],
  ])('[P1T-E07] rejects a valid empty-message signature when the message is %s', (_label, input) => {
    expect(Reflect.apply(verifyEd25519, undefined, [input])).toBe(false);
  });
});
