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
