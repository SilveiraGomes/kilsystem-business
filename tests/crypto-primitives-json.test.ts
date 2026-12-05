import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import {
  assertIJsonValue,
  canonicalizeJcs,
  parseStrictJson,
  type JsonValue,
} from '../packages/crypto-primitives/src/index';
import {
  CryptoPrimitiveError,
  type CryptoPrimitiveErrorCode,
} from '../packages/crypto-primitives/src/errors';

const utf8 = (value: string): Uint8Array => new TextEncoder().encode(value);
const text = (value: Uint8Array): string => new TextDecoder().decode(value);
const limits = Object.freeze({ maxBytes: 4096, maxDepth: 8 });
const requireFromPackage = createRequire(
  new URL('../packages/crypto-primitives/package.json', import.meta.url),
);
const canonicalizeModule: unknown = requireFromPackage('canonicalize');
const canonicalizeFunction: unknown =
  typeof canonicalizeModule === 'object' && canonicalizeModule !== null
    ? Reflect.get(canonicalizeModule, 'default')
    : canonicalizeModule;
if (typeof canonicalizeFunction !== 'function') {
  throw new Error('canonicalize@5.1.0 did not expose the expected function.');
}
const independentCanonicalize = (input: unknown): string => {
  const result: unknown = Reflect.apply(canonicalizeFunction, undefined, [input]);
  if (typeof result !== 'string') throw new Error('canonicalize returned no JSON text.');
  return result;
};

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
  expect(error.code).toBe(code);
  expect(error.message).not.toContain('{');
  expect(error.message).not.toContain('[');
};

describe('strict JSON and I-JSON', () => {
  it.each([
    ['null', null],
    ['true', true],
    ['false', false],
    ['"text"', 'text'],
    ['-12.5e+2', -1250],
    ['[null,{"nested":[true,false]}]', [null, { nested: [true, false] }]],
  ])('[CP-J01] parses a complete JSON value: %s', (source, expected) => {
    expect(parseStrictJson(utf8(source), limits)).toEqual(expected);
  });

  it.each([
    '{"a":1,"a":2}',
    '{"a":1,"\\u0061":2}',
    '{"outer":{"x":1,"x":2}}',
    '[{"deep":{"same":1,"same":2}}]',
  ])('[CP-J02] rejects duplicate properties before object construction: %s', (source) => {
    expectPrimitiveError(
      () => parseStrictJson(utf8(source), limits),
      'JSON_DUPLICATE_PROPERTY',
    );
  });

  it.each([
    '',
    ' ',
    '01',
    '-01',
    '1.',
    '1e',
    '[1,]',
    '{"a":1,}',
    '{"a" 1}',
    'true false',
    '"raw\nnewline"',
  ])('[CP-J03] rejects invalid or trailing JSON syntax: %s', (source) => {
    expectPrimitiveError(() => parseStrictJson(utf8(source), limits), 'JSON_INVALID_SYNTAX');
  });

  it('[CP-J04] uses fatal UTF-8 decoding and rejects a BOM', () => {
    for (const input of [
      new Uint8Array([0xc3, 0x28]),
      new Uint8Array([0xed, 0xa0, 0x80]),
      new Uint8Array([0xef, 0xbb, 0xbf, 0x6e, 0x75, 0x6c, 0x6c]),
    ]) {
      expectPrimitiveError(() => parseStrictJson(input, limits), 'JSON_INVALID_UTF8');
    }
  });

  it.each([
    '"\\ud800"',
    '"\\udead"',
    '"\\ud800x"',
    '"\\ufdd0"',
    '"\\ufffe"',
    '"\\udbff\\udfff"',
    '{"\\ufdef":1}',
  ])('[CP-J05] rejects isolated surrogates and Unicode noncharacters: %s', (source) => {
    expectPrimitiveError(() => parseStrictJson(utf8(source), limits), 'JSON_NOT_IJSON');
  });

  it('[CP-J06] accepts paired surrogates and preserves distinct normalization forms', () => {
    const parsed = parseStrictJson(
      utf8('{"astral":"\\ud83d\\ude00","nfc":"é","nfd":"é"}'),
      limits,
    );
    expect(parsed).toEqual({ astral: '😀', nfc: 'é', nfd: 'é' });
    expect((parsed as { readonly nfc: string }).nfc).not.toBe(
      (parsed as { readonly nfd: string }).nfd,
    );
  });

  it.each([
    '1e400',
    '-1e400',
    '1e-400',
    '9007199254740992',
    '-9007199254740992',
    '9007199254740992.0',
    '9007199254740993.0',
    '9.007199254740993e15',
    '-90071992547409930e-1',
    '1.00000000000000001e30',
  ]) (
    '[CP-J07] rejects numbers outside the strict input profile: %s',
    (source) => {
      expectPrimitiveError(() => parseStrictJson(utf8(source), limits), 'JSON_NOT_IJSON');
    },
  );

  it.each([
    ['5e-324', 5e-324],
    ['1.7976931348623157e308', Number.MAX_VALUE],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
    ['333333333.33333329', 333333333.3333333],
    ['1e30', 1e30],
    ['100.00E+28', 1e30],
    ['-0', -0],
  ])('[CP-J08] accepts binary64 boundaries with explicit expected precision: %s', (source, expected) => {
    const parsed = parseStrictJson(utf8(source), limits);
    expect(Object.is(parsed, expected)).toBe(true);
    expect(parseStrictJson(canonicalizeJcs(parsed), limits)).toBe(expected === 0 ? 0 : expected);
  });

  it('[CP-J13] rejects limit accessors without invoking them', () => {
    let accessed = false;
    const accessorLimits = {
      maxBytes: 8,
      get maxDepth() {
        accessed = true;
        return 2;
      },
    };
    expectPrimitiveError(() => parseStrictJson(utf8('null'), accessorLimits), 'JSON_LIMIT_EXCEEDED');
    expectPrimitiveError(() => assertIJsonValue(null, accessorLimits), 'JSON_LIMIT_EXCEEDED');
    expect(accessed).toBe(false);
  });

  it('[CP-J09] enforces byte and nesting limits at their boundaries', () => {
    expect(parseStrictJson(utf8('{"a":[]}'), { maxBytes: 8, maxDepth: 2 })).toEqual({ a: [] });
    expectPrimitiveError(
      () => parseStrictJson(utf8('{"a":[]}'), { maxBytes: 7, maxDepth: 2 }),
      'JSON_LIMIT_EXCEEDED',
    );
    expectPrimitiveError(
      () => parseStrictJson(utf8('{"a":[]}'), { maxBytes: 8, maxDepth: 1 }),
      'JSON_LIMIT_EXCEEDED',
    );
    // S6: an own property cannot shadow the byte count that the limit is applied to.
    const shadowedLength = utf8('{"a":[]}');
    Object.defineProperty(shadowedLength, 'byteLength', { value: 1 });
    Object.defineProperty(shadowedLength, 'length', { value: 1 });
    expectPrimitiveError(
      () => parseStrictJson(shadowedLength, { maxBytes: 7, maxDepth: 2 }),
      'JSON_LIMIT_EXCEEDED',
    );
    for (const invalid of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expectPrimitiveError(
        () => parseStrictJson(utf8('null'), { maxBytes: invalid, maxDepth: 1 }),
        'JSON_LIMIT_EXCEEDED',
      );
      expectPrimitiveError(
        () => parseStrictJson(utf8('null'), { maxBytes: 4, maxDepth: invalid }),
        'JSON_LIMIT_EXCEEDED',
      );
    }
  });

  it('[CP-J10] copies and freezes ordinary values without executing getters', () => {
    let getterCalls = 0;
    const withGetter = Object.defineProperty({}, 'secret', {
      enumerable: true,
      get: () => {
        getterCalls += 1;
        return 'sensitive';
      },
    });
    expectPrimitiveError(() => assertIJsonValue(withGetter, { maxDepth: 3 }), 'JSON_NOT_IJSON');
    expect(getterCalls).toBe(0);

    const source = { array: [1, { value: 'ok' }] };
    const copied = assertIJsonValue(source, { maxDepth: 3 });
    expect(copied).not.toBe(source);
    expect(Object.isFrozen(copied)).toBe(true);
    expect(Object.isFrozen((copied as { readonly array: readonly JsonValue[] }).array)).toBe(true);
  });

  it('[CP-J11] rejects cycles, custom prototypes, sparse arrays and hidden or symbolic data', () => {
    const cyclic: { self?: unknown } = {};
    cyclic.self = cyclic;
    const sparse = new Array<unknown>(1);
    const hidden = Object.defineProperty({}, 'hidden', { value: 1, enumerable: false });
    const symbolic = { [Symbol('hidden')]: 1 };
    const custom = Object.create({ inherited: true }) as Record<string, unknown>;
    custom.value = 1;

    for (const input of [cyclic, sparse, hidden, symbolic, custom, new Date(0)]) {
      expectPrimitiveError(() => assertIJsonValue(input, { maxDepth: 4 }), 'JSON_NOT_IJSON');
    }
  });

  it('[CP-J12] reports sanitized errors without rejected JSON content', () => {
    const rejected = '{"customer-secret":1,"customer-secret":2}';
    const error = capturePrimitiveError(() => parseStrictJson(utf8(rejected), limits));
    expect(error.message).toBe('Duplicate JSON property.');
    expect(String(error)).not.toContain('customer-secret');
  });
});

describe('RFC 8785 canonicalization', () => {
  it('[CP-C01] reproduces the RFC 8785 section 3.2.2 sample', () => {
    const input = {
      numbers: [Number('333333333.33333329'), 1e30, 4.5, 0.002, 1e-27],
      string: '€$\u000f\nA\'B"\\\\"/',
      literals: [null, true, false],
    } satisfies JsonValue;
    expect(text(canonicalizeJcs(input))).toBe(
      '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}',
    );
  });

  it('[CP-C02] sorts recursively by raw UTF-16 code units and preserves arrays', () => {
    const input = {
      '\ufb33': 'Hebrew Letter Dalet With Dagesh',
      '\r': 'Carriage Return',
      '\u0080': 'Control',
      '\ud83d\ude00': 'Emoji: Grinning Face',
      '1': 'One',
      '\u20ac': 'Euro Sign',
      '\u00f6': 'Latin Small Letter O With Diaeresis',
      '\ue000': { z: 1, a: 2 },
      array: [{ b: 1, a: 2 }, 3, 2, 1],
    } satisfies JsonValue;
    const result = text(canonicalizeJcs(input));
    const expectedKeyOrder = [
      '\r',
      '1',
      'array',
      '\u0080',
      '\u00f6',
      '\u20ac',
      '\ud83d\ude00',
      '\ue000',
      '\ufb33',
    ];
    const offsets = expectedKeyOrder.map((key) => result.indexOf(`${JSON.stringify(key)}:`));
    expect(offsets.every((offset) => offset >= 0)).toBe(true);
    expect(offsets).toEqual([...offsets].sort((left, right) => left - right));
    expect(result).toContain('"array":[{"a":2,"b":1},3,2,1]');
  });

  it.each([
    [0, '0'],
    [-0, '0'],
    [5e-324, '5e-324'],
    [-5e-324, '-5e-324'],
    [Number.MAX_VALUE, '1.7976931348623157e+308'],
    [9007199254740992, '9007199254740992'],
    [Number('295147905179352830000'), '295147905179352830000'],
    [1e23, '1e+23'],
  ])('[CP-C03] uses the RFC ECMAScript number representation for %s', (value, expected) => {
    expect(text(canonicalizeJcs(value))).toBe(expected);
  });

  it('[CP-C04] agrees with the independent canonicalize@5.1.0 implementation', () => {
    const corpus: readonly JsonValue[] = [
      null,
      true,
      'é/é/😀',
      -0,
      1e30,
      { z: [3, { b: false, a: null }], a: 'first' },
      { '\ue000': 1, '\ud83d\ude00': 2, '\u20ac': 3 },
    ];

    for (const value of corpus) {
      expect(text(canonicalizeJcs(value))).toBe(independentCanonicalize(value));
    }
  });

  it('[CP-C05] is invariant to insertion order and idempotent after strict parsing', () => {
    const first = { c: 3, a: { y: 2, x: 1 }, b: [2, 1] } satisfies JsonValue;
    const second = { b: [2, 1], a: { x: 1, y: 2 }, c: 3 } satisfies JsonValue;
    const canonical = canonicalizeJcs(first);
    expect(canonicalizeJcs(second)).toEqual(canonical);
    expect(canonicalizeJcs(parseStrictJson(canonical, limits))).toEqual(canonical);
  });

  it('[CP-C06] detects deliberate ordering, normalization and array-order mutations', () => {
    const value = { '\ue000': 1, '\ud83d\ude00': 2, nfc: 'é', nfd: 'é', array: [1, 2] };
    const expected = text(canonicalizeJcs(value));
    const insertionOrderMutation = JSON.stringify(value);
    const codePointOrderMutation = '{"array":[1,2],"nfc":"é","nfd":"é","":1,"😀":2}';
    const normalizationMutation = expected.normalize('NFC');
    const arrayOrderMutation = expected.replace('[1,2]', '[2,1]');

    expect(insertionOrderMutation).not.toBe(expected);
    expect(codePointOrderMutation).not.toBe(expected);
    expect(normalizationMutation).not.toBe(expected);
    expect(arrayOrderMutation).not.toBe(expected);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, undefined, 1n, () => undefined])(
    '[CP-C07] rejects runtime values outside JCS with one sanitized error: %s',
    (value) => {
      expectPrimitiveError(
        () => Reflect.apply(canonicalizeJcs, undefined, [value]),
        'JCS_INVALID_VALUE',
      );
    },
  );
});
