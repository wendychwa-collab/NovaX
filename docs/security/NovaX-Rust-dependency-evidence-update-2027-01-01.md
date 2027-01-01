# NovaX Rust dependency evidence update — 2027-01-01

Status: **evidence gathered; no production dependency approved**

This note records public upstream documentation observed during the current review. A docs.rs security statement is not a substitute for obtaining the audit report and matching its exact scope/commit to the crate archive.

## Candidate evidence

| Crate | Observed version | Public evidence | Decision |
|---|---:|---|---|
| `vsss-rs` | 6.0.1 | Project README says LIT Protocol and Turnkey funded security audits; supports byte-oriented GF(256), and explicitly says plain Shamir has no share verification. | **Not approved.** Obtain audit PDFs, audited commit(s), release tarball hash, source diff and exact feature review. Also decide whether GF(256) byte layout exactly matches the NXMS KAT contract. |
| `k256` | 0.14.0 | docs.rs says NCC Group found high-severity ECDSA and Schnorr issues that were subsequently corrected; documents CPU variable-time multiplication caveat. | **Not approved.** Obtain NCC report and map affected/fixed commits to 0.14.0; assess Android/iOS CPU targets and selected features. |
| `ed25519-dalek` | 3.0.0 | docs.rs describes constant-time signing, key zeroization unless feature-disabled, and strict verification API; optional optimized unsafe backend exists in curve25519-dalek. | **Not approved.** Need independent audit/version mapping, backend/feature pinning, dependency graph and target review. |
| `zeroize` | latest docs observed | Documentation describes volatile writes and optimization barriers; recommends explicit Drop for types with complex secret invariants. | **Not approved as a blanket guarantee.** Pin an exact version, inspect implementation/targets, and test actual secret-bearing types and FFI copies. |
| RNG | not selected | No exact CSPRNG crate/version selected in this pass. | **Not approved.** Must define OS entropy source for Android/iOS, error propagation, reseeding/failure behavior and no deterministic production fallback. |

## Upstream references

- vsss-rs 6.0.1 README and scheme notes: https://docs.rs/crate/vsss-rs/latest/source/README.md
- vsss-rs 6.0.1 security policy: https://docs.rs/crate/vsss-rs/latest/source/SECURITY.md
- k256 0.14.0 security notes: https://docs.rs/k256/latest/k256/
- ed25519-dalek 3.0.0 safety notes: https://docs.rs/crate/ed25519-dalek/latest
- zeroize API and guarantees: https://docs.rs/zeroize/latest/zeroize/

## Required approval packet per dependency

1. Canonical upstream URL, exact release tag, immutable commit SHA, release date and license.
2. Actual audit PDF and auditor; exact scope, audited commit, exclusions and remediation commits.
3. crates.io archive SHA-256, registry checksum, Cargo.lock checksum and reproducible source-to-tarball comparison.
4. Full resolved dependency tree, enabled/default features, build scripts, proc macros, unsafe code and target-specific code.
5. MSRV, Android ABI/NDK and iOS target compatibility, reproducible builds and supply-chain provenance.
6. Cryptographic KATs, negative tests, fuzzing/property tests and independent implementation comparison.
7. Secret lifetime, zeroization, RNG, side-channel and FFI boundary review.
8. Named independent reviewer sign-off; only then may the crate enter the production lockfile.

## Explicit non-decisions

- No dependency is being added to `Cargo.toml` or `Cargo.lock`.
- No candidate is being called audited/approved solely from its README or docs.rs summary.
- Plain Shamir does not authenticate shares. NXMS share-set binding and root commitment remain separate protocol requirements.
- A zeroize crate does not erase copies held by Swift, Kotlin, JNI, allocators, compiler temporaries, crash reporters or OS snapshots. Those layers require separate design and tests.
- `nx_core_is_available()` remains 0. Vault creation, restore and signing remain disabled.
