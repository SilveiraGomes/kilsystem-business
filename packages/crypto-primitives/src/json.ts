import { CryptoPrimitiveError } from './errors.js';

export type JsonPrimitive = null | boolean | number | string;
export type JsonValue = JsonPrimitive | readonly JsonValue[] | JsonObject;
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

export interface JsonLimits {
  readonly maxBytes: number;
  readonly maxDepth: number;
}

const NUMBER_PATTERN = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/;
const NUMBER_CONTINUATION = /^[0-9.eE+-]$/u;

// PD-109 (D-283): exact decimal value of a grammar-valid number text, never rounded
// through binary64. The value is (-1)^negative * coefficient * 10^(exponent + shift).
// `coefficient` has no leading or trailing zeros and is empty only for zero, which has a
// single form whatever its decimals or exponent. `exponent` is the written exponent as
// normalized text (no `+`, no leading zeros, `0` for zero) and is never converted, so an
// exponent of any length costs one linear scan. `shift` is bounded by the text length.
interface DecimalSpelling {
  readonly negative: boolean;
  readonly coefficient: string;
  readonly exponent: string;
  readonly shift: number;
}

const decomposeDecimal = (text: string): DecimalSpelling => {
  const negative = text.startsWith('-');
  const exponentMark = text.search(/[eE]/u);
  const mantissa = exponentMark < 0 ? text : text.slice(0, exponentMark);
  const point = mantissa.indexOf('.');
  const integer = mantissa.slice(negative ? 1 : 0, point < 0 ? mantissa.length : point);
  const fraction = point < 0 ? '' : mantissa.slice(point + 1);
  const digits = integer + fraction;
  const first = digits.search(/[1-9]/u);
  // A zero mantissa is decided before the exponent is read.
  if (first < 0) return { negative, coefficient: '', exponent: '0', shift: 0 };

  let end = digits.length;
  while (digits.charCodeAt(end - 1) === 0x30) end -= 1;
  const exponentText = exponentMark < 0 ? '' : text.slice(exponentMark + 1);
  const magnitude = exponentText.replace(/^[+-]?0*/u, '');
  return {
    negative,
    coefficient: digits.slice(first, end),
    exponent: magnitude === '' ? '0' : `${exponentText.startsWith('-') ? '-' : ''}${magnitude}`,
    shift: digits.length - end - fraction.length,
  };
};

// N-3: equal decimal values, compared by sign, coefficient digits and exponent text.
const isSameDecimal = (written: DecimalSpelling, canonical: DecimalSpelling): boolean => {
  if (written.negative !== canonical.negative || written.coefficient !== canonical.coefficient) {
    return false;
  }
  // The canonical exponent has at most three digits and both shifts are bounded by string
  // lengths, so this integer sum is exact; the written exponent is only compared as text.
  const requiredExponent = Number(canonical.exponent) + canonical.shift - written.shift;
  return written.exponent === String(requiredExponent);
};

const throwJson = (
  code:
    | 'JSON_INVALID_SYNTAX'
    | 'JSON_DUPLICATE_PROPERTY'
    | 'JSON_NOT_IJSON'
    | 'JSON_LIMIT_EXCEEDED',
): never => {
  throw new CryptoPrimitiveError(code);
};

const isNonCharacter = (codePoint: number): boolean =>
  (codePoint >= 0xfdd0 && codePoint <= 0xfdef) ||
  (codePoint <= 0x10ffff && (codePoint & 0xffff) >= 0xfffe);

const assertIJsonString = (value: string): void => {
  for (let offset = 0; offset < value.length; offset += 1) {
    const first = value.charCodeAt(offset);
    let codePoint = first;

    if (first >= 0xd800 && first <= 0xdbff) {
      const second = value.charCodeAt(offset + 1);
      if (!(second >= 0xdc00 && second <= 0xdfff)) throwJson('JSON_NOT_IJSON');
      codePoint = 0x10000 + ((first - 0xd800) << 10) + (second - 0xdc00);
      offset += 1;
    } else if (first >= 0xdc00 && first <= 0xdfff) {
      throwJson('JSON_NOT_IJSON');
    }

    if (isNonCharacter(codePoint)) throwJson('JSON_NOT_IJSON');
  }
};

const readPositiveLimit = (limits: unknown, key: keyof JsonLimits): number => {
  try {
    if (limits !== null && typeof limits === 'object') {
      const value: unknown = Object.getOwnPropertyDescriptor(limits, key)?.value;
      if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
    }
  } catch {
    return throwJson('JSON_LIMIT_EXCEEDED');
  }
  return throwJson('JSON_LIMIT_EXCEEDED');
};

const defineJsonProperty = (target: Record<string, JsonValue>, key: string, value: JsonValue): void => {
  Object.defineProperty(target, key, {
    configurable: false,
    enumerable: true,
    value,
    writable: false,
  });
};

class StrictJsonParser {
  readonly #source: string;
  readonly #maxDepth: number;
  #offset = 0;

  constructor(source: string, maxDepth: number) {
    this.#source = source;
    this.#maxDepth = maxDepth;
  }

  parse(): JsonValue {
    this.#skipWhitespace();
    const value = this.#parseValue(0);
    this.#skipWhitespace();
    if (this.#offset !== this.#source.length) throwJson('JSON_INVALID_SYNTAX');
    return value;
  }

  #parseValue(depth: number): JsonValue {
    const character = this.#source[this.#offset];
    if (character === '"') return this.#parseString();
    if (character === '{') return this.#parseObject(depth + 1);
    if (character === '[') return this.#parseArray(depth + 1);
    if (character === 't') return this.#parseLiteral('true', true);
    if (character === 'f') return this.#parseLiteral('false', false);
    if (character === 'n') return this.#parseLiteral('null', null);
    if (character === '-' || (character !== undefined && character >= '0' && character <= '9')) {
      return this.#parseNumber();
    }
    return throwJson('JSON_INVALID_SYNTAX');
  }

  #parseLiteral<T extends JsonPrimitive>(token: string, value: T): T {
    if (this.#source.slice(this.#offset, this.#offset + token.length) !== token) {
      throwJson('JSON_INVALID_SYNTAX');
    }
    this.#offset += token.length;
    return value;
  }

  #parseNumber(): number {
    const match = NUMBER_PATTERN.exec(this.#source.slice(this.#offset));
    const token = match?.[0];
    if (token === undefined) return throwJson('JSON_INVALID_SYNTAX');
    this.#offset += token.length;
    // N-1 first: a match followed by number characters (`-01`, `1e400.5`) is not a JSON number.
    if (NUMBER_CONTINUATION.test(this.#source[this.#offset] ?? '')) throwJson('JSON_INVALID_SYNTAX');

    // N-2: values that round to an infinity.
    const value = Number(token);
    if (!Number.isFinite(value)) throwJson('JSON_NOT_IJSON');

    // The JCS text itself satisfies N-3 by identity (`-0` never matches: JCS writes `0`).
    const canonical = String(value);
    if (token === canonical) return value;

    // N-4: JCS never writes a negative zero, so its text is refused in any spelling.
    const written = decomposeDecimal(token);
    if (written.coefficient === '') return written.negative ? throwJson('JSON_NOT_IJSON') : 0;

    // N-3: accept only spellings of the exact decimal that JCS writes for this binary64
    // value (Number::toString). Underflow, silent rounding and excess precision differ.
    if (!isSameDecimal(written, decomposeDecimal(canonical))) throwJson('JSON_NOT_IJSON');
    return value;
  }

  #parseString(): string {
    this.#offset += 1;
    let result = '';

    while (this.#offset < this.#source.length) {
      const character = this.#source[this.#offset];
      if (character === '"') {
        this.#offset += 1;
        assertIJsonString(result);
        return result;
      }
      if (character === '\\') {
        result += this.#parseEscape();
        continue;
      }
      if (character === undefined || character.charCodeAt(0) < 0x20) {
        throwJson('JSON_INVALID_SYNTAX');
      }
      result += character;
      this.#offset += 1;
    }

    return throwJson('JSON_INVALID_SYNTAX');
  }

  #parseEscape(): string {
    this.#offset += 1;
    const escaped = this.#source[this.#offset];
    this.#offset += 1;

    switch (escaped) {
      case '"':
      case '\\':
      case '/':
        return escaped;
      case 'b':
        return '\b';
      case 'f':
        return '\f';
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      case 'u':
        return this.#parseUnicodeEscape();
      default:
        return throwJson('JSON_INVALID_SYNTAX');
    }
  }

  #parseUnicodeEscape(): string {
    const first = this.#readHexCodeUnit();
    if (first >= 0xdc00 && first <= 0xdfff) throwJson('JSON_NOT_IJSON');
    if (first < 0xd800 || first > 0xdbff) return String.fromCharCode(first);

    if (this.#source.slice(this.#offset, this.#offset + 2) !== '\\u') {
      throwJson('JSON_NOT_IJSON');
    }
    this.#offset += 2;
    const second = this.#readHexCodeUnit();
    if (second < 0xdc00 || second > 0xdfff) throwJson('JSON_NOT_IJSON');
    return String.fromCharCode(first, second);
  }

  #readHexCodeUnit(): number {
    const token = this.#source.slice(this.#offset, this.#offset + 4);
    if (!/^[0-9a-fA-F]{4}$/.test(token)) throwJson('JSON_INVALID_SYNTAX');
    this.#offset += 4;
    return Number.parseInt(token, 16);
  }

  #parseArray(depth: number): readonly JsonValue[] {
    this.#assertDepth(depth);
    this.#offset += 1;
    this.#skipWhitespace();
    const result: JsonValue[] = [];
    if (this.#source[this.#offset] === ']') {
      this.#offset += 1;
      return Object.freeze(result);
    }

    while (true) {
      result.push(this.#parseValue(depth));
      this.#skipWhitespace();
      const separator = this.#source[this.#offset];
      this.#offset += 1;
      if (separator === ']') return Object.freeze(result);
      if (separator !== ',') throwJson('JSON_INVALID_SYNTAX');
      this.#skipWhitespace();
    }
  }

  #parseObject(depth: number): JsonObject {
    this.#assertDepth(depth);
    this.#offset += 1;
    this.#skipWhitespace();
    const result: Record<string, JsonValue> = {};
    const names = new Set<string>();
    if (this.#source[this.#offset] === '}') {
      this.#offset += 1;
      return Object.freeze(result);
    }

    while (true) {
      if (this.#source[this.#offset] !== '"') throwJson('JSON_INVALID_SYNTAX');
      const name = this.#parseString();
      if (names.has(name)) throwJson('JSON_DUPLICATE_PROPERTY');
      names.add(name);
      this.#skipWhitespace();
      if (this.#source[this.#offset] !== ':') throwJson('JSON_INVALID_SYNTAX');
      this.#offset += 1;
      this.#skipWhitespace();
      defineJsonProperty(result, name, this.#parseValue(depth));
      this.#skipWhitespace();
      const separator = this.#source[this.#offset];
      this.#offset += 1;
      if (separator === '}') return Object.freeze(result);
      if (separator !== ',') throwJson('JSON_INVALID_SYNTAX');
      this.#skipWhitespace();
    }
  }

  #assertDepth(depth: number): void {
    if (depth > this.#maxDepth) throwJson('JSON_LIMIT_EXCEEDED');
  }

  #skipWhitespace(): void {
    while (true) {
      const character = this.#source[this.#offset];
      if (character !== ' ' && character !== '\t' && character !== '\n' && character !== '\r') {
        return;
      }
      this.#offset += 1;
    }
  }
}

interface CopyContext {
  readonly active: Set<object>;
  readonly maxDepth: number;
}

const copyIJsonValue = (input: unknown, depth: number, context: CopyContext): JsonValue => {
  if (input === null || typeof input === 'boolean') return input;
  if (typeof input === 'string') {
    assertIJsonString(input);
    return input;
  }
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) throwJson('JSON_NOT_IJSON');
    return input;
  }
  if (input === null || typeof input !== 'object') return throwJson('JSON_NOT_IJSON');

  const nextDepth = depth + 1;
  if (nextDepth > context.maxDepth) throwJson('JSON_LIMIT_EXCEEDED');
  if (context.active.has(input)) return throwJson('JSON_NOT_IJSON');
  context.active.add(input);

  try {
    if (Array.isArray(input)) {
      if (Object.getPrototypeOf(input) !== Array.prototype) return throwJson('JSON_NOT_IJSON');
      const keys = Reflect.ownKeys(input);
      const lengthDescriptor = Object.getOwnPropertyDescriptor(input, 'length');
      const length: unknown = lengthDescriptor?.value;
      if (
        typeof length !== 'number' ||
        !Number.isSafeInteger(length) ||
        length < 0 ||
        keys.length !== length + 1
      ) {
        return throwJson('JSON_NOT_IJSON');
      }

      const output: JsonValue[] = [];
      for (let index = 0; index < length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(input, String(index));
        if (descriptor === undefined || !descriptor.enumerable || !('value' in descriptor)) {
          return throwJson('JSON_NOT_IJSON');
        }
        const element: unknown = descriptor.value;
        output.push(copyIJsonValue(element, nextDepth, context));
      }
      return Object.freeze(output);
    }

    const prototype: unknown = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) {
      return throwJson('JSON_NOT_IJSON');
    }
    const output: Record<string, JsonValue> = {};
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== 'string') return throwJson('JSON_NOT_IJSON');
      assertIJsonString(key);
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (descriptor === undefined || !descriptor.enumerable || !('value' in descriptor)) {
        return throwJson('JSON_NOT_IJSON');
      }
      const propertyValue: unknown = descriptor.value;
      defineJsonProperty(output, key, copyIJsonValue(propertyValue, nextDepth, context));
    }
    return Object.freeze(output);
  } finally {
    context.active.delete(input);
  }
};

export const parseStrictJson = (input: Uint8Array, limits: JsonLimits): JsonValue => {
  if (!(input instanceof Uint8Array) || limits === null || typeof limits !== 'object') {
    throw new CryptoPrimitiveError('JSON_INVALID_SYNTAX');
  }
  const maxBytes = readPositiveLimit(limits, 'maxBytes');
  const maxDepth = readPositiveLimit(limits, 'maxDepth');
  if (input.byteLength > maxBytes) throwJson('JSON_LIMIT_EXCEEDED');
  // An own `byteLength` or `length` property can shadow the view's size; the copy cannot.
  const bytes = new Uint8Array(input);
  if (bytes.length > maxBytes) throwJson('JSON_LIMIT_EXCEEDED');
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    throw new CryptoPrimitiveError('JSON_INVALID_UTF8');
  }

  let source: string;
  try {
    source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new CryptoPrimitiveError('JSON_INVALID_UTF8');
  }

  try {
    return new StrictJsonParser(source, maxDepth).parse();
  } catch (error: unknown) {
    if (error instanceof CryptoPrimitiveError) throw error;
    if (error instanceof RangeError) throw new CryptoPrimitiveError('JSON_LIMIT_EXCEEDED');
    throw new CryptoPrimitiveError('JSON_INVALID_SYNTAX');
  }
};

export const assertIJsonValue = (
  input: unknown,
  limits: Pick<JsonLimits, 'maxDepth'>,
): JsonValue => {
  const maxDepth = readPositiveLimit(limits, 'maxDepth');
  try {
    return copyIJsonValue(input, 0, { active: new Set<object>(), maxDepth });
  } catch (error: unknown) {
    if (error instanceof CryptoPrimitiveError) throw error;
    if (error instanceof RangeError) throw new CryptoPrimitiveError('JSON_LIMIT_EXCEEDED');
    throw new CryptoPrimitiveError('JSON_NOT_IJSON');
  }
};

const compareUtf16 = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

const isJsonArray = (value: JsonValue): value is readonly JsonValue[] => Array.isArray(value);

const serializeJcs = (value: JsonValue): string => {
  if (value === null || typeof value === 'boolean' || typeof value === 'number') {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new CryptoPrimitiveError('JCS_INVALID_VALUE');
    return serialized;
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (isJsonArray(value)) return `[${value.map(serializeJcs).join(',')}]`;

  return `{${Object.keys(value)
    .sort(compareUtf16)
    .map((key) => `${JSON.stringify(key)}:${serializeJcs(value[key] as JsonValue)}`)
    .join(',')}}`;
};

export const canonicalizeJcs = (value: JsonValue): Uint8Array => {
  try {
    const copied = copyIJsonValue(value, 0, {
      active: new Set<object>(),
      maxDepth: Number.MAX_SAFE_INTEGER,
    });
    return new TextEncoder().encode(serializeJcs(copied));
  } catch {
    throw new CryptoPrimitiveError('JCS_INVALID_VALUE');
  }
};
