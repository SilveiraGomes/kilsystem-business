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
