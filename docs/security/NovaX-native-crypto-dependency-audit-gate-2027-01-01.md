# NovaX native cryptography dependency audit gate — 2027-01-01

Status: **candidate review only; no cryptographic dependency approved for production integration.**

## Shamir candidate: vsss-rs 6.0.1

- Source: https://github.com/mikelodder7/vsss-rs
- Published crate/docs: https://crates.io/crates/vsss-rs/6.0.1
- Current documented release reviewed: 6.0.1.
- Scope described by upstream: Shamir secret sharing, plus Feldman and Pedersen verifiable secret sharing; byte-oriented GF(256) is available.
- Upstream README says LIT Protocol and Turnkey funded security audits.
- **Audit evidence gap:** the public README/docs reviewed here do not identify the audit firm, report URL, exact audited commit/tag, audited crate version, feature set, findings or remediation mapping. Therefore the statement that audits were funded is not sufficient to establish that crate version 6.0.1 and the exact GF(256) API/features intended by NovaX were in audit scope.
- Additional application-level requirements remain: exact 32-byte root semantics, 8–30 word NXMS2 encoding, share descriptor binding, unique indices, duplicate/mixed-set rejection, threshold semantics, authenticated share-set metadata, constant-time/zeroization review, Android/iOS FFI memory lifecycle and deterministic cross-platform vectors.

Decision: **do not pin or enable vsss-rs 6.0.1 yet**. Request the audit reports and verify exact source commit and feature scope first. Do not silently substitute the existing npm Shamir package in native code.

## secp256k1 candidate: RustCrypto k256 0.14.0

- Source: https://github.com/RustCrypto/elliptic-curves/tree/k256
- Published crate/docs: https://crates.io/crates/k256/0.14.0
- Upstream states that NCC Group reviewed k256 and identified high-severity ECDSA and Schnorr findings which were corrected.
- Public NCC Group report: https://www.nccgroup.com/research/public-report-entropyrust-cryptography-review/
- The report describes a 2023 engagement and identifies the k256 repository among three primary repositories in scope. It is not, by itself, proof that every later release, including 0.14.0, was audited. The crate's own security notes also warn about architecture-specific constant-time limitations.
- The intended NovaX integration must pin exact crate source, enabled features and transitive dependencies; verify the fixed release contains the remediations; review generated assembly/target architectures; and independently validate Ethereum/BNB, TRON and Bitcoin signing encodings.

Decision: **candidate for further review only**, not a blanket approval of all signing paths or target hardware.

## Cross-platform implementation strategy

The next native implementation should use one shared Rust core compiled into Android and iOS, with thin Kotlin and Swift adapters and native-only UI. This reduces algorithm drift but does not remove platform memory, FFI, compiler, or integration risks. The Rust core must expose only narrow operations and public results; root, shares, intermediate keys, signing password segments and authorization tokens must never cross the React Native bridge.

No Shamir, HKDF, derivation or signing operation should be enabled until:
1. Exact dependency versions, source checksums, feature flags and transitive lockfile are pinned.
2. Audit reports and exact audited source revisions are obtained and mapped to the pinned source.
3. Independent review approves the selected Shamir scheme, GF(256) parameters, HKDF profile, derivation paths and signing encodings.
4. Kotlin/Swift share deterministic known-answer vectors and adversarial tests.
5. Physical Android/iOS and cross-device recovery tests pass.

Vault remains fail-closed. No secret operation is enabled by this candidate review.
