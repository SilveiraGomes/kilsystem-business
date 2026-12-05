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
