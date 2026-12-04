import { describe, expect, it } from 'vitest';

import {
  decodeBase64Url,
  encodeBase64Url,
  parseKilInstant,
} from '../packages/crypto-primitives/src/index';
import {
  CryptoPrimitiveError,
  type CryptoPrimitiveErrorCode,
} from '../packages/crypto-primitives/src/errors';

const capturePrimitiveError = (run: () => unknown): CryptoPrimitiveError => {
  try {
    run();
  } catch (error: unknown) {
    if (error instanceof CryptoPrimitiveError) return error;
    throw error;
  }
  throw new Error('Expected CryptoPrimitiveError.');
};

const expectPrimitiveError = (run: () => unknown, code: CryptoPrimitiveErrorCode): void => {
  const error = capturePrimitiveError(run);
  expect(error.name).toBe('CryptoPrimitiveError');
  expect(error.code).toBe(code);
};

describe('strict Base64url', () => {
  it.each([
    [new Uint8Array(), ''],
    [new Uint8Array([0x66]), 'Zg'],
    [new Uint8Array([0x66, 0x6f]), 'Zm8'],
    [new Uint8Array([0x66, 0x6f, 0x6f]), 'Zm9v'],
    [new Uint8Array([0xfb, 0xff, 0xff]), '-___'],
  ])('[CP-B01] encodes known bytes without padding', (input, expected) => {
    expect(encodeBase64Url(input)).toBe(expected);
    expect(decodeBase64Url(expected)).toEqual(input);
  });

  it('[CP-B02] round-trips deterministic boundary byte sequences', () => {
    const allBytes = Uint8Array.from({ length: 256 }, (_, index) => index);
    const lengths = [0, 1, 2, 3, 31, 32, 33, 255, 256];

    for (const length of lengths) {
      const input = allBytes.slice(0, length);
      const encoded = encodeBase64Url(input);
      expect(encoded).toMatch(/^[A-Za-z0-9_-]*$/);
      expect(encoded).not.toContain('=');
      expect(decodeBase64Url(encoded, input.length)).toEqual(input);
    }

    expect(encodeBase64Url(new Uint8Array(32))).toHaveLength(43);
  });

  it('[CP-B09] round-trips 128 byte sequences with a fixed seed', () => {
    let state = 0x107c0de;
    for (let length = 0; length < 128; length += 1) {
      const bytes = Uint8Array.from({ length }, () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state >>> 24;
      });
      const encoded = encodeBase64Url(bytes);
      expect(encoded).toBe(Buffer.from(bytes).toString('base64url'));
      expect(decodeBase64Url(encoded, bytes.length)).toEqual(bytes);
    }
  });

  it.each(['Zg=', 'Zg==', 'Zm+v', 'Zm/v', ' Zg', 'Zg ', 'Zg\n', 'Zg\r\n', 'Zg🙂']) (
    '[CP-B03] rejects characters outside the unpadded URL alphabet: %s',
    (input) => {
      expectPrimitiveError(() => decodeBase64Url(input), 'BASE64URL_INVALID');
    },
  );

  it.each(['A', 'AAAAA'])('[CP-B04] rejects impossible encoded lengths: %s', (input) => {
    expectPrimitiveError(() => decodeBase64Url(input), 'BASE64URL_INVALID');
  });

  it.each(['Zh', 'AB', 'AAB'])('[CP-B05] rejects non-zero residual bits: %s', (input) => {
    expectPrimitiveError(() => decodeBase64Url(input), 'BASE64URL_NON_CANONICAL');
  });

  it('[CP-B06] validates expected lengths and never returns a partial result', () => {
    expect(decodeBase64Url('', 0)).toEqual(new Uint8Array());
    expect(decodeBase64Url('Zg', 1)).toEqual(new Uint8Array([0x66]));

    for (const expected of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53]) {
      expectPrimitiveError(
        () => decodeBase64Url('Zg', expected),
        'BASE64URL_LENGTH_MISMATCH',
      );
    }
    expectPrimitiveError(() => decodeBase64Url('Zg', 2), 'BASE64URL_LENGTH_MISMATCH');
  });

  it('[CP-B07] returns fresh byte arrays', () => {
    const first = decodeBase64Url('AAECAw');
    const second = decodeBase64Url('AAECAw');

    expect(first).not.toBe(second);
    first[0] = 0xff;
    expect(second).toEqual(new Uint8Array([0, 1, 2, 3]));
  });

  it('[CP-B08] rejects runtime type violations with a sanitized typed error', () => {
    expectPrimitiveError(
      () => Reflect.apply(encodeBase64Url, undefined, ['sensitive-bytes']),
      'BASE64URL_INVALID',
    );
    expectPrimitiveError(
      () => Reflect.apply(decodeBase64Url, undefined, [42]),
      'BASE64URL_INVALID',
    );
  });
});

describe('canonical KIL instants', () => {
  it.each([
    '0000-01-01T00:00:00Z',
    '0000-02-29T00:00:00Z',
    '2000-02-29T23:59:59Z',
    '2024-12-31T12:34:56Z',
    '9999-12-31T23:59:59Z',
  ])('[CP-I01] accepts an exact valid Gregorian instant: %s', (input) => {
    expect(parseKilInstant(input)).toBe(input);
  });

  it.each([
    '1900-02-29T00:00:00Z',
    '2023-02-29T00:00:00Z',
    '2024-00-01T00:00:00Z',
    '2024-13-01T00:00:00Z',
    '2024-04-31T00:00:00Z',
    '2024-01-00T00:00:00Z',
    '2024-01-32T00:00:00Z',
  ])('[CP-I02] rejects impossible calendar dates: %s', (input) => {
    expectPrimitiveError(() => parseKilInstant(input), 'INSTANT_INVALID');
  });

  it.each([
    '2024-01-01T24:00:00Z',
    '2024-01-01T23:60:00Z',
    '2024-01-01T23:59:60Z',
    '2024-01-01T23:59:59.0Z',
    '2024-01-01T23:59:59+00:00',
    '2024-01-01T23:59:59-01:00',
    '2024-01-01t23:59:59z',
    '2024-01-01 23:59:59Z',
    ' 2024-01-01T23:59:59Z',
    '2024-01-01T23:59:59Z ',
    '024-01-01T23:59:59Z',
    '10000-01-01T23:59:59Z',
    '２０２４-01-01T23:59:59Z',
  ])('[CP-I03] rejects non-canonical time forms: %s', (input) => {
    expectPrimitiveError(() => parseKilInstant(input), 'INSTANT_INVALID');
  });

  it('[CP-I04] rejects runtime type violations', () => {
    expectPrimitiveError(
      () => Reflect.apply(parseKilInstant, undefined, [new Date(0)]),
      'INSTANT_INVALID',
    );
  });
});

describe('sanitized primitive errors', () => {
  it('[CP-E01] exposes stable codes without rejected values or bytes in messages', () => {
    const rejected = 'customer-secret+/=';
    const error = capturePrimitiveError(() => decodeBase64Url(rejected));

    expect(error.code).toBe('BASE64URL_INVALID');
    expect(error.message).toBe('Invalid Base64url input.');
    expect(error.message).not.toContain(rejected);
    expect(String(error)).not.toContain(rejected);
  });

  it('[CP-E02] defines every approved error family with a fixed sanitized message', () => {
    const codes: readonly CryptoPrimitiveErrorCode[] = [
      'JSON_INVALID_UTF8',
      'JSON_INVALID_SYNTAX',
      'JSON_DUPLICATE_PROPERTY',
      'JSON_NOT_IJSON',
      'JSON_LIMIT_EXCEEDED',
      'JCS_INVALID_VALUE',
      'BASE64URL_INVALID',
      'BASE64URL_NON_CANONICAL',
      'BASE64URL_LENGTH_MISMATCH',
      'INSTANT_INVALID',
      'DOMAIN_INVALID',
      'DIGEST_INVALID',
    ];

    for (const code of codes) {
      const error = new CryptoPrimitiveError(code);
      expect(error.code).toBe(code);
      expect(error.message).not.toContain(code);
      expect(error.message).not.toContain('{');
      expect(error.message).not.toContain('[');
    }
  });
});
