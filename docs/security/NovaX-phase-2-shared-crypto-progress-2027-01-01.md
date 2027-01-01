# NovaX Phase 2 — shared cryptographic core progress and approval register

Date: 2027-01-01
Branch: `feat/nxms-1-vault-mnemonic`
Reviewed head: `413b919fac966deb3353dcc84532b83cf4f5e1d7`
PR: https://github.com/wendychwa-collab/NovaX/pull/1

## Executive status

**Phase 2 is in architecture and dependency-provenance review. No production cryptographic crate has been approved. The Rust crate is still a fail-closed ABI scaffold, not a five-chain crypto engine.**

This is intentional: adding a cryptographic dependency to `Cargo.lock` is an approval decision, not a routine build fix. No Rust cryptographic implementation, platform bridge, or real five-chain KAT is claimed complete in this update.

## Verified repository state

- `native/novax-crypto-core/Cargo.toml` exists and declares `rlib`, `staticlib`, and `cdylib`; it has no cryptographic dependencies.
- `native/novax-crypto-core/Cargo.lock` contains only the local `novax-crypto-core 0.1.0` package. No third-party Rust crate is locked.
- `src/lib.rs` defines the ABI, five chain IDs and separate `WalletBip39` / `VaultNxmsV2` domains. All key creation, restore, derive, sign and session-dispose operations return `NotImplemented`; `nx_core_is_available()` returns `0`.
- `test-vectors/fixtures/novax-native-vectors-v1.json` contains synthetic HKDF-SHA512 and Shield canonicalization fixtures only. Its own notice explicitly says these are not address or signature vectors.
- Kotlin and Swift Vault modules remain registration/fail-closed scaffolds; there is no verified Rust FFI bridge or shared native KAT runner yet.
- Current Vault validation run `53104823137` at the reviewed head is pending and currently exposes zero jobs. It is not a pass.
- The latest ordinary NovaX CI success from the previous review must not be interpreted as proof of the pending Vault validation, a real Rust engine, or Android/iOS Rust target compatibility.

## A. Shamir audit mapping — release gate remains closed

### Exact release identity

- npm package: `shamir-secret-sharing@0.0.4`
- upstream tag: `v0.0.4`
- tag target/source commit: `ab8673658aeece52b6961d4aade2b0a62f7e1299`
- NovaX lockfile pins the npm tarball and SHA-512 SRI; the repository verifier compares the tarball files against this exact commit.
- Cure53 report scope names `src/index.ts` at `3383ad927211615f3d70b5ceb5489f8a149be191`.
- GitHub compare reports the 0.0.4 source commit is 23 commits ahead of the Cure53 commit and includes changes to `src/index.ts`, package/build metadata, CSPRNG files and tests.

### Zellic / coefficient-design clarification

Privy's primary engineering post dated 2025-01-10 says:
- Zellic's July 2023 comprehensive audit validated the implementation then under review and discussed the trade-offs of the non-zero leading-coefficient restriction.
- Cure53's 2023 PVY-01-002 recommendation was initially addressed by enforcing non-zero leading coefficients.
- Further analysis, including a revised Cure53 recommendation in April 2024, led Privy to allow every coefficient to be uniformly sampled from GF(2^8), including zero, in the January 2025 release.
- The change is intentional and should not be mislabelled as an accidental regression. Equally, a 2023 audit must not be assumed to cover the January 2025 implementation.

Primary explanation: https://blog.privy.io/blog/zero-leading-coefficients-cryptography
Zellic original report publication: https://github.com/Zellic/publications/blob/master/Privy_Shamir_Secret_Sharing_-_Zellic_Audit_Report.pdf
Cure53 report: https://cure53.de/audit-report_privy-sss-library.pdf

**Unresolved:** the Zellic PDF's exact source commit, file-level scope and finding/remediation mapping still need direct extraction from the original report. The Privy blog is valuable primary design history but does not replace the report's source-snapshot mapping. Until this is resolved and an independent reviewer signs off the exact 0.0.4 design for NovaX, the JavaScript package remains unsuitable as the production Vault secret boundary.

## B. Rust primitive candidate register — all NOT APPROVED

| Function | Candidate family | Required chain use | Current decision |
|---|---|---|---|
| secp256k1 ECDSA / recovery | `k256` OR `secp256k1` | Ethereum, BNB, TRON, Bitcoin ECDSA | Compare exact release, audit scope, unsafe/FFI and native target matrix; do not add both by default |
| BIP340 Schnorr | Candidate secp256k1 backend with explicit BIP340 support | Bitcoin Taproot | Separate vectors and review from ECDSA; no implicit approval |
| Ed25519 | `ed25519-dalek` or reviewed alternative | Solana | Exact release/audit and Android/iOS backend review required |
| Hashing | `sha2`, `sha3` | BIP39/HKDF/Bitcoin and EVM Keccak as applicable | Exact release and feature review required |
| KDF/MAC | `hmac`, `hkdf`, `pbkdf2` | Domain-separated derivation and BIP39 compatibility | Exact release and KAT review required |
| Secret memory | `zeroize` | Secret buffers and key lifetimes | Must document limits; cannot claim stack/OS copies are erased |
| OS entropy | `getrandom` / reviewed platform CSPRNG adapter | Root and nonce entropy | Verify Android/iOS backend and failure behavior; no fallback to weak RNG |
| Encoding/derivation | Minimal reviewed BIP32, SLIP-0010, Base58Check, Bech32, Keccak/address codecs | Chain paths and address formats | Prefer narrowly scoped audited crates; no ad-hoc crypto implementations |

A public release version or audit badge is not an approval. For every exact crate version proposed, record:
1. crates.io version, immutable download URL and SHA-256 checksum of the `.crate` archive;
2. upstream tag and exact source commit, including whether the tag is signed;
3. release archive/source file correspondence and any generated files;
4. full transitive dependency graph and lockfile diff;
5. default and explicitly enabled features, `build.rs`, native build scripts, FFI and all `unsafe` surfaces;
6. audit report URL, audited commit, audited files, findings, fix commits and release-to-audit diff;
7. license and maintenance/security advisory status;
8. actual cross-compilation and tests for Android `aarch64-linux-android`, iOS device `aarch64-apple-ios`, iOS Simulator `aarch64-apple-ios-sim`, and any required simulator architecture;
9. known-answer tests and negative tests on the produced native libraries.

### Initial platform acceptance matrix

| Target | Required check | Evidence required |
|---|---|---|
| Android arm64 | NDK/target toolchain compile and link | CI log, ABI artifact, dependency feature report |
| iOS device arm64 | Apple target compile and link | Xcode build log and static library/framework metadata |
| iOS Simulator arm64 | Simulator target compile and link | Xcode build log and simulator architecture metadata |
| Kotlin/JNI or UniFFI/bridge | Stable byte-oriented FFI contract; panic containment; no secret strings | ABI tests, native module integration tests |
| Swift bridge | Same contract and error/status mapping | ABI tests, native module integration tests |

Do not add a crate to `Cargo.toml` or `Cargo.lock` until its row has an explicit APPROVED decision and reviewer/evidence references.

## C. Shared Rust core design (approved architecture, implementation pending)

One shared Rust implementation owns cryptographic operations. Chain adapters own only chain-specific paths, encodings, transaction digest rules and signing formats.

- Wallet domain: standard BIP-39 behavior remains compatible and isolated.
- Vault domain: NXMS V2 root and original Shamir shares only. No BIP-39 recovery, password recovery, HMAC capsule, cloud copy or fallback key.
- Domain separation must be explicit in root/session handles, derivation labels, storage namespaces and authorization state.
- Secrets remain in Rust/native memory. Kotlin/Swift/TypeScript receive only opaque handles, public addresses, public descriptors, signed transaction bytes and non-secret status.
- WDK remains outside the signer: public RPC, balances, fees, unsigned transaction construction and broadcast of a native-authorized signed artifact only.
- Shield risk results remain advisory. Only signature/integrity/authorization failures (bad receipt signature, digest mismatch, wrong network/account, expiry/replay) may hard-reject signing.

### Stable native interface contract

Keep the existing ABI versioned and byte-oriented. Before implementation, freeze:
- domain and chain identifiers;
- explicit network identifier and derivation path inputs;
- opaque session lifecycle and one-time authorization;
- output buffer sizing/error semantics;
- panic containment at FFI boundary;
- no pointer retention after calls;
- no secret logging or serialization into JS bridge;
- deterministic error mapping across Rust, Kotlin and Swift.

## D. Five-chain KAT plan — no fabricated vectors

Create a new versioned fixture set only from published normative specifications and independently verified reference implementations. Never generate expected values from the implementation under test.

| Chain | Required positive vectors | Required negative vectors |
|---|---|---|
| Ethereum | BIP39 seed compatibility, BIP32 path, secp256k1 public key, EIP-55 address, deterministic ECDSA sign/verify and recovery | invalid scalar, wrong path/network/domain, high-S policy, altered digest/signature |
| BNB Smart Chain | EVM-compatible derivation, public key, EIP-55 address, chain-ID-bound transaction signing | wrong chain ID, replay/domain mismatch, malformed RLP/digest |
| TRON | secp256k1 public key, Keccak-derived address and TRON Base58Check encoding, sign/verify | checksum corruption, wrong network prefix, altered digest |
| Bitcoin | BIP32 path, compressed/uncompressed key serialization as applicable, P2WPKH/P2TR address vectors, ECDSA and BIP340 vectors | invalid point/scalar, malformed witness/script, wrong sighash/network, altered PSBT/digest |
| Solana | SLIP-0010 Ed25519 derivation, 32-byte public key, base58 address, Ed25519 sign/verify | wrong path/domain, malformed key/signature, changed message |

Fixture structure should bind: vector-set version, specification citation, provenance, algorithm, domain, chain, network, path, input entropy (public test-only), intermediate public values, expected public key/address, message/digest, expected signature, and negative-case rejection code. No production secrets or user mnemonics belong in fixtures.

Rust unit tests, Kotlin instrumentation tests and Swift XCTest must load the same JSON fixture bytes. The platforms may have thin adapters, but must not duplicate algorithms or maintain divergent expected values.

## E. Execution order and acceptance gates

1. Extract Zellic PDF scope and commit; compare audited source files to the exact 0.0.4 tag. Obtain independent cryptographic sign-off for Shamir's current coefficient distribution and NovaX threshold use.
2. Complete exact-version Rust crate release/audit/native-target matrices. Approve only the minimum required primitive set.
3. Add approved crates and checksums to `Cargo.toml`/`Cargo.lock`; record the lockfile diff and provenance. Run reproducible host and Android/iOS target builds.
4. Implement one Rust primitive at a time behind unit tests; do not enable Vault during development.
5. Produce spec-derived five-chain KATs and cross-platform shared fixture runners.
6. Implement Kotlin and Swift byte-oriented bridges to the same Rust core. Prove parity on the same fixtures.
7. Only after all prior gates pass, proceed to Vault Shamir/NXMS V2, signing, Shield receipt verification and testnet integration.

## Explicit non-goals for this phase

- No browser/web client development.
- No mainnet transfer or real-asset signing.
- No JS/mock crypto fallback.
- No enabling Vault `isAvailable`.
- No modification to ordinary BIP-39 recovery behavior.
- No claim that Android/iOS builds or Rust target builds pass until CI provides artifact-backed evidence.

## Current decision

**APPROVED:** shared low-level engine architecture with strict BIP-39 / NXMS V2 domain separation; five-chain interface and common-vector strategy.

**NOT APPROVED:** every cryptographic dependency candidate, Shamir 0.0.4 for production Vault secrets, any real signing implementation, and Vault enablement.
