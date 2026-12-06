import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { verifyEd25519 } from '../packages/crypto-primitives/src/index';
import adversarial from './fixtures/ed25519/kil-adversarial.json';
import rfc8032 from './fixtures/ed25519/rfc8032.json';
import wycheproof from './fixtures/ed25519/wycheproof.json';

// E1.07-CRYPTO-P1-S6. libsodium-wrappers-sumo is a devDependency of the crypto package and
// an independent oracle only: KIL must agree with it on canonical valid signatures, and may
// refuse what plain libsodium accepts only for the documented prime-subgroup divergences.

interface HexVector {
  readonly publicKey: string;
  readonly message: string;
  readonly signature: string;
}

interface Bytes {
  readonly publicKey: Uint8Array;
  readonly message: Uint8Array;
  readonly signature: Uint8Array;
}

type SodiumVerdict = 'accept' | 'reject' | 'error';

interface SodiumOracle {
  readonly versionString: string;
  readonly verifyDetached: (signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array) => unknown;
  readonly isValidPoint: (point: Uint8Array) => unknown;
  readonly seedKeypair: (seed: Uint8Array) => unknown;
  readonly signDetached: (message: Uint8Array, privateKey: Uint8Array) => unknown;
}

const PACKAGE_MANIFEST = new URL('../packages/crypto-primitives/package.json', import.meta.url);
const requireFromPackage = createRequire(PACKAGE_MANIFEST);
const wrappersEntry = requireFromPackage.resolve('libsodium-wrappers-sumo');
const sumoEntry = createRequire(wrappersEntry).resolve('libsodium-sumo');

const publishedVersion = (entry: string): unknown => {
  const manifest: unknown = JSON.parse(
    readFileSync(path.resolve(path.dirname(entry), '..', '..', 'package.json'), 'utf8'),
  );
  return typeof manifest === 'object' && manifest !== null ? Reflect.get(manifest, 'version') : undefined;
};

const loadOracle = async (): Promise<SodiumOracle> => {
  const required: unknown = requireFromPackage('libsodium-wrappers-sumo');
  if (typeof required !== 'object' || required === null) throw new Error('libsodium did not load.');
  // The CommonJS build publishes the populated API on `default` (ES module interop).
  const interop: unknown = Reflect.get(required, 'default');
  const loaded = typeof interop === 'object' && interop !== null ? interop : required;
  await Reflect.get(loaded, 'ready');
  const method = (name: string): ((...args: unknown[]) => unknown) => {
    const candidate: unknown = Reflect.get(loaded, name);
    if (typeof candidate !== 'function') throw new Error(`libsodium lacks ${name}.`);
    return (...args: unknown[]): unknown => Reflect.apply(candidate, loaded, args);
  };
  const versionString: unknown = Reflect.get(loaded, 'SODIUM_VERSION_STRING');
  if (typeof versionString !== 'string') throw new Error('libsodium lacks a version string.');
  return {
    versionString,
    verifyDetached: method('crypto_sign_verify_detached'),
    isValidPoint: method('crypto_core_ed25519_is_valid_point'),
    seedKeypair: method('crypto_sign_seed_keypair'),
    signDetached: method('crypto_sign_detached'),
  };
};

// An oracle that fails to load fails every test of this file; it never turns into a pass.
const sodium = await loadOracle();

const fromHex = (value: string): Uint8Array => {
  if (!/^(?:[0-9a-f]{2})*$/u.test(value)) throw new Error('Fixture contains malformed hex.');
  return Uint8Array.from(Buffer.from(value, 'hex'));
};

const decode = (vector: HexVector): Bytes => ({
  publicKey: fromHex(vector.publicKey),
  message: fromHex(vector.message),
  signature: fromHex(vector.signature),
});

const LENGTH_ERROR = /^invalid (?:signature|publicKey) length$/u;

const sodiumVerdict = ({ publicKey, message, signature }: Bytes): SodiumVerdict => {
  try {
    const verdict = sodium.verifyDetached(signature, message, publicKey);
    if (typeof verdict !== 'boolean') throw new Error('libsodium returned a non-boolean verdict.');
    return verdict ? 'accept' : 'reject';
  } catch (error: unknown) {
    // Only the wrapper's own length checks count as a rejection; anything else fails the test.
    if (error instanceof Error && LENGTH_ERROR.test(error.message)) return 'error';
    throw error;
  }
};

const isValidPoint = (point: Uint8Array): boolean => {
  const verdict = sodium.isValidPoint(point);
  if (typeof verdict !== 'boolean') throw new Error('libsodium returned a non-boolean point check.');
  return verdict;
};

// CRYPTO-P1-P §4.7: validate A and R with is_valid_point before calling the detached verifier.
const sodiumStrict = (bytes: Bytes): boolean =>
  bytes.publicKey.length === 32 &&
  bytes.signature.length === 64 &&
  isValidPoint(bytes.publicKey) &&
  isValidPoint(bytes.signature.subarray(0, 32)) &&
  sodiumVerdict(bytes) === 'accept';

const kil = (bytes: Bytes): boolean => verifyEd25519(bytes);

// Wycheproof "acceptable" cases whose public key has a torsion component (mixed order):
// plain libsodium accepts them because its non-cofactored check passes, KIL refuses them.
const WYCHEPROOF_MIXED_ORDER_ACCEPTED_BY_LIBSODIUM = Array.from({ length: 21 }, (_, index) => 160 + index);

const ADVERSARIAL_DIVERGENCES = [
  'a-mixed-order-2-k-annihilates',
  'a-mixed-order-4-k-annihilates',
  'a-mixed-order-8-k-annihilates',
  'a-and-r-mixed-order-cancelling',
];

describe('Ed25519 differential against libsodium (E1.07-CRYPTO-P1-S6)', () => {
  it('[ED-D01] runs the pinned libsodium oracle', () => {
    expect(publishedVersion(wrappersEntry)).toBe('0.8.4');
    expect(publishedVersion(sumoEntry)).toBe('0.8.4');
    // 1.0.21 and later carry the CVE-2025-69277 fix to crypto_core_ed25519_is_valid_point.
    expect(sodium.versionString).toBe('1.0.22');
  });

  it('[ED-D02] the oracle point check rejects identity, small and mixed order (CVE-2025-69277)', () => {
    expect(adversarial.torsion.map(({ order }) => order)).toEqual([1, 8, 4, 8, 2, 8, 4, 8]);
    for (const { encoding } of adversarial.torsion) {
      expect(isValidPoint(fromHex(encoding)), encoding).toBe(false);
    }
    expect(adversarial.mixedOrderPoints).toHaveLength(7);
    for (const { encoding } of adversarial.mixedOrderPoints) {
      expect(isValidPoint(fromHex(encoding)), encoding).toBe(false);
    }
    expect(isValidPoint(fromHex(adversarial.primeOrderPoint))).toBe(true);
    expect(isValidPoint(fromHex('58' + '66'.repeat(31)))).toBe(true);
  });

  it.each(rfc8032)('[ED-D03] RFC 8032 $id: KIL, libsodium and strict libsodium agree', (vector) => {
    const bytes = decode(vector);
    expect(kil(bytes)).toBe(vector.expected);
    expect(sodiumStrict(bytes)).toBe(vector.expected);
    expect(sodiumVerdict(bytes)).toBe(vector.expected ? 'accept' : 'reject');
  });

  it.each(wycheproof)('[ED-D04] Wycheproof $id $result', (vector) => {
    const bytes = decode(vector);
    const expected = vector.result === 'valid';
    const raw = sodiumVerdict(bytes);
    expect(kil(bytes)).toBe(expected);
    expect(sodiumStrict(bytes)).toBe(expected);
    if (WYCHEPROOF_MIXED_ORDER_ACCEPTED_BY_LIBSODIUM.includes(vector.id)) {
      // Documented divergence: libsodium accepts, KIL refuses A outside the prime-order subgroup.
      expect(vector.result).toBe('acceptable');
      expect(raw).toBe('accept');
      expect(isValidPoint(bytes.publicKey)).toBe(false);
    } else {
      expect(raw === 'accept').toBe(expected);
    }
  });

  it('[ED-D05] limits Wycheproof divergences to the mixed-order keys', () => {
    const divergent = wycheproof
      .filter((vector) => {
        const bytes = decode(vector);
        return sodiumVerdict(bytes) === 'accept' && !kil(bytes);
      })
      .map(({ id }) => id);
    expect(divergent).toEqual(WYCHEPROOF_MIXED_ORDER_ACCEPTED_BY_LIBSODIUM);
  });

  it.each(adversarial.cases)('[ED-D06] adversarial $id', (vector) => {
    const bytes = decode(vector);
    const raw = sodiumVerdict(bytes);
    expect(kil(bytes)).toBe(vector.expected.kil);
    expect(raw).toBe(vector.expected.libsodium);
    expect(sodiumStrict(bytes)).toBe(vector.expected.libsodiumStrict);
    // KIL never accepts what libsodium refuses.
    if (vector.expected.kil) expect(raw).toBe('accept');
    if (vector.divergence !== null) {
      expect(raw).toBe('accept');
      expect(vector.equationHolds).toBe(true);
      expect(isValidPoint(bytes.publicKey)).toBe(false);
    }
  });

  it('[ED-D07] lists exactly the documented adversarial divergences', () => {
    const divergent = adversarial.cases.filter((vector) => {
      const bytes = decode(vector);
      return sodiumVerdict(bytes) === 'accept' && !kil(bytes);
    });
    expect(divergent.map(({ id }) => id)).toEqual(ADVERSARIAL_DIVERGENCES);
    expect(adversarial.cases.filter(({ divergence }) => divergence !== null).map(({ id }) => id)).toEqual(
      ADVERSARIAL_DIVERGENCES,
    );
    const cancelling = adversarial.cases.find(({ id }) => id === 'a-and-r-mixed-order-cancelling');
    if (cancelling === undefined) throw new Error('Missing the mixed A and R vector.');
    // R also lies outside the prime-order subgroup; the R guard is the second refusal reason.
    expect(isValidPoint(decode(cancelling).signature.subarray(0, 32))).toBe(false);
  });

  it('[ED-D08] covers each guard with an equation-satisfying input', () => {
    const satisfied = new Set(
      adversarial.cases.filter(({ equationHolds }) => equationHolds).map(({ id }) => id),
    );
    for (const id of [
      's-plus-l',
      'a-identity-forgery',
      'a-small-order-8-t1',
      'a-mixed-order-8-k-annihilates',
      'r-identity-forgery',
      'a-and-r-mixed-order-cancelling',
    ]) {
      expect(satisfied.has(id), id).toBe(true);
    }
  });

  it('[ED-D09] agrees with libsodium on signatures it produced, with fixed seeds', () => {
    let checked = 0;
    for (let round = 0; round < 48; round += 1) {
      const digest = createHash('sha512').update(`KIL S6 differential round ${round}`).digest();
      const keypair = sodium.seedKeypair(Uint8Array.from(digest.subarray(0, 32)));
      const publicKey: unknown = typeof keypair === 'object' && keypair !== null ? Reflect.get(keypair, 'publicKey') : undefined;
      const privateKey: unknown = typeof keypair === 'object' && keypair !== null ? Reflect.get(keypair, 'privateKey') : undefined;
      if (!(publicKey instanceof Uint8Array) || !(privateKey instanceof Uint8Array)) throw new Error('No keypair.');
      const message = Uint8Array.from(createHash('sha512').update(digest).digest().subarray(0, round));
      const signature = sodium.signDetached(message, privateKey);
      if (!(signature instanceof Uint8Array)) throw new Error('No signature.');
      const bit = digest[32] ?? 0;
      const variants: readonly (readonly [string, Bytes, boolean])[] = [
        ['valid', { publicKey, message, signature }, true],
        ['signature bit', { publicKey, message, signature: flipBit(signature, bit % 512) }, false],
        ['public key bit', { publicKey: flipBit(publicKey, bit % 256), message, signature }, false],
        ...(message.length > 0
          ? [['message bit', { publicKey, message: flipBit(message, bit % (message.length * 8)), signature }, false] as const]
          : []),
      ];
      for (const [label, bytes, expected] of variants) {
        const name = `round ${round}, ${label}`;
        expect(kil(bytes), name).toBe(expected);
        expect(sodiumStrict(bytes), name).toBe(expected);
        expect(sodiumVerdict(bytes), name).toBe(expected ? 'accept' : 'reject');
        checked += 1;
      }
    }
    expect(checked).toBe(191);
  });
});

function flipBit(bytes: Uint8Array, bit: number): Uint8Array {
  const copy = Uint8Array.from(bytes);
  copy[bit >> 3] = (copy[bit >> 3] ?? 0) ^ (1 << (bit & 7));
  return copy;
}
