// Generates kil-adversarial.json (E1.07-CRYPTO-P1-S6).
//
// Independent of @noble/curves, libsodium and the KIL package: BigInt arithmetic
// from RFC 8032 §5.1 and SHA-512 from node:crypto. The generator first reproduces
// the published RFC 8032 vectors kept in rfc8032.json, then writes literal bytes
// and expected verdicts. Keys come from fixed public labels and are test-only.
//
// Usage: node tests/fixtures/ed25519/kil-adversarial.generate.mjs [--check]
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { URL, fileURLToPath } from 'node:url';

const OUTPUT = fileURLToPath(new URL('./kil-adversarial.json', import.meta.url));
const RFC_FIXTURE = fileURLToPath(new URL('./rfc8032.json', import.meta.url));

// ---------------------------------------------------------------- field and group
const P = 2n ** 255n - 19n;
const L = 2n ** 252n + 27742317777372353535851937790883648493n;
const mod = (value, modulus = P) => ((value % modulus) + modulus) % modulus;
const power = (base, exponent, modulus = P) => {
  let result = 1n;
  let b = mod(base, modulus);
  let e = exponent;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus;
    b = (b * b) % modulus;
    e >>= 1n;
  }
  return result;
};
const invert = (value) => power(value, P - 2n);
const D = mod(-121665n * invert(121666n));
const SQRT_M1 = power(2n, (P - 1n) / 4n);

// Extended coordinates (X, Y, Z, T), complete addition for a = −1 (RFC 8032 §5.1.4).
const IDENTITY = Object.freeze([0n, 1n, 1n, 0n]);
const add = ([x1, y1, z1, t1], [x2, y2, z2, t2]) => {
  const a = mod((y1 - x1) * (y2 - x2));
  const b = mod((y1 + x1) * (y2 + x2));
  const c = mod(2n * D * t1 * t2);
  const d = mod(2n * z1 * z2);
  const e = b - a;
  const f = d - c;
  const g = d + c;
  const h = b + a;
  return [mod(e * f), mod(g * h), mod(f * g), mod(e * h)];
};
const negate = ([x, y, z, t]) => [mod(-x), y, z, mod(-t)];
const multiply = (scalar, point) => {
  let result = IDENTITY;
  let addend = point;
  let k = scalar;
  while (k > 0n) {
    if (k & 1n) result = add(result, addend);
    addend = add(addend, addend);
    k >>= 1n;
  }
  return result;
};
const equals = ([x1, y1, z1], [x2, y2, z2]) =>
  mod(x1 * z2 - x2 * z1) === 0n && mod(y1 * z2 - y2 * z1) === 0n;
const isIdentity = (point) => equals(point, IDENTITY);
const affine = ([x, y, z]) => {
  const zInverse = invert(z);
  return [mod(x * zInverse), mod(y * zInverse)];
};

const littleEndian = (bytes) =>
  [...bytes].reduceRight((value, byte) => (value << 8n) | BigInt(byte), 0n);
const toLittleEndian = (value, length = 32) => {
  const bytes = new Uint8Array(length);
  let v = value;
  for (let index = 0; index < length; index += 1) {
    bytes[index] = Number(v & 0xffn);
    v >>= 8n;
  }
  if (v !== 0n) throw new Error('Scalar does not fit.');
  return bytes;
};
const encode = (point) => {
  const [x, y] = affine(point);
  const bytes = toLittleEndian(y);
  if (x & 1n) bytes[31] |= 0x80;
  return bytes;
};
const fromAffine = (x, y) => [x, y, 1n, mod(x * y)];

// RFC 8032 §5.1.3. `strict` follows the RFC (y < p, no x = 0 with sign 1);
// the lax form reduces y modulo p, as a permissive decoder would.
const decode = (bytes, strict) => {
  if (bytes.length !== 32) return null;
  const sign = bytes[31] >> 7;
  const copy = Uint8Array.from(bytes);
  copy[31] &= 0x7f;
  let y = littleEndian(copy);
  if (y >= P) {
    if (strict) return null;
    y -= P;
  }
  const u = mod(y * y - 1n);
  const v = mod(D * y * y + 1n);
  let x = mod(u * power(v, 3n) * power(u * power(v, 7n), (P - 5n) / 8n));
  const check = mod(v * x * x);
  if (check === mod(-u)) x = mod(x * SQRT_M1);
  else if (check !== u) return null;
  if (x === 0n && sign === 1 && strict) return null;
  if (Number(x & 1n) !== sign) x = mod(-x);
  return fromAffine(x, y);
};

const BASE = decode(
  Buffer.from('5866666666666666666666666666666666666666666666666666666666666666', 'hex'),
  true,
);
const isTorsionFree = (point) => isIdentity(multiply(L, point));
const torsionOrder = (point) => {
  const torsion = multiply(L, point); // [L]P keeps exactly the torsion component, up to a unit.
  for (const order of [1, 2, 4, 8]) {
    if (isIdentity(multiply(BigInt(order), torsion))) return order;
  }
  throw new Error('Point outside the curve group.');
};

// ---------------------------------------------------------------- hashing and signing
const sha512 = (...parts) => {
  const hash = createHash('sha512');
  for (const part of parts) hash.update(part);
  return new Uint8Array(hash.digest());
};
const sha256 = (text) => new Uint8Array(createHash('sha256').update(text, 'utf8').digest());
const utf8 = (text) => new Uint8Array(Buffer.from(text, 'utf8'));
const concat = (...parts) => new Uint8Array(Buffer.concat(parts.map((part) => Buffer.from(part))));
const hex = (bytes) => Buffer.from(bytes).toString('hex');
const fromHex = (text) => new Uint8Array(Buffer.from(text, 'hex'));

const dom2 = (phflag, context) =>
  concat(utf8('SigEd25519 no Ed25519 collisions'), [phflag, context.length], context);
const challenge = (prefix, rBytes, aBytes, message) =>
  mod(littleEndian(sha512(prefix, rBytes, aBytes, message)), L);

// RFC 8032 §5.1.6, with an optional dom2 prefix for Ed25519ctx/Ed25519ph.
const signFromSeed = (seed, message, variant = { kind: 'pure' }) => {
  const digest = sha512(seed);
  const head = digest.slice(0, 32);
  head[0] &= 248;
  head[31] &= 127;
  head[31] |= 64;
  const secret = littleEndian(head);
  const aBytes = encode(multiply(secret, BASE));
  let prefix = new Uint8Array(0);
  let signed = message;
  if (variant.kind === 'ctx') prefix = dom2(0, variant.context);
  if (variant.kind === 'ph') {
    prefix = dom2(1, variant.context);
    signed = sha512(message);
  }
  const nonce = mod(littleEndian(sha512(prefix, digest.slice(32), signed)), L);
  const rBytes = encode(multiply(nonce, BASE));
  const k = challenge(prefix, rBytes, aBytes, signed);
  const s = mod(nonce + k * secret, L);
  return { publicKey: aBytes, signature: concat(rBytes, toLittleEndian(s)), secret };
};

// ---------------------------------------------------------------- verdict models
// libsodium 1.0.22 _crypto_sign_ed25519_verify_detached (default build): blocklist
// of small-order encodings compared without the sign bit, canonical S and y(A),
// then byte comparison of encode([S]B − [k]A) with R.
const SMALL_ORDER_BLOCKLIST = [
  '0000000000000000000000000000000000000000000000000000000000000000',
  '0100000000000000000000000000000000000000000000000000000000000000',
  '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05',
  'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a',
  'ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
  'edffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
  'eeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
].map(fromHex);
const hasSmallOrderEncoding = (bytes) =>
  SMALL_ORDER_BLOCKLIST.some((entry) =>
    entry.every((byte, index) => (index === 31 ? bytes[index] & 0x7f : bytes[index]) === byte),
  );

const modelLibsodium = ({ publicKey, message, signature }) => {
  if (publicKey.length !== 32 || signature.length !== 64) return 'error';
  const rBytes = signature.subarray(0, 32);
  const s = littleEndian(signature.subarray(32));
  if (s >= L || hasSmallOrderEncoding(rBytes)) return 'reject';
  const yA = littleEndian(Uint8Array.from(publicKey, (byte, index) => (index === 31 ? byte & 0x7f : byte)));
  if (yA >= P || hasSmallOrderEncoding(publicKey)) return 'reject';
  const a = decode(publicKey, true);
  if (a === null) return 'reject';
  const k = challenge(new Uint8Array(0), rBytes, publicKey, message);
  const check = encode(add(multiply(s, BASE), negate(multiply(k, a))));
  return hex(check) === hex(rBytes) ? 'accept' : 'reject';
};

// libsodium crypto_core_ed25519_is_valid_point: canonical y, not blocklisted,
// on the curve and in the prime-order subgroup.
const modelIsValidPoint = (bytes) => {
  const point = decode(bytes, true);
  return point !== null && !hasSmallOrderEncoding(bytes) && isTorsionFree(point);
};

// KIL strict profile, CRYPTO-P1-P §4.7.
const modelKil = ({ publicKey, message, signature }) => {
  if (publicKey.length !== 32 || signature.length !== 64) return false;
  const rBytes = signature.subarray(0, 32);
  const s = littleEndian(signature.subarray(32));
  if (s >= L) return false;
  const a = decode(publicKey, true);
  const r = decode(rBytes, true);
  if (a === null || r === null) return false;
  if (hex(encode(a)) !== hex(publicKey) || hex(encode(r)) !== hex(rBytes)) return false;
  if (isIdentity(a) || isIdentity(r) || !isTorsionFree(a) || !isTorsionFree(r)) return false;
  const k = challenge(new Uint8Array(0), rBytes, publicKey, message);
  return equals(multiply(s, BASE), add(r, multiply(k, a)));
};

// The direct and the cofactored ([8]-multiplied) equations over leniently decoded
// points with S reduced modulo L, ignoring every guard.
const equations = ({ publicKey, message, signature }) => {
  if (publicKey.length !== 32 || signature.length !== 64) return { direct: false, cofactored: false };
  const a = decode(publicKey, false);
  const r = decode(signature.subarray(0, 32), false);
  if (a === null || r === null) return { direct: false, cofactored: false };
  const s = mod(littleEndian(signature.subarray(32)), L);
  const k = challenge(new Uint8Array(0), signature.subarray(0, 32), publicKey, message);
  const difference = add(multiply(s, BASE), negate(add(r, multiply(k, a))));
  return { direct: isIdentity(difference), cofactored: isIdentity(multiply(8n, difference)) };
};

// ---------------------------------------------------------------- self-check
const RFC_SEEDS = [
  '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60',
  '4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb',
  'c5aa8df43f9f837bedb7442f31dcb7b166d38535076f094b85ce3a2e0b4458f7',
  'f5e5767cf153319517630f226876b86c8160cc583bc013744c6bf255f5cc0ee5',
  '0305334e381af78f141cb666f6199f57bc3495335a256a95bd2a55bf546663f6',
  'ab9c2853ce297ddab85c993b3ae14bcad39b2c682beabc27d6d4eb20711d6560',
  '833fe62409237b9d62ec77587520911e9a759cec1d19755b7da901b96dca3d42',
];
const RFC_VARIANTS = {
  '7.1 TEST 1': { kind: 'pure' },
  '7.1 TEST 2': { kind: 'pure' },
  '7.1 TEST 3': { kind: 'pure' },
  '7.1 TEST 1024': { kind: 'pure' },
  '7.1 TEST SHA(abc)': { kind: 'pure' },
  '7.2 foo': { kind: 'ctx', context: utf8('foo') },
  '7.2 bar': { kind: 'ctx', context: utf8('bar') },
  '7.2 foo2': { kind: 'ctx', context: utf8('foo') },
  '7.2 foo3': { kind: 'ctx', context: utf8('foo') },
  '7.3 TEST abc': { kind: 'ph', context: new Uint8Array(0) },
};
const selfCheck = () => {
  const published = JSON.parse(readFileSync(RFC_FIXTURE, 'utf8'));
  const keys = new Map(RFC_SEEDS.map((seed) => [hex(signFromSeed(fromHex(seed), new Uint8Array(0)).publicKey), seed]));
  let reproduced = 0;
  for (const vector of published) {
    const seed = keys.get(vector.publicKey);
    const variant = RFC_VARIANTS[vector.id];
    if (seed === undefined || variant === undefined) continue;
    const signed = signFromSeed(fromHex(seed), fromHex(vector.message), variant);
    if (hex(signed.signature) !== vector.signature) {
      throw new Error(`Self-check failed for RFC 8032 ${vector.id}.`);
    }
    if (modelKil({ ...decodeVector(vector) }) !== vector.expected) {
      throw new Error(`Strict model disagrees with RFC 8032 ${vector.id}.`);
    }
    reproduced += 1;
  }
  if (reproduced !== published.length) {
    throw new Error(`Only ${reproduced} of ${published.length} RFC 8032 vectors reproduced.`);
  }
  return reproduced;
};
const decodeVector = ({ publicKey, message, signature }) => ({
  publicKey: fromHex(publicKey),
  message: fromHex(message),
  signature: fromHex(signature),
});

// ---------------------------------------------------------------- torsion points
const findOrderEight = () => {
  for (let y = 2n; ; y += 1n) {
    const candidate = decode(toLittleEndian(y), true);
    if (candidate === null) continue;
    const torsion = multiply(L, candidate);
    if (!isIdentity(multiply(4n, torsion))) return torsion;
  }
};
const T8 = findOrderEight();
const TORSION = Array.from({ length: 8 }, (_, index) => multiply(BigInt(index), T8));

// Points whose y < 19 admit a second encoding y + p. Prime-order points among them
// would be the only non-canonical encodings not already excluded by the other guards.
const nonCanonicalPrimeOrderCandidates = () => {
  const found = [];
  for (let y = 0n; y < 19n; y += 1n) {
    for (const sign of [0, 1]) {
      const bytes = toLittleEndian(y);
      bytes[31] |= sign << 7;
      const point = decode(bytes, true);
      if (point !== null && !isIdentity(point) && isTorsionFree(point)) found.push(hex(bytes));
    }
  }
  return found;
};

// ---------------------------------------------------------------- cases
const labelScalar = (label) => mod(littleEndian(sha512(utf8(`KIL S6 ${label}`))), L);
const seed = sha256('KIL E1.07-CRYPTO-P1-S6 adversarial key (test only)');
const baseMessage = utf8('KIL E1.07-CRYPTO-P1-S6 differential baseline');
const baseline = signFromSeed(seed, baseMessage);
const keyBytes = baseline.publicKey;
const secret = baseline.secret;
const sig = baseline.signature;
const rOf = (signature) => signature.subarray(0, 32);
const sOf = (signature) => littleEndian(signature.subarray(32));
const withS = (signature, s) => concat(rOf(signature), toLittleEndian(s));
const flip = (bytes, index, mask = 1) =>
  Uint8Array.from(bytes, (byte, position) => (position === index ? byte ^ mask : byte));

// Raw-scalar signature: S = r + k·a for chosen A = [a]B + T and R = [r]B + U.
const forge = ({ a, aTorsion = IDENTITY, r, rTorsion = IDENTITY, message }) => {
  const aBytes = encode(add(multiply(a, BASE), aTorsion));
  const rBytes = encode(add(multiply(r, BASE), rTorsion));
  const k = challenge(new Uint8Array(0), rBytes, aBytes, message);
  return { publicKey: aBytes, message, signature: concat(rBytes, toLittleEndian(mod(r + k * a, L))), k };
};
// Searches a message counter until k satisfies the predicate; bounded and deterministic.
const grind = (label, build, predicate) => {
  for (let counter = 0; counter < 4096; counter += 1) {
    const candidate = build(utf8(`${label} #${counter}`));
    if (predicate(candidate)) return candidate;
  }
  throw new Error(`No candidate for ${label}.`);
};

const cases = [];
const push = (id, category, description, vector, divergence = null) =>
  cases.push({ id, category, description, divergence, ...vector });

// Valid, canonical, prime-order.
push('valid-baseline', 'valid', 'Pure Ed25519 over the baseline message.', { publicKey: keyBytes, message: baseMessage, signature: sig });
for (const [id, message] of [
  ['valid-empty-message', new Uint8Array(0)],
  ['valid-one-byte-message', Uint8Array.of(0x4b)],
  ['valid-4096-byte-message', Uint8Array.from({ length: 4096 }, (_, index) => index % 251)],
  ['valid-pure-over-sha512-digest', sha512(baseMessage)],
]) {
  push(id, 'valid', 'Pure Ed25519 by the same test key.', { publicKey: keyBytes, message, signature: signFromSeed(seed, message).signature });
}

// Message and signature alterations.
for (const [id, message] of [
  ['message-first-bit-flipped', flip(baseMessage, 0)],
  ['message-last-bit-flipped', flip(baseMessage, baseMessage.length - 1, 0x80)],
  ['message-extra-zero-byte', concat(baseMessage, [0])],
  ['message-truncated-by-one', baseMessage.subarray(0, -1)],
  ['message-empty', new Uint8Array(0)],
]) {
  push(id, 'message', 'Baseline signature over altered message bytes.', { publicKey: keyBytes, message, signature: sig });
}
for (const [id, signature] of [
  ['signature-r-bit-flipped', flip(sig, 0)],
  ['signature-s-bit-flipped', flip(sig, 32)],
  ['signature-s-top-bit-set', flip(sig, 63, 0x80)],
  ['signature-r-and-s-swapped', concat(sig.subarray(32), sig.subarray(0, 32))],
  ['public-key-negated', null],
]) {
  if (signature === null) {
    push(id, 'signature', 'Baseline signature against −A (sign bit flipped).', { publicKey: flip(keyBytes, 31, 0x80), message: baseMessage, signature: sig });
  } else {
    push(id, 'signature', 'Baseline signature with altered bytes.', { publicKey: keyBytes, message: baseMessage, signature });
  }
}

// Length boundaries.
for (const [id, publicKey, signature] of [
  ['signature-empty', keyBytes, new Uint8Array(0)],
  ['signature-truncated-63', keyBytes, sig.subarray(0, 63)],
  ['signature-trailing-zero-65', keyBytes, concat(sig, [0])],
  ['signature-doubled-128', keyBytes, concat(sig, sig)],
  ['public-key-empty', new Uint8Array(0), sig],
  ['public-key-truncated-31', keyBytes.subarray(0, 31), sig],
  ['public-key-trailing-zero-33', concat(keyBytes, [0]), sig],
  ['public-key-doubled-64', concat(keyBytes, keyBytes), sig],
]) {
  push(id, 'length', 'Valid baseline bytes with a wrong field length.', { publicKey, message: baseMessage, signature });
}

// Scalar malleability: S + kL satisfies the equation after reduction.
const s0 = sOf(sig);
const maxMultiple = (2n ** 256n - 1n - s0) / L;
for (const [id, s, description] of [
  ['s-plus-l', s0 + L, 'S + L: equation holds modulo L.'],
  ['s-plus-2l', s0 + 2n * L, 'S + 2L: equation holds modulo L.'],
  ['s-plus-max-multiple-of-l', s0 + maxMultiple * L, `S + ${maxMultiple}L, the largest multiple below 2^256.`],
  ['s-equals-l', L, 'S = L.'],
  ['s-all-ones', 2n ** 256n - 1n, 'S = 2^256 − 1.'],
]) {
  push(id, 'scalar', description, { publicKey: keyBytes, message: baseMessage, signature: withS(sig, s) });
}

// Pure / ctx / ph confusion with the same key.
const ctxSignature = signFromSeed(seed, baseMessage, { kind: 'ctx', context: utf8('KIL') }).signature;
const emptyCtxSignature = signFromSeed(seed, baseMessage, { kind: 'ctx', context: new Uint8Array(0) }).signature;
const phSignature = signFromSeed(seed, baseMessage, { kind: 'ph', context: new Uint8Array(0) }).signature;
push('ctx-signature-as-pure', 'variant', 'Ed25519ctx (context "KIL") verified as pure over M.', { publicKey: keyBytes, message: baseMessage, signature: ctxSignature });
push('ctx-empty-context-as-pure', 'variant', 'dom2 with flag 0 and empty context verified as pure over M.', { publicKey: keyBytes, message: baseMessage, signature: emptyCtxSignature });
push('ph-signature-as-pure-message', 'variant', 'Ed25519ph verified as pure over M.', { publicKey: keyBytes, message: baseMessage, signature: phSignature });
push('ph-signature-as-pure-prehash', 'variant', 'Ed25519ph verified as pure over SHA-512(M).', { publicKey: keyBytes, message: sha512(baseMessage), signature: phSignature });

// Identity, small-order and malformed A with signatures that satisfy the equation.
const sFree = labelScalar('free scalar');
const freeR = encode(multiply(sFree, BASE));
const identityForgery = (publicKey) => ({ publicKey, message: baseMessage, signature: concat(freeR, toLittleEndian(sFree)) });
push('a-identity-forgery', 'a-point', 'A = identity, R = [S]B: equation holds for any message.', identityForgery(fromHex('01' + '00'.repeat(31))));
push('a-identity-y-p-plus-1', 'a-point', 'A = identity encoded with y = p + 1, R = [S]B.', identityForgery(fromHex('ee' + 'ff'.repeat(30) + '7f')));
push('a-identity-negative-zero', 'a-point', 'A = identity encoded with x = 0 and sign 1, R = [S]B.', identityForgery(fromHex('01' + '00'.repeat(30) + '80')));
for (let index = 1; index < 8; index += 1) {
  const order = torsionOrder(TORSION[index]);
  const aBytes = encode(TORSION[index]);
  const vector = grind(`small-order A ${index}`, (message) => {
    const k = challenge(new Uint8Array(0), freeR, aBytes, message);
    return { publicKey: aBytes, message, signature: concat(freeR, toLittleEndian(sFree)), k };
  }, ({ k }) => k % BigInt(order) === 0n);
  push(`a-small-order-${order}-t${index}`, 'a-point', `A = [${index}]T8 of order ${order}, R = [S]B, k ≡ 0 mod ${order}: equation holds.`, vector);
}
for (const [id, encoding, description] of [
  ['a-y-equals-p', 'ed' + 'ff'.repeat(30) + '7f', 'A with y = p (non-canonical y = 0).'],
  ['a-largest-encoding', 'ff'.repeat(32), 'A with every bit set (y ≥ p).'],
  ['a-off-curve-y-2', '02' + '00'.repeat(31), 'A with y = 2, not on the curve.'],
]) {
  push(id, 'a-point', description, { publicKey: fromHex(encoding), message: baseMessage, signature: sig });
}

// Mixed-order A: A = [a]B + T, accepted by a non-cofactored check iff [k]T = 0.
const aMixed = labelScalar('mixed key');
for (const index of [4, 2, 1]) {
  const order = torsionOrder(TORSION[index]);
  const vector = grind(`mixed A ${index}`, (message) =>
    forge({ a: aMixed, aTorsion: TORSION[index], r: labelScalar(`mixed nonce ${index}`), message }),
  ({ k }) => k % BigInt(order) === 0n);
  push(`a-mixed-order-${order}-k-annihilates`, 'a-mixed', `A = [a]B + [${index}]T8 (torsion order ${order}), k ≡ 0 mod ${order}: the non-cofactored equation holds.`, vector, 'A outside the prime-order subgroup');
}
push('a-mixed-order-8-k-odd', 'a-mixed', 'A = [a]B + T8, k odd: the non-cofactored equation fails.',
  grind('mixed A odd', (message) => forge({ a: aMixed, aTorsion: T8, r: labelScalar('mixed nonce odd'), message }), ({ k }) => k % 2n === 1n));

// R guards.
const rIdentity = fromHex('01' + '00'.repeat(31));
const kIdentity = challenge(new Uint8Array(0), rIdentity, keyBytes, baseMessage);
push('r-identity-forgery', 'r-point', 'R = identity, S = k·a: the equation [S]B = [k]A holds.', { publicKey: keyBytes, message: baseMessage, signature: concat(rIdentity, toLittleEndian(mod(kIdentity * secret, L))) });
const rIdentityLong = fromHex('ee' + 'ff'.repeat(30) + '7f');
const kIdentityLong = challenge(new Uint8Array(0), rIdentityLong, keyBytes, baseMessage);
push('r-identity-y-p-plus-1', 'r-point', 'R = identity encoded with y = p + 1, S = k·a: equation holds after lax decoding.', { publicKey: keyBytes, message: baseMessage, signature: concat(rIdentityLong, toLittleEndian(mod(kIdentityLong * secret, L))) });
push('r-small-order-8', 'r-point', 'R = T8 of order 8 with the baseline S.', { publicKey: keyBytes, message: baseMessage, signature: concat(encode(T8), sig.subarray(32)) });
push('r-mixed-order-clean-a', 'r-point', 'R = [r]B + T8 with prime-order A: only a cofactored check would accept.',
  forge({ a: secret, r: labelScalar('mixed R nonce'), rTorsion: T8, message: baseMessage }));
push('r-off-curve-y-2', 'r-point', 'R with y = 2, not on the curve.', { publicKey: keyBytes, message: baseMessage, signature: concat(fromHex('02' + '00'.repeat(31)), sig.subarray(32)) });

// Mixed-order A and R whose torsion components cancel: R torsion = −[k]T8 ≠ 0.
push('a-and-r-mixed-order-cancelling', 'a-mixed', 'A = [a]B + T8 and R = [r]B + T8: k ≡ 7 mod 8 cancels the torsion, the non-cofactored equation holds.',
  grind('mixed A and R', (message) => forge({ a: aMixed, aTorsion: T8, r: labelScalar('mixed R and A nonce'), rTorsion: T8, message }), ({ k }) => k % 8n === 7n),
  'A and R outside the prime-order subgroup');

// ---------------------------------------------------------------- output
const reproduced = selfCheck();
const document = {
  description:
    'KIL adversarial Ed25519 vectors for E1.07-CRYPTO-P1-S6. Generated by kil-adversarial.generate.mjs with BigInt RFC 8032 arithmetic; test keys only.',
  rfc8032Reproduced: reproduced,
  nonCanonicalPrimeOrderCandidates: nonCanonicalPrimeOrderCandidates(),
  torsion: TORSION.map((point, index) => ({ multiple: index, order: torsionOrder(point), encoding: hex(encode(point)) })),
  primeOrderPoint: hex(encode(multiply(aMixed, BASE))),
  mixedOrderPoints: TORSION.slice(1).map((point, index) => ({
    torsionMultiple: index + 1,
    encoding: hex(encode(add(multiply(aMixed, BASE), point))),
  })),
  cases: cases.map(({ id, category, description, divergence, publicKey, message, signature }) => {
    const vector = { publicKey, message, signature };
    const libsodium = modelLibsodium(vector);
    const libsodiumStrict =
      publicKey.length === 32 && signature.length === 64 &&
      modelIsValidPoint(publicKey) && modelIsValidPoint(rOf(signature)) && libsodium === 'accept';
    const kil = modelKil(vector);
    if (kil !== libsodiumStrict) throw new Error(`Models disagree on ${id}.`);
    if ((libsodium === 'accept' && !kil) !== (divergence !== null)) {
      throw new Error(`Undocumented divergence status for ${id}.`);
    }
    const { direct, cofactored } = equations(vector);
    return {
      id,
      category,
      description,
      publicKey: hex(publicKey),
      message: hex(message),
      signature: hex(signature),
      equationHolds: direct,
      cofactoredEquationHolds: cofactored,
      expected: { kil, libsodium, libsodiumStrict },
      divergence,
    };
  }),
};
const text = `${JSON.stringify(document, null, 2)}\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUTPUT, 'utf8') !== text) throw new Error('kil-adversarial.json is out of date.');
  console.log(`kil-adversarial.json is current (${document.cases.length} cases).`);
} else {
  writeFileSync(OUTPUT, text);
  console.log(`Wrote ${document.cases.length} cases; RFC 8032 vectors reproduced: ${reproduced}.`);
}
