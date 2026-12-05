# Public Ed25519 verification vectors

- RFC 8032 §§7.1–7.3. The fixture retains public keys, messages and signatures
  from the five pure Ed25519 cases, four Ed25519ctx cases and one Ed25519ph
  case. The expected result is true for pure Ed25519 only. TEST SHA(abc)
  is a pure Ed25519 vector over a supplied 64-byte message. The fixture
  omits private seed bytes. Source SHA-256
  ed63657ff389301282b169b0abde9b5dd2c7e4d524fdfa5da6ff3094fc93c4c3.
  [Source text](https://www.rfc-editor.org/rfc/rfc8032.txt).
- Wycheproof commit a3d5d1423f2592d6646836a45a21a1b209da9f4d. The fixture
  flattens all 210 verification cases and retains the case ID, source flags,
  public key bytes, message bytes, signature bytes and source result. The
  strict profile expects 117 valid cases to pass and 64 invalid plus
  29 acceptable cases to fail. IDs 152–159 use small-order A (including
  identity) and 160–180 use mixed-order A. Source SHA-256
  ea80ffebac085e21cb9d3e903e7fa2b448d96702da5b31f061d0b83b430b74b3.
  [Source corpus](https://github.com/C2SP/wycheproof/blob/a3d5d1423f2592d6646836a45a21a1b209da9f4d/testvectors_v1/ed25519_test.json)
  · [Apache-2.0 licence](LICENSE-WYCHEPROOF.txt).

The boundary tests use the RFC 8032 field and group constants (§5.1).
They substitute each point encoding separately into A and R of RFC 8032
TEST 2, reusing the public key from Wycheproof 160 for the mixed-order
encoding. All those substitutions are expected to stop before SHA-512.
Scalar cases at or above L also stop before SHA-512. The scalar encodings
0 and L−1 are in range and reach verification, then fail the equation for
that fixture. These tests do not compute signatures.

## KIL adversarial vectors (S6)

`kil-adversarial.json` holds 55 literal cases written by
`kil-adversarial.generate.mjs`. The generator uses only BigInt arithmetic
from RFC 8032 §5.1 and SHA-512 from `node:crypto`. It does not use
`@noble/curves`, libsodium or the KIL package. Before it writes anything, it
re-signs all ten RFC 8032 cases in `rfc8032.json` (pure, ctx and ph) from
their published seeds. Keys come from fixed public labels and are for tests
only. `node tests/fixtures/ed25519/kil-adversarial.generate.mjs --check`
confirms that the committed file is current.

Each case keeps the bytes and the expected verdicts of three verifiers:

- KIL, under the strict profile of CRYPTO-P1-P §4.7.
- libsodium 1.0.22 `crypto_sign_verify_detached` in its default build.
  This check rejects blocklisted small-order encodings, S at or above L and
  y(A) at or above p, then compares `encode([S]B − [k]A)` with R.
- The same call after `crypto_core_ed25519_is_valid_point` has accepted
  both A and R.

The generator models all three and stops if the strict models disagree. It
also stops if a case where libsodium accepts and KIL refuses has no recorded
divergence. Two further fields show what the verdict would be without the
guards: `equationHolds` for the direct equation and
`cofactoredEquationHolds` for the cofactored one. Both use lenient decoding
and S reduced modulo L.

The cases cover message and signature changes, length boundaries, S + nL,
mixing up pure, ctx and ph signatures, identity and small-order A and R,
and mixed-order A, or A and R, chosen so that the equation holds. The file
also lists the eight torsion points and seven mixed-order points used to
check libsodium's point validation (CVE-2025-69277).
`nonCanonicalPrimeOrderCandidates` is empty: no prime-order point has
y < 19, so every non-canonical encoding y + p decodes to a torsion point.
