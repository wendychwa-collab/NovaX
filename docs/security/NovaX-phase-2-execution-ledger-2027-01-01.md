# NovaX Phase 2 shared cryptography execution ledger — 2027-01-01

Branch: `feat/nxms-1-vault-mnemonic`
Baseline commit reviewed: `55192384eada1723671b7378cdeaed6bff2197fe`

This ledger records verified implementation state and hard gates. It does not treat plans, scaffolds, synthetic fixtures, or generic CI success as cryptographic acceptance.

## Current decision

- Vault remains fail-closed. Android and iOS native modules report `isAvailable=false`.
- No third-party Rust cryptography dependency is approved for production use at this checkpoint.
- Do not add candidate crates to `Cargo.toml` or `Cargo.lock` until exact release/source/audit/target review is complete.
- Do not route Vault root material, NXMS phrases, Shamir shares, or derived private keys through JavaScript or WDK.
- Ordinary BIP39 and Vault NXMS V2 remain separate recovery domains.

## Verified source evidence

### Privy Shamir 0.0.4

- NovaX package lock pins `shamir-secret-sharing@0.0.4` with SHA-512 SRI:
  `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/IajzqxO0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`
- The pinned upstream v0.0.4 tag resolves to source commit `ab8673658aeece52b6961d4aade2b0a62f7e1299`.
- Cure53 report scope explicitly identifies `src/index.ts` at commit `3383ad927211615f3d70b5ceb5489f8a149be191`.
- GitHub compare reports 23 commits ahead from the Cure53 commit to the v0.0.4 tag. Changed paths include `src/index.ts`, CSPRNG sources, tests, package metadata and lockfile, and ESM build configuration.
- Privy's 2025-01-10 engineering note documents the deliberate return to uniform sampling of all GF(2^8) coefficients, including zero leading coefficients, to preserve the standard perfect-secrecy distribution. This must be evaluated against NovaX's one-time root splitting and threat model; it is not accurately described as a simple regression.
- Upstream README states JavaScript cannot guarantee true constant-time behavior and reconstruction integrity/input validation are caller responsibilities.
- Zellic's original PDF is present in the public Zellic publications repository (1.57 MB; Git blob SHA `c6e74b2a821005d5d0cce8e2deaf76fcd6a9f220`; repository revision observed `af7798594d192a439f9e7fd294aa3ed9730b2168`). The PDF's precise source commit and per-file scope have not yet been extracted from the report itself. Do not infer them from the Cure53 report or the current upstream tag.

### Decision

`shamir-secret-sharing@0.0.4` is not approved as NovaX's production native Vault Shamir engine. It may remain a test/reference dependency only where no production secret is passed to it. Reconsideration requires:
1. Extract Zellic PDF scope, source revision, audit dates, findings and remediation notes directly from the PDF.
2. Compare that exact revision with the pinned v0.0.4 commit file-by-file.
3. Verify npm tarball bytes against the exact lockfile SRI and inventory all published ESM/CJS/type outputs.
4. Independently review zero-leading-coefficient sampling for NovaX's single-root-split ceremony, share reuse, retry, and backup/recovery threat model.
5. Reject malformed, duplicate, mixed-set and corrupted shares; verify reconstructed root commitment before any key use.
6. Obtain independent security sign-off for the selected native implementation.

## Rust core state at baseline

- `native/novax-crypto-core` exists as an ABI scaffold.
- Its lockfile contains only the local crate; no third-party cryptographic crates are pinned.
- The API declares chain/domain identifiers but key creation, restore, derive, sign and session disposal return `NotImplemented`.
- `nx_core_is_available()` returns `0`.
- Existing `test-vectors/fixtures/novax-native-vectors-v1.json` contains synthetic HKDF-SHA512 and Shield canonicalization fixtures only. It is not a five-chain KAT suite.

## Dependency approval matrix

No row below is approved solely because the crate is popular, pure Rust, widely used, or has an upstream audit statement.

For every exact version, record:
- crates.io version and immutable source tag/commit;
- downloaded `.crate` SHA-256 and source-to-package file diff;
- full transitive dependency graph and lockfile checksums;
- enabled/default features, build scripts, FFI and unsafe code;
- audit report, exact audited commit, scope, findings and fixes;
- Rust MSRV and target build/runtime evidence for Android arm64-v8a and iOS device + simulator (arm64; simulator x86_64 only if supported);
- API-level tests and independent KATs.

Candidates under review, not approved:
- secp256k1/ECDSA: `k256` or `secp256k1` (choose one after comparison; do not install both by default).
- Ed25519: `ed25519-dalek` plus its exact curve dependency tree.
- Hash/KDF: only the primitives required by the approved chain derivation profile (`sha2`, `sha3`, `hmac`, `hkdf`, `pbkdf2` as applicable).
- Secret-memory and entropy: `zeroize` and `getrandom` only after mobile target and platform entropy-source verification.
- Native Shamir: `vsss-rs` is a candidate only; audit evidence for the exact release, feature set and GF(256) mode is still required.

The approved set should be the smallest set needed by the selected architecture. Avoid duplicate curve implementations and unused cryptographic features.

## Implementation and acceptance sequence

### Gate A — audit and package provenance
- Extract Zellic report scope and source revision.
- Verify npm tarball SRI and source/build artifact correspondence.
- Complete crate-by-crate release, dependency, audit and target matrix.
- Approve or reject each dependency with reviewer and evidence links.

### Gate B — minimal Rust core
- Add only approved dependencies and regenerate `Cargo.lock`.
- Implement a narrow Rust API independent of UI, RPC, analytics and WDK.
- Keep Wallet BIP39 and Vault NXMS V2 domain separation explicit in every key lifecycle operation.
- Keep secrets, shares and private keys inside Rust/native memory; expose only public descriptors, addresses and signed artifacts.
- Implement secure error paths, session disposal and best-effort zeroization; document limits where the platform/compiler cannot guarantee erasure.

### Gate C — five-chain known-answer tests
Use authoritative, independently generated vectors for:
- Ethereum and BNB Smart Chain: derivation, address/checksum, transaction digest, ECDSA sign/verify and chain-specific serialization.
- TRON: derivation, address encoding/checksum, transaction digest and signature serialization.
- Bitcoin: supported script/address types and derivation paths explicitly enumerated; legacy/SegWit/Taproot are separate test profiles, with Schnorr tested separately if enabled.
- Solana: Ed25519 derivation, public key/address and sign/verify.

Every chain profile needs positive vectors, invalid-path/network cases, malformed serialization, wrong key/domain, signature tampering, wrong chain ID, and cross-platform byte-for-byte equality. Do not invent vectors or use self-generated expected values as the sole oracle.

### Gate D — Kotlin/Swift shared fixture runner
- Both platforms consume the same versioned JSON fixture file from the repository.
- Both call the same Rust implementation through narrow native bridges; do not port crypto algorithms independently to Kotlin and Swift.
- Test bridge argument validation, byte ownership, error mapping, cancellation and session disposal.
- Prove no secret phrase, root, share, seed or private key crosses the JS bridge.

### Gate E — Android/iOS native validation
- Android: compile Rust for arm64-v8a, link into Kotlin module, run instrumentation tests on emulator and physical device.
- iOS: compile Rust for iOS device and simulator targets, link into Swift module, run XCTest on simulator and physical device.
- Run the same JSON KAT suite on both platforms and compare results.
- Add memory lifecycle, background/foreground, crash/log/analytics/RPC leakage and cross-device Vault recovery isolation tests.
- Only after all gates pass may the Vault availability flag be reconsidered. No real-asset transfers before all five-chain testnet checks pass.

## CI checkpoint observed

For baseline commit `55192384eada1723671b7378cdeaed6bff2197fe`:
- NovaX CI run `53105628590` completed successfully (wallet-tests, web-wallet, mobile-core, browser-extension). This does not prove a native crypto engine exists.
- Android old-APK emulator run `53105628573` was still in progress when checked; it is not a current native crypto-engine build.
- Vault validation run `53105628544` was pending with no jobs.
- No new Android/iOS build was started by this ledger update.

## Explicit non-claims

At this checkpoint NovaX has not completed:
- Zellic PDF exact source revision and full scope extraction;
- npm tarball byte-for-byte SRI verification;
- final Rust dependency approval;
- production Rust cryptographic implementation;
- authoritative five-chain KATs;
- shared Kotlin/Swift JSON test runner;
- Android/iOS native cryptographic engine execution.

A successful CI workflow or scaffold compile must never be reported as completion of any item above.
