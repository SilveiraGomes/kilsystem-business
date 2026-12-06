import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  canonicalizeJcs,
  decodeBase64Url,
  digestFactorVerifier,
  digestSignedEnvelope,
  digestTypedObject,
  encodeSha256Digest,
  sha256,
  type JsonValue,
  type Sha256Digest,
} from '../packages/crypto-primitives/src/index';
import {
  CryptoPrimitiveError,
  type CryptoPrimitiveErrorCode,
} from '../packages/crypto-primitives/src/errors';

const utf8 = (value: string): Uint8Array => new TextEncoder().encode(value);
const encoded = (digest: Sha256Digest): string => encodeSha256Digest(digest).value;

const fromHex = (value: string): Uint8Array => {
  if (value.length % 2 !== 0) throw new Error('Invalid test hex.');
  const result = new Uint8Array(value.length / 2);
  for (let index = 0; index < result.length; index += 1) {
    result[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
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
  expect(error.message).not.toContain('kil/');
  expect(error.message).not.toContain('{');
};

const registrationEnvelope = {
  signed: {
    profile: 'kil/e1/v1',
    message_type: 'kil/factor-verifier-registration/v1',
    registration_id: 'reg-1',
    company_id: 'company-a',
    tenant_id: 'tenant-a',
    installation_id: 'install-a',
  },
  signature: 'synthetic-registration-signature',
} as const satisfies JsonValue;

const registrationDigest = 'gu5KEiCQhwDx0yx7T5xV9qmbh5Wdl2j6Jlz-0AF91H8';
const verificationProofEnvelope = {
  signed: {
    profile: 'kil/e1/v1',
    message_type: 'kil/factor-verification-proof/v1',
    company_id: 'company-a',
    tenant_id: 'tenant-a',
    installation_id: 'install-a',
    operation_id: 'op-a',
    verifier_registration_digest: registrationDigest,
  },
  signature: 'synthetic-proof-signature',
} as const satisfies JsonValue;

describe('SHA-256 bytes and canonical representation', () => {
  it.each([
    [
      '',
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    ],
    [
      'abc',
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    ],
    [
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    ],
  ])('[CP-H01] matches the published SHA-256 vector for %s', (input, expected) => {
    expect(sha256(utf8(input))).toEqual(fromHex(expected));
  });

  it('[CP-H02] hashes explicit bytes and returns independent new results', () => {
    const input = new Uint8Array([0, 1, 2, 255]);
    const original = new Uint8Array(input);
    const first = sha256(input);
    const second = sha256(input);

    input[0] = 1;
    first[0] = (first[0] ?? 0) ^ 1;
    expect(second).toEqual(sha256(original));
    expect(first).not.toEqual(second);
    expect(sha256(input)).not.toEqual(second);
  });

  it('[CP-H03] emits only the closed canonical digest object', () => {
    const result = encodeSha256Digest(sha256(utf8('abc')));
    expect(result).toEqual({
      algorithm: 'sha-256',
      value: 'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0',
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(decodeBase64Url(result.value, 32)).toEqual(sha256(utf8('abc')));
  });

  it('[CP-H04] rejects implicit strings and unbranded or wrong-sized digests', () => {
    expectPrimitiveError(() => Reflect.apply(sha256, undefined, ['abc']), 'DIGEST_INVALID');
    for (const invalid of [new Uint8Array(31), new Uint8Array(32), new Uint8Array(33)]) {
      expectPrimitiveError(
        () => Reflect.apply(encodeSha256Digest, undefined, [invalid]),
        'DIGEST_INVALID',
      );
    }
  });

  it('[CP-H05] keeps Base64url digest parsing strict and canonical', () => {
    expectPrimitiveError(
      () => decodeBase64Url('A'.repeat(42) + 'B', 32),
      'BASE64URL_NON_CANONICAL',
    );
    expectPrimitiveError(
      () => decodeBase64Url('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=', 32),
      'BASE64URL_INVALID',
    );
  });
});

describe('S, T and V domain separation', () => {
  it('[CP-D01] reproduces every fixed V01 vector', () => {
    const signedEnvelope = {
      signed: {
        profile: 'kil/e1/v1',
        message_type: 'kil/factor-verifier-registration/v1',
        registration_id: 'reg-1',
      },
      signature: 'AA',
    } as const satisfies JsonValue;
    const typedObject = {
      profile: 'kil/e1/v1',
      message_type: 'kil/factor-state/v1',
      company_id: 'company-a',
      tenant_id: 'tenant-a',
      installation_id: 'install-a',
      factor_sequence: '10',
    } as const satisfies JsonValue;
    const verifierContext = {
      purpose: 'ENTERPRISE_RECOVERY_FACTOR',
      company_id: 'company-a',
      tenant_id: 'tenant-a',
      installation_id: 'install-a',
      binding_id: 'binding-a',
      factor_sequence: '10',
      salt: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    } as const satisfies JsonValue;

    expect(encoded(digestSignedEnvelope(signedEnvelope))).toBe(
      'eYp-4BV6I16TEjnSPxRlNDjsHtyuT3o9iWbKCxbzdyo',
    );
    expect(encoded(digestTypedObject('kil/factor-state/v1', typedObject))).toBe(
      'utkTRTvm6dnLHIZ1wSxG8rfmXR2w86xPbW_UYYV7UXs',
    );
    expect(encoded(digestFactorVerifier(verifierContext, new Uint8Array(32).fill(7)))).toBe(
      'EVTgXyYHN7jzfDpXRPFiXaTjvGd-7dz6-_Y-UJuONy8',
    );
  });

  it('[CP-D02] reproduces the V02 envelopes and ordered evidence lists', () => {
    const proofDigest = 'I7B2I2yAay911cv72WvUB5dALheT_s9uHULfS45WLZ0';
    expect(encoded(digestSignedEnvelope(registrationEnvelope))).toBe(registrationDigest);
    expect(encoded(digestSignedEnvelope(verificationProofEnvelope))).toBe(proofDigest);

    const evidence = [
      {
        kind: 'SIGNED_ENVELOPE',
        message_type: 'kil/factor-verification-proof/v1',
        digest: proofDigest,
      },
      {
        kind: 'SIGNED_ENVELOPE',
        message_type: 'kil/factor-verifier-registration/v1',
        digest: registrationDigest,
      },
    ] as const satisfies JsonValue;
    const legacyEvidence = [
      evidence[0],
      { ...evidence[1], kind: 'factor-verifier-registration' },
    ] as const satisfies JsonValue;

    expect(encoded(sha256(canonicalizeJcs(evidence)))).toBe(
      'MR0P_qlJSMe3NPIcUy5l6HRNTqeoimlLtteWx-SO5gk',
    );
    expect(encoded(sha256(canonicalizeJcs(legacyEvidence)))).toBe(
      '3RMB6xnmevIhBsWVtvEJ05zAWTsrDip5HZ9ecQ1dYY4',
    );
  });

  it('[CP-D03] binds the complete message_type and fixed E1 profile in T', () => {
    const value = {
      profile: 'kil/e1/v1',
      message_type: 'kil/factor-state/v1',
      factor_sequence: '10',
    } as const satisfies JsonValue;
    const digest = digestTypedObject('kil/factor-state/v1', value);

    expectPrimitiveError(
      () => digestTypedObject('kil/factor-state', value),
      'DOMAIN_INVALID',
    );
    expectPrimitiveError(
      () => digestTypedObject('kil/factor-state/v2', value),
      'DOMAIN_INVALID',
    );
    expectPrimitiveError(
      () => digestTypedObject('kil/factor-state/v1\0suffix', value),
      'DOMAIN_INVALID',
    );
    expectPrimitiveError(
      () => digestTypedObject('kil/factor-staté/v1', value),
      'DOMAIN_INVALID',
    );
    expect(encoded(digest)).not.toBe(
      encoded(
        digestTypedObject('kil/factor-state/v2', {
          ...value,
          message_type: 'kil/factor-state/v2',
        }),
      ),
    );
  });

  it('[CP-D04] rejects incompatible S, T and V representations', () => {
    const signedOnly = registrationEnvelope.signed;
    const bothSignatureForms = {
      ...registrationEnvelope,
      signatures: ['synthetic-registration-signature'],
    } as const satisfies JsonValue;
    const typed = {
      profile: 'kil/e1/v1',
      message_type: 'kil/factor-state/v1',
    } as const satisfies JsonValue;

    const invalidEnvelopes: readonly JsonValue[] = [
      signedOnly,
      { signed: signedOnly },
      bothSignatureForms,
      typed,
      { ...registrationEnvelope, extra: true },
      { signed: signedOnly, signature: false },
      { signed: signedOnly, signatures: ['AA'] },
    ];
    for (const invalid of invalidEnvelopes) {
      expectPrimitiveError(() => digestSignedEnvelope(invalid), 'DOMAIN_INVALID');
    }
    expectPrimitiveError(
      () => digestTypedObject('kil/factor-state/v1', registrationEnvelope),
      'DOMAIN_INVALID',
    );
    for (const invalid of [null, [], 'context']) {
      expectPrimitiveError(
        () => Reflect.apply(digestFactorVerifier, undefined, [invalid, new Uint8Array(32)]),
        'DOMAIN_INVALID',
      );
    }
    // S6: own `length` properties cannot make a 31- or 33-byte factor pass as 32 bytes.
    const shadowed = [new Uint8Array(31), new Uint8Array(33)].map((bytes) =>
      Object.defineProperty(bytes, 'length', { value: 32 }),
    );
    for (const factor of [new Uint8Array(31), new Uint8Array(33), 'factor', ...shadowed]) {
      expectPrimitiveError(
        () => Reflect.apply(digestFactorVerifier, undefined, [{ scope: 'a' }, factor]),
        'DOMAIN_INVALID',
      );
    }
  });

  it('[CP-D07] hashes E1 signature objects and co-signatures as opaque JSON', () => {
    const signed = registrationEnvelope.signed;
    const signature = { algorithm: 'ed25519', key_id: 'issuer', value: 'AA' };
    const envelope = { signed, signature };
    const coSigned = {
      signed,
      signatures: [
        { ...signature, role: 'first' },
        { ...signature, key_id: 'reviewer', role: 'second' },
      ],
    };

    for (const value of [envelope, coSigned]) {
      expect(digestSignedEnvelope(value)).toEqual(sha256(canonicalizeJcs(value)));
    }
    expect(digestSignedEnvelope({ ...coSigned, signatures: [...coSigned.signatures].reverse() }))
      .not.toEqual(digestSignedEnvelope(coSigned));
  });

  it('[CP-D05] detects deliberate domain, separator, byte and projection mutations', () => {
    const type = 'kil/factor-state/v1';
    const object = {
      profile: 'kil/e1/v1',
      message_type: type,
      factor_sequence: '10',
    } as const satisfies JsonValue;
    const expectedT = digestTypedObject(type, object);
    const canonical = canonicalizeJcs(object);
    const independentHash = (parts: readonly Uint8Array[]): Uint8Array => {
      const hash = createHash('sha256');
      for (const part of parts) hash.update(part);
      return new Uint8Array(hash.digest());
    };
    const nul = new Uint8Array([0]);

    expect(independentHash([utf8(type), nul, utf8('kil/e1/v1'), nul, canonical])).toEqual(
      expectedT,
    );
    expect(independentHash([utf8(type), utf8('kil/e1/v1'), nul, canonical])).not.toEqual(
      expectedT,
    );
    expect(independentHash([utf8(type), nul, utf8('kil/e1/v2'), nul, canonical])).not.toEqual(
      expectedT,
    );

    const changed = new Uint8Array(canonical);
    changed[changed.length - 1] = (changed[changed.length - 1] ?? 0) ^ 1;
    expect(independentHash([utf8(type), nul, utf8('kil/e1/v1'), nul, changed])).not.toEqual(
      expectedT,
    );
    expect(digestSignedEnvelope(registrationEnvelope)).not.toEqual(
      sha256(canonicalizeJcs(registrationEnvelope.signed)),
    );

    const verifierContext = { scope: 'tenant-a/install-a', sequence: '10' } as const;
    const factor = new Uint8Array(32).fill(7);
    const expectedV = digestFactorVerifier(verifierContext, factor);
    const canonicalContext = canonicalizeJcs(verifierContext);
    expect(
      independentHash([
        utf8('kil/factor-verifier/v2'),
        nul,
        utf8('kil/e1/v1'),
        nul,
        canonicalContext,
        nul,
        factor,
      ]),
    ).not.toEqual(expectedV);
    expect(
      independentHash([
        utf8('kil/factor-verifier/v1'),
        nul,
        utf8('kil/e1/v1'),
        nul,
        canonicalContext,
        factor,
      ]),
    ).not.toEqual(expectedV);
    const changedFactor = new Uint8Array(factor);
    changedFactor[0] = (changedFactor[0] ?? 0) ^ 1;
    expect(digestFactorVerifier(verifierContext, changedFactor)).not.toEqual(expectedV);
  });

  it('[CP-D06] is stable across property insertion order without merging domains', () => {
    const first = {
      profile: 'kil/e1/v1',
      message_type: 'kil/example/v1',
      z: 1,
      a: 2,
    } as const satisfies JsonValue;
    const second = {
      a: 2,
      z: 1,
      message_type: 'kil/example/v1',
      profile: 'kil/e1/v1',
    } as const satisfies JsonValue;
    expect(digestTypedObject('kil/example/v1', first)).toEqual(
      digestTypedObject('kil/example/v1', second),
    );
    expect(digestTypedObject('kil/example/v1', first)).not.toEqual(
      digestFactorVerifier(first, new Uint8Array(32)),
    );
  });
});

// E1.07-CRYPTO-P1-T (PD-106): RV-04 of the independent P1-M review.
describe('P1-T S and T header and signature-form rejections', () => {
  type JsonRecord = Readonly<Record<string, JsonValue>>;
  const typedType = 'kil/factor-state/v1';
  const typedObject: JsonRecord = {
    profile: 'kil/e1/v1',
    message_type: typedType,
    factor_sequence: '10',
  };
  const signed: JsonRecord = registrationEnvelope.signed;
  const signatureObject = { algorithm: 'ed25519', key_id: 'issuer', value: 'AA' } as const;

  const without = (value: JsonRecord, key: string): JsonRecord =>
    Object.fromEntries(Object.entries(value).filter(([name]) => name !== key));
  const envelopes = (header: JsonRecord): readonly JsonValue[] => [
    { signed: header, signature: 'synthetic-signature' },
    { signed: header, signature: signatureObject },
    { signed: header, signatures: [signatureObject] },
  ];

  const invalidProfiles: readonly (readonly [string, (value: JsonRecord) => JsonRecord])[] = [
    ['missing', (value) => without(value, 'profile')],
    ['next version', (value) => ({ ...value, profile: 'kil/e1/v2' })],
    ['upper case', (value) => ({ ...value, profile: 'KIL/E1/V1' })],
    ['trailing space', (value) => ({ ...value, profile: 'kil/e1/v1 ' })],
    ['trailing NUL', (value) => ({ ...value, profile: 'kil/e1/v1\0' })],
    ['empty', (value) => ({ ...value, profile: '' })],
    ['number', (value) => ({ ...value, profile: 1 })],
    ['null', (value) => ({ ...value, profile: null })],
    ['object', (value) => ({ ...value, profile: { value: 'kil/e1/v1' } })],
  ];

  it('[P1T-D01] accepts the unchanged S and T controls', () => {
    expect(encoded(digestTypedObject(typedType, typedObject))).toBe(
      encoded(digestTypedObject(typedType, { ...typedObject })),
    );
    for (const envelope of envelopes(signed)) {
      expect(digestSignedEnvelope(envelope)).toEqual(sha256(canonicalizeJcs(envelope)));
    }
  });

  it.each(invalidProfiles)('[P1T-D02] rejects a %s profile in T and S', (_label, change) => {
    expectPrimitiveError(() => digestTypedObject(typedType, change(typedObject)), 'DOMAIN_INVALID');
    for (const envelope of envelopes(change(signed))) {
      expectPrimitiveError(() => digestSignedEnvelope(envelope), 'DOMAIN_INVALID');
    }
  });

  const invalidObjectMessageTypes: readonly (readonly [string, JsonValue | undefined])[] = [
    ['missing', undefined],
    ['number', 1],
    ['boolean', true],
    ['null', null],
    ['array', ['kil/factor-state/v1']],
    ['object', { value: 'kil/factor-state/v1' }],
    ['empty', ''],
    ['NUL inside', 'kil/factor\0state/v1'],
    ['NUL at the end', 'kil/factor-state/v1\0'],
    ['Latin-1', 'kil/factor-staté/v1'],
    ['BMP non-ASCII', 'kil/factor-state/v1€'],
    ['astral', 'kil/factor-state/v1\u{1f600}'],
    ['first non-ASCII (U+0080)', 'kil/factor-state/v1\u0080'],
  ];

  it.each(invalidObjectMessageTypes)(
    '[P1T-D03] rejects a %s message_type in the S signed header',
    (_label, messageType) => {
      const header =
        messageType === undefined
          ? without(signed, 'message_type')
          : { ...signed, message_type: messageType };
      for (const envelope of envelopes(header)) {
        expectPrimitiveError(() => digestSignedEnvelope(envelope), 'DOMAIN_INVALID');
      }
    },
  );

  it.each(invalidObjectMessageTypes)(
    '[P1T-D04] rejects a %s message_type in the T object',
    (_label, messageType) => {
      const object =
        messageType === undefined
          ? without(typedObject, 'message_type')
          : { ...typedObject, message_type: messageType };
      expectPrimitiveError(() => digestTypedObject(typedType, object), 'DOMAIN_INVALID');
      if (typeof messageType === 'string') {
        // Parameter and object agree, so only the ASCII and NUL rules can reject.
        expectPrimitiveError(() => digestTypedObject(messageType, object), 'DOMAIN_INVALID');
      }
    },
  );

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['number', 1],
    ['boolean', true],
    ['array', [typedType]],
    ['object', { value: typedType }],
  ] as const)(
    '[P1T-D05] rejects a T message_type parameter that is a %s',
    (_label, messageType) => {
      expectPrimitiveError(
        () => Reflect.apply(digestTypedObject, undefined, [messageType, typedObject]),
        'DOMAIN_INVALID',
      );
    },
  );

  it.each([
    ['another type', 'kil/factor-state/v1', 'kil/factor-verifier-registration/v1'],
    ['another version', 'kil/factor-state/v1', 'kil/factor-state/v2'],
    ['upper case', 'kil/factor-state/v1', 'KIL/FACTOR-STATE/V1'],
    ['trailing space', 'kil/factor-state/v1', 'kil/factor-state/v1 '],
    ['prefix', 'kil/factor-state/v1', 'kil/factor-state'],
  ])('[P1T-D06] rejects a T parameter and object message_type that differ by %s', (_label, left, right) => {
    expectPrimitiveError(
      () => digestTypedObject(left, { ...typedObject, message_type: right }),
      'DOMAIN_INVALID',
    );
    expectPrimitiveError(
      () => digestTypedObject(right, { ...typedObject, message_type: left }),
      'DOMAIN_INVALID',
    );
  });

  it('[P1T-D07] rejects an empty signatures list and accepts a one-member list', () => {
    expectPrimitiveError(
      () => digestSignedEnvelope({ signed, signatures: [] }),
      'DOMAIN_INVALID',
    );
    const single = { signed, signatures: [signatureObject] };
    expect(digestSignedEnvelope(single)).toEqual(sha256(canonicalizeJcs(single)));
  });
});
