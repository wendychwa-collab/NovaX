# NovaX cryptographic dependency approval gate

Last reviewed: 2027-01-01

This record separates **artifact identity verification** from **security/audit approval**. Passing the first does not imply the second.

## Current decision

- No third-party Rust cryptography crate is approved for the shared native key core yet.
- The Rust core remains fail-closed. Do not implement production key derivation, signing, or Vault recovery against an unapproved dependency.
- `sodium-native` remains a WDK/Bare transitive runtime dependency only. It is not the Android+iOS shared Rust cryptographic engine and must not be imported into the Vault secret boundary.
- `shamir-secret-sharing` is currently used by the JavaScript Wallet Core implementation and is not an acceptable production Vault secret engine because secret shares and reconstructed material must remain native-only. Native Kotlin/Swift validation and Shamir implementation remain outstanding.

## Artifact identity checks

| Package | Locked version | Registry tarball / SRI | Source comparison | Current result |
|---|---:|---|---|---|
| `shamir-secret-sharing` | `0.0.4` | Exact tarball and SHA-512 SRI verified by `scripts/verify-crypto-release-artifacts.mjs` | Compared `package.json`, `src/index.ts`, `src/csprng.ts`, `src/csprng.node.ts`, `esm/package.json` against upstream commit `ab8673658aeece52b6961d4aade2b0a62f7e1299` | Artifact identity passes; audit-to-release commit mapping still requires final confirmation |
| `sodium-native` | `5.2.1` | Exact npm tarball and SHA-512 SRI verified; release archive SHA-256 pin and byte-for-byte comparison are part of the verifier | Compared package metadata, JS bindings, C++ binding, CMake and selected C extension sources against upstream commit `ebf58d62342e651d89974e11ba271c5cfc888284` | Artifact identity passes; no approval for Vault core; retain current lock |

## Audit scope and open items

### Shamir

- The upstream project publishes Cure53 and Zellic audit reports.
- Cure53's 2023 report documents the polynomial-degree finding and its remediation history. Privy's January 2025 explanation later states that the implementation permits zero leading coefficients to preserve strict perfect secrecy; NovaX must not reintroduce a non-zero-leading-coefficient constraint.
- The current package tarball source commit is pinned and byte-compared, but NovaX must still record the exact audited commit(s), report scope, and source diff from each audited commit to `0.0.4`. Until that mapping is independently confirmed, the dependency is not marked fully audit-approved.
- Independently of the upstream report, NovaX validates hostile share input before combine: exact payload length, x-coordinate in 1..255 (zero rejected), descriptor equality, common share-set metadata, uniqueness and original threshold. The x-coordinate is a GF(256) field element, not an ordinal in 1..n.

### sodium-native

- NovaX verifies the npm archive against lockfile SRI, pinned upstream source files and the pinned upstream release asset.
- This proves the fetched artifacts match the recorded pins; it does not establish a product-specific audit of the package, its native toolchain, every platform binary, or the transitive libsodium build.
- It remains a WDK dependency only. It is not a candidate for the shared Rust Vault engine unless a separate platform and audit review approves it.

## Release gate before adding Rust crypto crates

For each proposed crate, record:
1. Exact crate version, registry checksum, source repository and immutable source commit.
2. Exact release archive and build provenance; no floating versions.
3. Audit report URL, audited commit, scope, findings and verified remediation commit.
4. Platform support for Android NDK and iOS targets, including reproducible build details.
5. Lockfile and dependency-tree review, licenses, maintenance and security advisories.
6. Independent known-answer vectors and differential tests before any production secret operation.

A dependency may be used for non-secret scaffolding only if it does not cross the key boundary. No dependency is implicitly approved by being present in a lockfile.
