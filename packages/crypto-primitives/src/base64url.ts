import { CryptoPrimitiveError } from './errors.js';

const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const assertByteInput = (input: Uint8Array): void => {
  if (!(input instanceof Uint8Array)) throw new CryptoPrimitiveError('BASE64URL_INVALID');
};

const decodeCharacter = (characterCode: number): number => {
  if (characterCode >= 65 && characterCode <= 90) return characterCode - 65;
  if (characterCode >= 97 && characterCode <= 122) return characterCode - 71;
  if (characterCode >= 48 && characterCode <= 57) return characterCode + 4;
  if (characterCode === 45) return 62;
  if (characterCode === 95) return 63;
  return -1;
};

const assertExpectedLength = (expectedBytes: number | undefined): void => {
  if (
    expectedBytes !== undefined &&
    (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0)
  ) {
    throw new CryptoPrimitiveError('BASE64URL_LENGTH_MISMATCH');
  }
};

export const encodeBase64Url = (input: Uint8Array): string => {
  assertByteInput(input);

  let encoded = '';
  let offset = 0;
  while (offset + 3 <= input.length) {
    const first = input[offset];
    const second = input[offset + 1];
    const third = input[offset + 2];
    if (first === undefined || second === undefined || third === undefined) {
      throw new CryptoPrimitiveError('BASE64URL_INVALID');
    }

    encoded += BASE64URL_ALPHABET[first >>> 2];
    encoded += BASE64URL_ALPHABET[((first & 0x03) << 4) | (second >>> 4)];
    encoded += BASE64URL_ALPHABET[((second & 0x0f) << 2) | (third >>> 6)];
    encoded += BASE64URL_ALPHABET[third & 0x3f];
    offset += 3;
  }

  const remaining = input.length - offset;
  const first = input[offset];
  if (remaining === 1 && first !== undefined) {
    encoded += BASE64URL_ALPHABET[first >>> 2];
    encoded += BASE64URL_ALPHABET[(first & 0x03) << 4];
  } else if (remaining === 2 && first !== undefined) {
    const second = input[offset + 1];
    if (second === undefined) throw new CryptoPrimitiveError('BASE64URL_INVALID');
    encoded += BASE64URL_ALPHABET[first >>> 2];
    encoded += BASE64URL_ALPHABET[((first & 0x03) << 4) | (second >>> 4)];
    encoded += BASE64URL_ALPHABET[(second & 0x0f) << 2];
  }

  return encoded;
};

export const decodeBase64Url = (input: string, expectedBytes?: number): Uint8Array => {
  if (typeof input !== 'string') throw new CryptoPrimitiveError('BASE64URL_INVALID');
  assertExpectedLength(expectedBytes);

  if (input.length % 4 === 1) throw new CryptoPrimitiveError('BASE64URL_INVALID');

  const values = new Uint8Array(input.length);
  for (let index = 0; index < input.length; index += 1) {
    const value = decodeCharacter(input.charCodeAt(index));
    if (value < 0) throw new CryptoPrimitiveError('BASE64URL_INVALID');
    values[index] = value;
  }

  const remainder = input.length % 4;
  if (
    (remainder === 2 && (values[input.length - 1] ?? 0) % 16 !== 0) ||
    (remainder === 3 && (values[input.length - 1] ?? 0) % 4 !== 0)
  ) {
    throw new CryptoPrimitiveError('BASE64URL_NON_CANONICAL');
  }

  const decodedLength = Math.floor((input.length * 6) / 8);
  const decoded = new Uint8Array(decodedLength);
  let outputOffset = 0;

  for (let inputOffset = 0; inputOffset + 4 <= values.length; inputOffset += 4) {
    const first = values[inputOffset];
    const second = values[inputOffset + 1];
    const third = values[inputOffset + 2];
    const fourth = values[inputOffset + 3];
    if (first === undefined || second === undefined || third === undefined || fourth === undefined) {
      throw new CryptoPrimitiveError('BASE64URL_INVALID');
    }

    decoded[outputOffset] = (first << 2) | (second >>> 4);
    decoded[outputOffset + 1] = ((second & 0x0f) << 4) | (third >>> 2);
    decoded[outputOffset + 2] = ((third & 0x03) << 6) | fourth;
    outputOffset += 3;
  }

  const inputOffset = values.length - remainder;
  if (remainder === 2) {
    const first = values[inputOffset];
    const second = values[inputOffset + 1];
    if (first === undefined || second === undefined) {
      throw new CryptoPrimitiveError('BASE64URL_INVALID');
    }
    decoded[outputOffset] = (first << 2) | (second >>> 4);
  } else if (remainder === 3) {
    const first = values[inputOffset];
    const second = values[inputOffset + 1];
    const third = values[inputOffset + 2];
    if (first === undefined || second === undefined || third === undefined) {
      throw new CryptoPrimitiveError('BASE64URL_INVALID');
    }
    decoded[outputOffset] = (first << 2) | (second >>> 4);
    decoded[outputOffset + 1] = ((second & 0x0f) << 4) | (third >>> 2);
  }

  if (encodeBase64Url(decoded) !== input) {
    throw new CryptoPrimitiveError('BASE64URL_NON_CANONICAL');
  }
  if (expectedBytes !== undefined && decoded.length !== expectedBytes) {
    throw new CryptoPrimitiveError('BASE64URL_LENGTH_MISMATCH');
  }

  return decoded;
};
