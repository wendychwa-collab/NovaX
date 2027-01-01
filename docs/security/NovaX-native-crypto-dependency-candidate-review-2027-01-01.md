# NovaX native cryptography dependency candidate review

Date: 2027-01-01
Status: **candidate reconnaissance only — no dependency approved or added**

## Shamir candidate: vsss-rs

Candidate observed: `vsss-rs 6.0.1` (stable). The official project describes byte-oriented GF(16)/GF(256) sharing, `no_std` support, fixed-size and allocator-backed storage, and a `zeroize` feature. The project README says LIT Protocol and Turnkey funded security audits. The same README explicitly distinguishes plain Shamir (no share verification) from Feldman/Pedersen verifiable schemes and says applications are responsible for authenticating transported shares.

The exact audit report(s), audit scope, audited commit, and proof that the published 6.0.1 crate archive corresponds to the audited source have not yet been established. Therefore 6.0.1 is a candidate for a controlled proof-of-concept only, not production-approved.

The observed `7.0.0-rc.1` is a prerelease and is excluded from selection pending a stable release and separate review.

## secp256k1 candidate: k256

Candidate observed: `k256 0.14.0`. Official crate documentation states that NCC Group audits identified high-severity ECDSA/secp256k1 and Schnorr/secp256k1 issues that were subsequently corrected. The documentation also warns that the implementation is not suitable for processors with variable-time multiplication behavior.

The exact NCC report, affected commit(s), fix commit(s), and the precise first fixed release still need to be matched before approval. The CPU/architecture caveat must be reviewed against Android and iOS target devices.

## Ed25519 candidate: ed25519-dalek

Candidate observed: `ed25519-dalek 3.0.0`. The crate documentation describes Ed25519 signing and verification and a default `zeroize` feature for signing keys. No exact independent audit report/version mapping has been accepted in this review. Candidate only.

## Approval checklist for every crate

1. Record the canonical upstream repository, exact tag, commit SHA, release date and license.
2. Obtain the actual independent audit PDF(s), identify scope and audited commit, and map every changed source file between audited commit and release.
3. Download the exact crates.io tarball and verify SHA-256 against the registry checksum; record Cargo.lock checksum and source archive hash.
4. Review transitive dependencies, feature flags, build scripts, unsafe blocks, target-specific code and MSRV.
5. Run crate tests, fuzz/property tests, KATs and cross-platform builds on Android/iOS targets.
6. Review zeroization, RNG provenance, side-channel assumptions and error handling in NovaX's actual integration.
7. Obtain independent reviewer sign-off before enabling any native secret operation.

## Current implementation state

- `native/novax-crypto-core/Cargo.toml` and `Cargo.lock` intentionally contain no third-party crypto dependencies.
- Rust ABI v2 now validates basic k-of-n and pointer/length arguments, but all valid cryptographic operations still return `NotImplemented`.
- `nx_core_is_available()` remains 0.
- JavaScript Shamir and JavaScript Vault-root/signing operations have been disabled.
- No candidate has been promoted into the production dependency graph.

This review must not be interpreted as a security audit or production approval.
