# NovaX native cryptography dependency candidate review

Date: 2027-01-01
Status: **internal candidate reconnaissance only — no dependency approved or added**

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
7. Complete internal source review, exact archive/checksum verification, dependency graph review, cross-target builds, KATs and recorded security-owner approval before enabling any native secret operation. No external audit is assumed.

## Current implementation state

- `native/novax-crypto-core/Cargo.toml` and `Cargo.lock` intentionally contain no third-party crypto dependencies.
- Rust ABI v2 now validates basic k-of-n and pointer/length arguments, but all valid cryptographic operations still return `NotImplemented`.
- `nx_core_is_available()` remains 0.
- JavaScript Shamir and JavaScript Vault-root/signing operations have been disabled.
- No candidate has been promoted into the production dependency graph.

This review must not be interpreted as a security audit or production approval.


## Updated public-source evidence review — 2027-01-01

This update records public upstream evidence located during the current review. It does NOT approve any dependency and does not replace exact crate archive verification.

### vsss-rs 6.0.1 — Shamir candidate

- Docs.rs currently identifies the reviewed release as 6.0.1 and documents byte-oriented GF(16)/GF(256), Shamir, Feldman and Pedersen APIs.
- The upstream README says LIT Protocol and Turnkey funded security audits, but the public material located in this review does not provide the audit report, auditor, exact audited commit, audited release archive, enabled feature set or remediation mapping.
- Upstream explicitly says plain Shamir has no share verification; Feldman/Pedersen expose verification material. Applications remain responsible for authenticating transported shares.
- Therefore there is no defensible audit-to-release mapping for 6.0.1 from the evidence currently available. Do not select it for production yet. Request audit PDFs and exact audited commit references from maintainers/sponsors; independently compare the audited tree with the 6.0.1 crate archive.

### k256 0.14.0 — secp256k1 candidate

- Docs.rs/crates.io identifies k256 0.14.0 as a published stable release and documents ECDSA, Schnorr/BIP340, key recovery and an architecture caveat for processors with variable-time multiplication.
- NCC Group's public 2023 report identifies the in-scope k256 repository commits as 0f27814 and 5c829a4. The report states two high-severity findings were addressed and retested.
- The public report does NOT, by itself, establish that the exact source tree in crate 0.14.0 is identical to an audited commit or that every feature/target used by NovaX is in scope. A full intervening commit and source archive comparison is still required.
- Decision: candidate for controlled evaluation only. Before approval, verify the release archive checksum, inspect all source changes since 5c829a4, map each finding to fix commits, inspect enabled feature graph and target-specific constant-time assumptions on supported Android/iOS CPUs.

### ed25519-dalek 3.0.0 — Ed25519 candidate

- Public docs.rs source describes 3.0.0, optional `rand_core`, default `fast` and `zeroize` features, and a no_std mode.
- The public documentation located here is not an audit report and does not establish an independent audit scope mapped to exact version 3.0.0.
- Decision: candidate only. Obtain exact audit documents, audited commit, release diff and target-specific feature review before selection.

### Exact evidence still missing for all candidates

1. Download exact crates.io `.crate` archives and verify SHA-256 against registry metadata.
2. Record archive hashes, source commit, Cargo.lock checksum, transitive dependency graph and enabled features.
3. Obtain and map actual audit PDFs to exact source revisions and release tarballs.
4. Review unsafe code, build scripts, target cfg, compiler assumptions, RNG source and zeroization behavior.
5. Produce reproducible Android and iOS builds and independent KAT evidence.

No third-party crate has been added to `Cargo.toml`; `Cargo.lock` remains dependency-free. The product owner has directed that the work proceed through internal review only; external audit engagement is not a release prerequisite. This does not lower the technical evidence requirements above. The current Rust implementation still returns NotImplemented for valid secret operations. Do not change this status based on candidate documentation alone.


## Internal dependency pin update — 2027-01-01

The first Rust Shamir implementation now uses these exact direct dependency pins in `native/novax-crypto-core/Cargo.toml`:

| Crate | Exact pin | Initial purpose | Current internal review status |
|---|---:|---|---|
| getrandom | 0.4.4 | OS CSPRNG for fresh root and Shamir coefficients | Candidate in active use; Android/iOS backend documentation found; lock/archive checksum and target builds pending |
| sha2 | 0.10.9 | SHA-256 full share-set commitment | Candidate in active use; crate version/source reviewed at docs level; lock/archive checksum and target builds pending |
| subtle | 2.6.1 | Constant-time commitment comparisons | Candidate in active use; API/source review and target builds pending |
| zeroize | 1.9.2 | Root/share/coefficient/preimage clearing | Candidate in active use; requires Rust 1.85+; lock/archive checksum and target builds pending |

The official getrandom documentation lists Android and iOS OS randomness backends; this is platform documentation, not proof that NovaX's actual Android/iOS builds or runtime entropy behavior pass. The zeroize crate documents volatile/optimization-barrier based clearing; NovaX must still test its own ownership, copies, allocator and FFI boundaries.

A temporary CI lockfile-bootstrap step is being used to resolve and export the exact Cargo.lock. Until that generated lock is committed and CI passes, these are manifest pins only, not a fully locked dependency graph. No dependency is marked production-approved yet.
