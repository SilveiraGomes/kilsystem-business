import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import {
  assertIJsonValue,
  canonicalizeJcs,
  digestSignedEnvelope,
  digestTypedObject,
  encodeSha256Digest,
  parseStrictJson,
  sha256,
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
    '9007199254740993.0',
    '9.007199254740993e15',
    '-90071992547409930e-1',
    '1.00000000000000001e30',
    // PD-109 (D-283): silent rounding (N-3) and textual negative zero (N-4), formerly accepted.
    '333333333.33333329',
    '-0',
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
    ['1e30', 1e30],
    ['100.00E+28', 1e30],
    // PD-109 (D-283): exact binary64 integers whose text JCS reproduces, formerly refused.
    ['9007199254740992', 9007199254740992],
    ['-9007199254740992', -9007199254740992],
    ['9007199254740992.0', 9007199254740992],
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

// E1.07-CRYPTO-P1-T (PD-106): RV-02 and RV-05 of the independent P1-M review.
describe('P1-T special property names and prototype safety', () => {
  const asObject = (value: unknown): object => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Expected a JSON object.');
    }
    return value;
  };

  const expectOwnFrozenData = (target: object, key: string, expected: unknown): void => {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    expect(descriptor, key).toBeDefined();
    expect(descriptor?.enumerable, key).toBe(true);
    expect(descriptor?.writable, key).toBe(false);
    expect(descriptor?.configurable, key).toBe(false);
    expect(descriptor !== undefined && 'value' in descriptor, key).toBe(true);
    expect(descriptor?.value, key).toEqual(expected);
  };

  const expectNoInheritedAdmin = (target: object): void => {
    expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
    expect('isAdmin' in target).toBe(false);
    expect(Reflect.get(target, 'isAdmin')).toBeUndefined();
    expect(Reflect.get({}, 'isAdmin')).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'isAdmin')).toBe(false);
  };

  const pollutionSource = '{"__proto__":{"isAdmin":true},"a":1}';

  it('[P1T-J01] parses __proto__ as an own data property and keeps the prototype', () => {
    const value = parseStrictJson(utf8(pollutionSource), limits);
    const parsed = asObject(value);

    expect(Object.keys(parsed)).toEqual(['__proto__', 'a']);
    expectOwnFrozenData(parsed, '__proto__', { isAdmin: true });
    expectOwnFrozenData(parsed, 'a', 1);
    expectNoInheritedAdmin(parsed);
    expect(Object.isFrozen(parsed)).toBe(true);

    const nested = asObject(Object.getOwnPropertyDescriptor(parsed, '__proto__')?.value);
    expect(Object.getPrototypeOf(nested)).toBe(Object.prototype);
    expectOwnFrozenData(nested, 'isAdmin', true);
    expect(text(canonicalizeJcs(value))).toBe(pollutionSource);
  });

  it.each([
    ['{"__proto__":null}', ['__proto__'], '{"__proto__":null}'],
    ['{"__proto__":[1,{"isAdmin":true}]}', ['__proto__'], '{"__proto__":[1,{"isAdmin":true}]}'],
    ['{"z":0,"__proto__":"text"}', ['z', '__proto__'], '{"__proto__":"text","z":0}'],
  ])('[P1T-J02] keeps the prototype for __proto__ holding %s', (source, keys, expectedJcs) => {
    const value = parseStrictJson(utf8(source), limits);
    const parsed = asObject(value);
    expect(Object.keys(parsed)).toEqual(keys);
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(true);
    expect(text(canonicalizeJcs(value))).toBe(expectedJcs);
  });

  it('[P1T-J03] protects nested objects and rejects duplicate __proto__ spellings', () => {
    const parsed = asObject(
      parseStrictJson(utf8('{"outer":{"__proto__":{"isAdmin":true}}}'), limits),
    );
    const outer = asObject(Object.getOwnPropertyDescriptor(parsed, 'outer')?.value);
    expect(Object.keys(outer)).toEqual(['__proto__']);
    expectNoInheritedAdmin(outer);

    for (const duplicate of ['{"__proto__":1,"__proto__":2}', '{"__proto__":1,"\\u005f_proto__":2}']) {
      expectPrimitiveError(
        () => parseStrictJson(utf8(duplicate), limits),
        'JSON_DUPLICATE_PROPERTY',
      );
    }
  });

  it('[P1T-J04] treats constructor, toJSON and other built-in names as literal own data', () => {
    const source =
      '{"constructor":{"prototype":{"isAdmin":true}},"hasOwnProperty":1,"toJSON":"literal",' +
      '"valueOf":false,"toString":null,"prototype":0,"__defineGetter__":"x","__lookupGetter__":[]}';
    const value = parseStrictJson(utf8(source), limits);
    const parsed = asObject(value);

    expectOwnFrozenData(parsed, 'constructor', { prototype: { isAdmin: true } });
    expectOwnFrozenData(parsed, 'hasOwnProperty', 1);
    expectOwnFrozenData(parsed, 'toJSON', 'literal');
    expectOwnFrozenData(parsed, 'valueOf', false);
    expectOwnFrozenData(parsed, 'toString', null);
    expectOwnFrozenData(parsed, 'prototype', 0);
    expectOwnFrozenData(parsed, '__defineGetter__', 'x');
    expectOwnFrozenData(parsed, '__lookupGetter__', []);
    expectNoInheritedAdmin(parsed);
    expect(text(canonicalizeJcs(value))).toBe(
      '{"__defineGetter__":"x","__lookupGetter__":[],"constructor":{"prototype":{"isAdmin":true}},' +
        '"hasOwnProperty":1,"prototype":0,"toJSON":"literal","toString":null,"valueOf":false}',
    );
  });

  it('[P1T-J05] copies runtime objects with an own __proto__ without changing prototypes', () => {
    const fromJsonParse: unknown = JSON.parse(pollutionSource);
    const nullPrototype = Object.create(null) as object;
    Object.defineProperty(nullPrototype, '__proto__', {
      value: { isAdmin: true },
      enumerable: true,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(nullPrototype, 'a', { value: 1, enumerable: true });

    for (const input of [fromJsonParse, nullPrototype]) {
      const copied = asObject(assertIJsonValue(input, { maxDepth: 4 }));
      expect(copied).not.toBe(input);
      expect(Object.keys(copied)).toEqual(['__proto__', 'a']);
      expectOwnFrozenData(copied, '__proto__', { isAdmin: true });
      expectNoInheritedAdmin(copied);
      expect(text(canonicalizeJcs(input as JsonValue))).toBe(pollutionSource);
    }
    expect(Object.getPrototypeOf(nullPrototype)).toBeNull();
  });
});

describe('P1-T runtime I-JSON, array and escape boundaries', () => {
  it.each([
    ['lone high surrogate', '\ud800'],
    ['lone low surrogate', '\udc00'],
    ['high surrogate inside text', 'a\udbffb'],
    ['two high surrogates', '\ud800\ud800'],
    ['low before high', '\udc00\ud800'],
  ])('[P1T-J06] rejects a %s in runtime strings, keys and arrays', (_label, value) => {
    expectPrimitiveError(() => assertIJsonValue(value, { maxDepth: 2 }), 'JSON_NOT_IJSON');
    expectPrimitiveError(() => assertIJsonValue([value], { maxDepth: 2 }), 'JSON_NOT_IJSON');
    expectPrimitiveError(() => assertIJsonValue({ [value]: 1 }, { maxDepth: 2 }), 'JSON_NOT_IJSON');
    expectPrimitiveError(() => canonicalizeJcs(value), 'JCS_INVALID_VALUE');
    expectPrimitiveError(() => canonicalizeJcs({ [value]: 1 }), 'JCS_INVALID_VALUE');
  });

  it('[P1T-J07] computes astral code points before the noncharacter test', () => {
    // U+1FDD0 and U+1FDEF are ordinary; only their BMP namesakes are noncharacters.
    for (const value of ['\u{1fdd0}', '\u{1fdef}', '\u{10000}', '\u{10fffd}']) {
      expect(assertIJsonValue(value, { maxDepth: 1 })).toBe(value);
      expect(assertIJsonValue({ [value]: value }, { maxDepth: 2 })).toEqual({ [value]: value });
      expect(parseStrictJson(utf8(JSON.stringify(value)), limits)).toBe(value);
      const escaped = `"\\u${value.charCodeAt(0).toString(16)}\\u${value.charCodeAt(1).toString(16)}"`;
      expect(parseStrictJson(utf8(escaped), limits)).toBe(value);
    }
    for (const value of ['\u{1fffe}', '\u{1ffff}', '\u{10ffff}']) {
      expectPrimitiveError(() => assertIJsonValue(value, { maxDepth: 1 }), 'JSON_NOT_IJSON');
      expectPrimitiveError(
        () => parseStrictJson(utf8(JSON.stringify(value)), limits),
        'JSON_NOT_IJSON',
      );
    }
  });

  it('[P1T-J08] rejects arrays with extra keys, hidden or accessor elements and foreign prototypes', () => {
    class ArraySubclass extends Array<number> {}
    const hiddenElement = [1, 2];
    Object.defineProperty(hiddenElement, '1', { value: 2, enumerable: false });
    const accessorElement = [1];
    Object.defineProperty(accessorElement, '0', { get: () => 1, enumerable: true });
    const nullPrototype = [1];
    Object.setPrototypeOf(nullPrototype, null);
    const pollutedPrototype = [1];
    Object.setPrototypeOf(pollutedPrototype, { isAdmin: true });

    for (const input of [
      Object.assign([1], { x: 1 }),
      Object.assign([1], { [Symbol('hidden')]: 1 }),
      hiddenElement,
      accessorElement,
      ArraySubclass.from([1]),
      nullPrototype,
      pollutedPrototype,
    ]) {
      expect(Array.isArray(input)).toBe(true);
      expectPrimitiveError(() => assertIJsonValue(input, { maxDepth: 2 }), 'JSON_NOT_IJSON');
      expectPrimitiveError(
        () => Reflect.apply(canonicalizeJcs, undefined, [input]),
        'JCS_INVALID_VALUE',
      );
    }
    expect(assertIJsonValue([1, [2]], { maxDepth: 2 })).toEqual([1, [2]]);
  });

  it('[P1T-J09] rejects every raw control byte up to 0x1f and accepts 0x20 and 0x7f', () => {
    for (let byte = 0x00; byte <= 0x1f; byte += 1) {
      expectPrimitiveError(
        () => parseStrictJson(new Uint8Array([0x22, byte, 0x22]), limits),
        'JSON_INVALID_SYNTAX',
      );
    }
    expect(parseStrictJson(new Uint8Array([0x22, 0x20, 0x22]), limits)).toBe(' ');
    expect(parseStrictJson(new Uint8Array([0x22, 0x7f, 0x22]), limits)).toBe('\u007f');
  });

  it.each(['"\\u12G4"', '"\\u 123"', '"\\u+123"', '"\\u-123"', '"\\u0x12"', '"\\uZZZZ"', '"\\u12"'])(
    '[P1T-J10] requires exactly four hexadecimal digits in %s',
    (source) => {
      expectPrimitiveError(() => parseStrictJson(utf8(source), limits), 'JSON_INVALID_SYNTAX');
    },
  );
});

// E1.07-CRYPTO-PD109-I (D-283): numeric policy N-1 to N-8 of the PD-109 specification.
// A token t is accepted iff N(t) is finite, t is not a textual negative zero and the exact
// decimal D(t) equals D(JCS(N(t))). The test oracle below is independent of json.ts: it
// computes D with BigInt and never compares decimal values in binary64.
const numberLimits = Object.freeze({ maxBytes: 64 * 1024, maxDepth: 2 });
const parseNumber = (source: string): JsonValue => parseStrictJson(utf8(source), numberLimits);
const jcsText = (value: JsonValue): string => text(canonicalizeJcs(value));
const isPositiveZero = (value: unknown): boolean => Object.is(value, 0);

interface ExactDecimal {
  readonly negative: boolean;
  readonly coefficient: bigint;
  readonly exponent: bigint;
}

const exactDecimal = (source: string): ExactDecimal => {
  const parts = /^(-?)([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/u.exec(source);
  if (parts === null) throw new Error('Not a JSON number token.');
  const [, sign = '', integer = '', fraction = '', exponent = '0'] = parts;
  let coefficient = BigInt(integer + fraction);
  let scale = BigInt(exponent) - BigInt(fraction.length);
  if (coefficient === 0n) return { negative: false, coefficient: 0n, exponent: 0n };
  while (coefficient % 10n === 0n) {
    coefficient /= 10n;
    scale += 1n;
  }
  return { negative: sign === '-', coefficient, exponent: scale };
};
const decimalKey = (source: string): string => {
  const { negative, coefficient, exponent } = exactDecimal(source);
  return `${negative ? '-' : ''}${coefficient}e${exponent}`;
};

// Specification rule, computed from the independent D and from V8 Number/String.
const expectedDecision = (token: string): 'accept' | 'reject' => {
  const value = Number(token);
  if (!Number.isFinite(value)) return 'reject';
  if (token.startsWith('-') && exactDecimal(token).coefficient === 0n) return 'reject';
  return decimalKey(token) === decimalKey(String(value)) ? 'accept' : 'reject';
};

// Deterministic SplitMix64 generator; the seed is recorded in E1.07-CRYPTO-PD109-I.
const PD109_SEED = 0x1092032n;
const MASK_64 = (1n << 64n) - 1n;
const createGenerator = (seed: bigint): (() => bigint) => {
  let state = seed & MASK_64;
  return () => {
    state = (state + 0x9e3779b97f4a7c15n) & MASK_64;
    let mixed = state;
    mixed = ((mixed ^ (mixed >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK_64;
    mixed = ((mixed ^ (mixed >> 27n)) * 0x94d049bb133111ebn) & MASK_64;
    return mixed ^ (mixed >> 31n);
  };
};
const bitsView = new DataView(new ArrayBuffer(8));
const fromBits = (bits: bigint): number => {
  bitsView.setBigUint64(0, bits & MASK_64);
  return bitsView.getFloat64(0);
};
const toBits = (value: number): bigint => {
  bitsView.setFloat64(0, value);
  return bitsView.getBigUint64(0);
};

const finiteDoubleCorpus = (): readonly number[] => {
  const next = createGenerator(PD109_SEED);
  const values: number[] = [0, -0, Number.MIN_VALUE, Number.MAX_VALUE, Number.EPSILON];
  for (let k = -1074; k <= 1023; k += 1) {
    const power = 2 ** k;
    const bits = toBits(power);
    values.push(power, -power, fromBits(bits + 1n), -fromBits(bits + 1n));
    if (power > Number.MIN_VALUE) values.push(fromBits(bits - 1n), -fromBits(bits - 1n));
  }
  for (let k = -323; k <= 308; k += 1) {
    const power = Number(`1e${k}`);
    const bits = toBits(power);
    values.push(power, -power, fromBits(bits + 1n), fromBits(bits - 1n));
  }
  for (let offset = -4; offset <= 4; offset += 1) {
    values.push(2 ** 53 + offset, 2 ** 64 + offset * 2048, -(2 ** 53 + offset));
  }
  while (values.length < 40_000) {
    const value = fromBits(next());
    if (Number.isFinite(value)) values.push(value);
  }
  return values.filter((value) => Number.isFinite(value));
};

const randomDigits = (next: () => bigint, length: number): string => {
  let digits = '';
  for (let index = 0; index < length; index += 1) digits += String(next() % 10n);
  return digits;
};
const randomBelow = (next: () => bigint, bound: number): number => Number(next() % BigInt(bound));

const randomGrammarToken = (next: () => bigint): string => {
  const sign = randomBelow(next, 3) === 0 ? '-' : '';
  const integer =
    randomBelow(next, 8) === 0
      ? '0'
      : `${1 + randomBelow(next, 9)}${randomDigits(next, randomBelow(next, 26))}`;
  const fraction =
    randomBelow(next, 5) < 3 ? `.${randomDigits(next, 1 + randomBelow(next, 25))}` : '';
  const exponent =
    randomBelow(next, 5) < 3
      ? `${['e', 'E'][randomBelow(next, 2)]}${['', '+', '-'][randomBelow(next, 3)]}${'0'.repeat(
          randomBelow(next, 3),
        )}${randomBelow(next, 421)}`
      : '';
  return `${sign}${integer}${fraction}${exponent}`;
};

// Other spellings of the decimal that JCS writes for a value (same D, DP-N2).
const equivalentSpellings = (canonical: string): readonly string[] => {
  const { negative, coefficient, exponent } = exactDecimal(canonical);
  if (coefficient === 0n) return ['0.0', '0e7', '0E-3', '0.000e+12'];
  const sign = negative ? '-' : '';
  const digits = String(coefficient);
  const length = BigInt(digits.length);
  const signedExponent = (value: bigint, mark: string): string =>
    `${mark}${value < 0n ? '-' : '+'}00${value < 0n ? -value : value}`;
  return [
    `${sign}${digits}e${exponent}`,
    `${sign}${digits}${signedExponent(exponent, 'E')}`,
    `${sign}${digits}000e${exponent - 3n}`,
    `${sign}0.${digits}e${exponent + length}`,
    `${sign}${digits.slice(0, 1)}.${digits.slice(1)}0${signedExponent(exponent + length - 1n, 'e')}`,
  ];
};

// Neighbouring decimals that are not D(JCS(x)): excess precision and a moved last digit.
const nonCanonicalNeighbours = (canonical: string, next: () => bigint): readonly string[] => {
  const { negative, coefficient, exponent } = exactDecimal(canonical);
  if (coefficient === 0n) return [];
  const sign = negative ? '-' : '';
  return [
    `${sign}${coefficient}${1 + randomBelow(next, 9)}e${exponent - 1n}`,
    `${sign}${coefficient * 100000n + BigInt(1 + randomBelow(next, 99999))}e${exponent - 5n}`,
    `${sign}${coefficient + 1n}e${exponent}`,
  ];
};

describe('PD-109 numeric policy (E1.07-CRYPTO-PD109-I, D-283)', () => {
  const expectAccepted = (source: string, expected: number, canonical: string): void => {
    const parsed = parseNumber(source);
    expect(Object.is(parsed, expected)).toBe(true);
    expect(jcsText(parsed)).toBe(canonical);
    expect(decimalKey(canonical)).toBe(decimalKey(source));
  };
  const expectRejected = (source: string): void => {
    expectPrimitiveError(() => parseNumber(source), 'JSON_NOT_IJSON');
  };

  it.each([
    ['1e15', 1e15, '1000000000000000'],
    ['1e16', 1e16, '10000000000000000'],
    ['1e17', 1e17, '100000000000000000'],
    ['1e20', 1e20, '100000000000000000000'],
    ['100000000000000000000', 1e20, '100000000000000000000'],
    ['-1e20', -1e20, '-100000000000000000000'],
    ['1e21', 1e21, '1e+21'],
    ['1E21', 1e21, '1e+21'],
    ['1e+21', 1e21, '1e+21'],
    ['10e20', 1e21, '1e+21'],
    ['0.1e22', 1e21, '1e+21'],
    ['1000000000000000000000', 1e21, '1e+21'],
    ['1.5e21', 1.5e21, '1.5e+21'],
    ['1e22', 1e22, '1e+22'],
    ['1e23', 1e23, '1e+23'],
    ['1e300', 1e300, '1e+300'],
  ])('[PD109-J01] accepts both sides of the 1e20/1e21 boundary: %s', (source, expected, canonical) => {
    expectAccepted(source, expected, canonical);
  });

  it.each([
    ['9007199254740991', 9007199254740991, '9007199254740991'],
    ['9007199254740992', 9007199254740992, '9007199254740992'],
    ['-9007199254740992', -9007199254740992, '-9007199254740992'],
    ['9007199254740992.0', 9007199254740992, '9007199254740992'],
    ['9007199254740994', 9007199254740994, '9007199254740994'],
    ['1.7976931348623157e308', Number.MAX_VALUE, '1.7976931348623157e+308'],
    ['17976931348623157' + '0'.repeat(292), Number.MAX_VALUE, '1.7976931348623157e+308'],
    ['2.2250738585072014e-308', 2.2250738585072014e-308, '2.2250738585072014e-308'],
    ['2.225073858507201e-308', 2.225073858507201e-308, '2.225073858507201e-308'],
    ['5e-324', Number.MIN_VALUE, '5e-324'],
    ['-5e-324', -Number.MIN_VALUE, '-5e-324'],
  ])('[PD109-J02] accepts integer and binary64 limits written as JCS writes them: %s', (source, expected, canonical) => {
    expectAccepted(source, expected, canonical);
  });

  it.each([
    '9007199254740993',
    '9007199254740993.0',
    '9.007199254740993e15',
    '-90071992547409930e-1',
    '1.7976931348623158e308',
    '17976931348623158' + '0'.repeat(292),
    '1.7976931348623159e308',
    '1e309',
    '-1e309',
    '4.9406564584124654e-324',
    '2.4703282292062328e-324',
    '2.4703282292062327e-324',
    '1e-400',
  ])('[PD109-J03] rejects rounding, overflow and underflow at the binary64 limits: %s', (source) => {
    expectRejected(source);
  });

  it('[PD109-J04] rejects the exact binary expansions of MIN_VALUE and 0.1', () => {
    const minValueDigits = (5n ** 1074n).toString();
    expect(minValueDigits).toHaveLength(751);
    const minValue = `0.${'0'.repeat(1074 - minValueDigits.length)}${minValueDigits}`;
    expect(Number(minValue)).toBe(Number.MIN_VALUE);
    expectRejected(minValue);
    expectRejected('0.1000000000000000055511151231257827021181583404541015625');
    expect(isPositiveZero(parseNumber('0.0'))).toBe(true);
  });

  it.each(['-0', '-0.0', '-0e-5', '-0E+0', '-0.000e12', '-0e99999999999999999999', '-1e-400'])(
    '[PD109-J05] rejects a textual negative zero and negative underflow: %s',
    (source) => {
      expectRejected(source);
    },
  );

  it.each(['0', '0.0', '0e10', '0E-5', '0.000e+12', '0e99999999999999999999', '0e-99999999999999999999'])(
    '[PD109-J06] accepts every unsigned zero spelling as +0 without reading the exponent: %s',
    (source) => {
      const parsed = parseNumber(source);
      expect(isPositiveZero(parsed)).toBe(true);
      expect(jcsText(parsed)).toBe('0');
    },
  );

  it('[PD109-J07] keeps the runtime and canonicalizer behaviour for -0 (N-8)', () => {
    expect(Object.is(assertIJsonValue(-0, { maxDepth: 1 }), -0)).toBe(true);
    expect(jcsText(-0)).toBe('0');
    expect(jcsText([-0, 0])).toBe('[0,0]');
    expect(isPositiveZero(parseNumber(jcsText(-0)))).toBe(true);
  });

  it.each([
    ['1e0', 1],
    ['1e-0', 1],
    ['1e+0', 1],
    ['1E00', 1],
    ['10e-1', 1],
    ['100e-2', 1],
    ['0.01e2', 1],
    ['1e-01', 0.1],
    ['1.5e-00', 1.5],
    ['15e-1', 1.5],
    ['1e-07', 1e-7],
    ['1e+00308', 1e308],
    ['1e+000000000000000000000000021', 1e21],
    ['1e-0000000000000000000000007', 1e-7],
    ['1' + '0'.repeat(4000) + 'e-4000', 1],
    ['1' + '0'.repeat(4000) + 'e-4001', 0.1],
    ['0.' + '0'.repeat(4000) + '1e4001', 1],
    ['0.' + '0'.repeat(4000) + '1e4000', 0.1],
  ])('[PD109-J08] reads zeros in the exponent and mantissa exactly: %s', (source, expected) => {
    expectAccepted(source, expected, String(expected));
  });

  it.each([
    '1e99999999999999999999',
    '1e-99999999999999999999',
    '1' + '0'.repeat(4000) + 'e-3690',
    '0.' + '0'.repeat(4000) + '1e3677',
    '1' + '0'.repeat(4000) + 'e-4002' + '1',
  ])('[PD109-J09] rejects exponents that overflow or underflow after exact scaling: %s', (source) => {
    expect(source.length).toBeLessThan(numberLimits.maxBytes);
    expectRejected(source);
  });

  it.each([
    '0.1000000000000000055511151231257827',
    '3.141592653589793238462643383279',
    '333333333.33333329',
    '1.00000000000000001e30',
    '0.10000000000000001',
    '0.300000000000000044',
    '123456789012345678',
    '0.1' + '0'.repeat(3000) + '1',
  ])('[PD109-J10] rejects silent decimal rounding and excess precision: %s', (source) => {
    expect(Number.isFinite(Number(source))).toBe(true);
    expectRejected(source);
  });

  it.each([
    ['0.1', 0.1, '0.1'],
    ['0.10', 0.1, '0.1'],
    ['4.50', 4.5, '4.5'],
    ['2e-3', 0.002, '0.002'],
    ['1E30', 1e30, '1e+30'],
    ['100.00E+28', 1e30, '1e+30'],
    ['0.000000000000000000000000001', 1e-27, '1e-27'],
    ['0.30000000000000004', 0.30000000000000004, '0.30000000000000004'],
    ['0.1' + '0'.repeat(3000), 0.1, '0.1'],
  ])('[PD109-J11] accepts long and padded spellings of the JCS decimal: %s', (source, expected, canonical) => {
    expectAccepted(source, expected, canonical);
  });

  it.each([
    ['18446744073709552000', '18446744073709552000'],
    ['1.8446744073709552e19', '18446744073709552000'],
    ['1152921504606847000', '1152921504606847000'],
    ['295147905179352830000', '295147905179352830000'],
    ['123456789012345680000', '123456789012345680000'],
    ['1.2345678901234568e20', '123456789012345680000'],
  ])('[PD109-J12] accepts JCS integers beyond the safe range by their text, not their binary value: %s', (source, canonical) => {
    const parsed = parseNumber(source);
    expect(Number.isSafeInteger(parsed)).toBe(false);
    expect(jcsText(parsed)).toBe(canonical);
  });

  it.each([
    '18446744073709551616',
    '18446744073709551615',
    '1152921504606846976',
    '295147905179352825856',
    '123456789012345678901',
  ])('[PD109-J13] rejects exact integer texts that JCS would rewrite: %s', (source) => {
    expectRejected(source);
  });

  it('[PD109-J14] gives equivalent spellings the same JCS bytes and digest (DP-N2, P-4)', () => {
    for (const [spellings, canonical] of [
      [['1e21', '1E21', '1e+21', '1E+21', '10e20', '0.1e22', '1e+021', '1000000000000000000000'], '1e+21'],
      [['4.5', '4.50', '45e-1', '0.45E1', '4.500e0'], '4.5'],
      [['9007199254740992', '9007199254740992.000', '9.007199254740992e15'], '9007199254740992'],
    ] as const) {
      const digests = new Set<string>();
      for (const spelling of spellings) {
        const bytes = canonicalizeJcs(parseNumber(spelling));
        expect(text(bytes)).toBe(canonical);
        digests.add(encodeSha256Digest(sha256(bytes)).value);
      }
      expect(digests.size).toBe(1);
    }
  });

  it('[PD109-J15] fixes the S and T digests of a number-bearing object outside the E1 contracts', () => {
    const source =
      '{"message_type":"kil/pd109-numbers/v0","profile":"kil/e1/v1",' +
      '"values":[9007199254740992,100000000000000000000,1e+21,5e-324,0.1,0]}';
    const parsed = parseStrictJson(utf8(source), limits);
    expect(jcsText(parsed)).toBe(source);
    expect(encodeSha256Digest(digestTypedObject('kil/pd109-numbers/v0', parsed)).value).toBe(
      'FKSepWWTagy8AuqJKL5Sxsh0B79tbAC5q5BPAoSXgVI',
    );
    expect(encodeSha256Digest(digestSignedEnvelope({ signed: parsed, signature: 'AA' })).value).toBe(
      'xE3rfCbL8h2x5q6kQghLGaRj9QTYowXvlVl4yKYlvWA',
    );
    const inMemory = {
      message_type: 'kil/pd109-numbers/v0',
      profile: 'kil/e1/v1',
      values: [9007199254740992, 1e20, 1e21, 5e-324, 0.1, -0],
    };
    expect(jcsText(inMemory)).toBe(source);
  });

  it('[PD109-J16] applies the byte limit before any numeric analysis', () => {
    for (const token of ['1e' + '9'.repeat(200), '0.' + '1'.repeat(200), '-0e' + '0'.repeat(200)]) {
      const bytes = utf8(token);
      expectPrimitiveError(
        () => parseStrictJson(bytes, { maxBytes: bytes.length - 1, maxDepth: 1 }),
        'JSON_LIMIT_EXCEEDED',
      );
      const shadowed = utf8(token);
      Object.defineProperty(shadowed, 'byteLength', { value: 1 });
      Object.defineProperty(shadowed, 'length', { value: 1 });
      expectPrimitiveError(
        () => parseStrictJson(shadowed, { maxBytes: bytes.length - 1, maxDepth: 1 }),
        'JSON_LIMIT_EXCEEDED',
      );
      expectPrimitiveError(
        () => parseStrictJson(bytes, { maxBytes: bytes.length, maxDepth: 1 }),
        'JSON_NOT_IJSON',
      );
    }
  });

  it('[PD109-J21] reports the number grammar (N-1) before the numeric policy', () => {
    for (const source of ['-01', '-00', '-0.', '-0e', '-0.0e+', '1e400.5', '1e400-', '9007199254740993.', '0.10000000000000001e', '[-0.0E]', '1e400+', '-0+']) {
      expectPrimitiveError(() => parseNumber(source), 'JSON_INVALID_SYNTAX');
    }
    // A complete number is still decided before the text that follows it.
    for (const source of ['1e400x', '-0 1', '[0.10000000000000001 x]']) {
      expectPrimitiveError(() => parseNumber(source), 'JSON_NOT_IJSON');
    }
  });

  it('[PD109-J17] decides adversarial tokens of one million characters in linear time', () => {
    const size = 1_000_000;
    const cases: readonly (readonly [string, number | 'reject'])[] = [
      ['1e' + '9'.repeat(size), 'reject'],
      ['1e-' + '9'.repeat(size), 'reject'],
      ['0e' + '9'.repeat(size), 0],
      ['-0e' + '9'.repeat(size), 'reject'],
      ['1e+' + '0'.repeat(size) + '21', 1e21],
      ['1'.repeat(size), 'reject'],
      ['0.' + '1'.repeat(size), 'reject'],
      ['0.' + '0'.repeat(size), 0],
      ['1' + '0'.repeat(size) + 'e-' + String(size), 1],
      ['0.' + '0'.repeat(size) + '1e' + String(size + 1), 1],
    ];
    const started = performance.now();
    for (const [token, expected] of cases) {
      const bytes = utf8(token);
      const caseLimits = { maxBytes: bytes.length, maxDepth: 1 };
      if (expected === 'reject') {
        expectPrimitiveError(() => parseStrictJson(bytes, caseLimits), 'JSON_NOT_IJSON');
      } else {
        expect(Object.is(parseStrictJson(bytes, caseLimits), expected)).toBe(true);
      }
    }
    // About 5 ms per case when measured; the bound only catches superlinear regressions.
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  it('[PD109-J18] P-1 and P-2: every finite double round-trips through its JCS text', () => {
    const corpus = finiteDoubleCorpus();
    expect(corpus.length).toBeGreaterThanOrEqual(40_000);
    for (const value of corpus) {
      const canonical = canonicalizeJcs(value);
      const parsed = parseStrictJson(canonical, numberLimits);
      if (!Object.is(parsed, value === 0 ? 0 : value)) {
        throw new Error(`P-1 failed for ${text(canonical)}`);
      }
      if (text(canonicalizeJcs(parsed)) !== text(canonical)) {
        throw new Error(`P-2 failed for ${text(canonical)}`);
      }
    }
  });

  it('[PD109-J19] P-3: decisions match the BigInt oracle and accepted tokens never change decimal', () => {
    const next = createGenerator(PD109_SEED ^ 0x3n);
    const tokens: string[] = [];
    for (let index = 0; index < 12_000; index += 1) tokens.push(randomGrammarToken(next));
    for (let index = 0; index < 4_000; index += 1) {
      const value = fromBits(next());
      if (!Number.isFinite(value)) continue;
      tokens.push(...nonCanonicalNeighbours(String(value), next));
    }
    let accepted = 0;
    let rejected = 0;
    for (const token of tokens) {
      const expected = expectedDecision(token);
      let parsed: JsonValue;
      try {
        parsed = parseNumber(token);
      } catch (error: unknown) {
        if (!(error instanceof CryptoPrimitiveError) || error.code !== 'JSON_NOT_IJSON') throw error;
        if (expected !== 'reject') {
          throw new Error(`Rejected a JCS-exact token: ${token}`, { cause: error });
        }
        rejected += 1;
        continue;
      }
      if (expected !== 'accept') throw new Error(`Accepted a non-canonical decimal: ${token}`);
      if (decimalKey(jcsText(parsed)) !== decimalKey(token)) throw new Error(`P-3 failed: ${token}`);
      accepted += 1;
    }
    expect(accepted).toBeGreaterThan(1_000);
    expect(rejected).toBeGreaterThan(10_000);
  });

  it('[PD109-J20] P-4: equivalent spellings of random doubles share value, JCS bytes and digest', () => {
    const next = createGenerator(PD109_SEED ^ 0x4n);
    let checked = 0;
    while (checked < 4_000) {
      const value = fromBits(next());
      if (!Number.isFinite(value)) continue;
      const canonical = canonicalizeJcs(value);
      const digest = encodeSha256Digest(sha256(canonical)).value;
      for (const spelling of equivalentSpellings(text(canonical))) {
        const bytes = canonicalizeJcs(parseNumber(spelling));
        if (text(bytes) !== text(canonical) || encodeSha256Digest(sha256(bytes)).value !== digest) {
          throw new Error(`P-4 failed for ${spelling}`);
        }
      }
      checked += 1;
    }
    expect(checked).toBe(4_000);
  });
});
