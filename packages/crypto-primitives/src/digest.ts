import { createHash } from 'node:crypto';

import { encodeBase64Url } from './base64url.js';
import { CryptoPrimitiveError } from './errors.js';
import { assertIJsonValue, canonicalizeJcs } from './json.js';
import type { JsonObject, JsonValue } from './json.js';

const E1_PROFILE = 'kil/e1/v1';
const FACTOR_VERIFIER_DOMAIN = 'kil/factor-verifier/v1';
const NUL = new Uint8Array([0]);
const textEncoder = new TextEncoder();
const sha256Brand: unique symbol = Symbol('kil.sha256');

export type Sha256Digest = Uint8Array & { readonly [sha256Brand]: true };

export interface EncodedSha256Digest {
  readonly algorithm: 'sha-256';
  readonly value: string;
}

const digestError = (): never => {
  throw new CryptoPrimitiveError('DIGEST_INVALID');
};

const domainError = (): never => {
  throw new CryptoPrimitiveError('DOMAIN_INVALID');
};

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasOwn = (value: JsonObject, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

const encodeAscii = (value: string): Uint8Array => {
  if (value.length === 0) domainError();
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    const codeUnit = value.charCodeAt(index);
    if (codeUnit === 0 || codeUnit > 0x7f) domainError();
    bytes[index] = codeUnit;
  }
  return bytes;
};

const concatenate = (parts: readonly Uint8Array[]): Uint8Array => {
  let length = 0;
  for (const part of parts) length += part.length;

  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
};

const brandDigest = (bytes: Uint8Array): Sha256Digest => {
  Object.defineProperty(bytes, sha256Brand, {
    configurable: false,
    enumerable: false,
    value: true,
    writable: false,
  });
  return bytes as Sha256Digest;
};

const isBrandedDigest = (input: Uint8Array): boolean =>
  Object.getOwnPropertyDescriptor(input, sha256Brand)?.value === true;

const copyDomainValue = (input: JsonValue): JsonValue => {
  try {
    return assertIJsonValue(input, { maxDepth: Number.MAX_SAFE_INTEGER });
  } catch {
    return domainError();
  }
};

const canonicalizeDomainValue = (input: JsonValue): Uint8Array => {
  try {
    return canonicalizeJcs(input);
  } catch {
    return domainError();
  }
};

const assertEnvelopeSignature = (envelope: JsonObject): void => {
  const hasSignature = hasOwn(envelope, 'signature');
  const hasSignatures = hasOwn(envelope, 'signatures');
  if (hasSignature === hasSignatures || Object.keys(envelope).length !== 2) domainError();

  if (hasSignature) {
    const signature = envelope['signature'];
    // V01/V02 use an opaque string in place of a signature object.
    if (typeof signature !== 'string' && !isJsonObject(signature)) domainError();
    return;
  }

  const signatures = envelope['signatures'];
  if (
    !Array.isArray(signatures) ||
    signatures.length === 0 ||
    !signatures.every(isJsonObject)
  ) {
    domainError();
  }
};

const assertE1Header = (value: JsonObject, messageType?: string): void => {
  const actualMessageType = value['message_type'];
  if (value['profile'] !== E1_PROFILE) return domainError();
  if (typeof actualMessageType !== 'string') return domainError();
  encodeAscii(actualMessageType);
  if (messageType !== undefined && actualMessageType !== messageType) domainError();
};

export const sha256 = (input: Uint8Array): Sha256Digest => {
  try {
    if (!(input instanceof Uint8Array)) return digestError();
    const hashed = createHash('sha256').update(input).digest();
    return brandDigest(new Uint8Array(hashed));
  } catch (error: unknown) {
    if (error instanceof CryptoPrimitiveError) throw error;
    return digestError();
  }
};

export const encodeSha256Digest = (input: Sha256Digest): EncodedSha256Digest => {
  try {
    if (
      !(input instanceof Uint8Array) ||
      input.length !== 32 ||
      !isBrandedDigest(input)
    ) {
      return digestError();
    }
    return Object.freeze({ algorithm: 'sha-256', value: encodeBase64Url(input) });
  } catch (error: unknown) {
    if (error instanceof CryptoPrimitiveError) throw error;
    return digestError();
  }
};

export const digestSignedEnvelope = (input: JsonValue): Sha256Digest => {
  const envelope = copyDomainValue(input);
  if (!isJsonObject(envelope)) return domainError();

  const signed = envelope['signed'];
  if (signed === undefined || !isJsonObject(signed)) return domainError();
  assertE1Header(signed);
  assertEnvelopeSignature(envelope);
  return sha256(canonicalizeDomainValue(envelope));
};

export const digestTypedObject = (
  messageType: string,
  input: JsonValue,
): Sha256Digest => {
  if (typeof messageType !== 'string') return domainError();
  const messageTypeBytes = encodeAscii(messageType);
  const object = copyDomainValue(input);
  if (!isJsonObject(object)) return domainError();
  assertE1Header(object, messageType);

  return sha256(
    concatenate([
      messageTypeBytes,
      NUL,
      textEncoder.encode(E1_PROFILE),
      NUL,
      canonicalizeDomainValue(object),
    ]),
  );
};

export const digestFactorVerifier = (
  input: JsonValue,
  factor: Uint8Array,
): Sha256Digest => {
  const context = copyDomainValue(input);
  if (!isJsonObject(context) || !(factor instanceof Uint8Array)) return domainError();
  // An own `length` property can shadow the view's size; the copy cannot.
  const factorBytes = new Uint8Array(factor);
  if (factorBytes.length !== 32) return domainError();

  return sha256(
    concatenate([
      textEncoder.encode(FACTOR_VERIFIER_DOMAIN),
      NUL,
      textEncoder.encode(E1_PROFILE),
      NUL,
      canonicalizeDomainValue(context),
      NUL,
      factorBytes,
    ]),
  );
};
