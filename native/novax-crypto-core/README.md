# NovaX shared native cryptographic core

This Rust crate is the shared native cryptographic engine intended for Android/Kotlin JNI and iOS/Swift FFI.

## Implemented code (not release-enabled)

- NXMS V2 fixed 56-byte frame encoding/decoding and 41-index bit packing.
- NXMS V3 2,048-entry candidate dictionary, stable index mapping, 41-word phrase codec and synthetic KAT.
- Shamir GF(256) split/reconstruct with OS CSPRNG, full share-set commitment, mixed-set and inconsistent-share rejection.
- Zeroizing RootSecret, VaultShare, frame and temporary secret buffers.
- Native Root/Session registry, opaque random handles, 15-minute idle expiry, phrase export/restore and explicit session disposal.
- C ABI v3 plus private Android JNI and iOS Swift adapter source files.

## Explicitly not implemented

- Initial Rust-only Scheme A BIP-32/SLIP-0010 derivation and public address encoders for Ethereum, BNB Smart Chain, TRON, Bitcoin testnet and Solana Devnet (new candidate code; not yet build-verified or independently KAT-verified).
- Ethereum/BNB, TRON, Bitcoin or Solana transaction parsing, signing and signature verification.
- Complete native-only share ceremony UI, backup confirmation UI, cross-device recovery UI and app-background lifecycle integration.
- Physical-device testing and end-to-end secret leakage/memory audits.

The nx_core_is_available() capability intentionally returns 0. Current CI evidence (2027-01-01): committed Cargo.lock generation, `cargo test --locked`, dependency-graph reproducibility, Rust host tests, Android arm64/x86_64 Rust builds, real Rust C ABI JNI host smoke, Android JNI adapter compilation and ABI symbol checks passed in workflow runs 53134173684 and 53134173665. The iOS Rust/Swift job in run 53134173665 is still queued and has no passing result. Rust Scheme A five-chain address KAT passes against the committed expected values, but a second independent implementation/source-provenance confirmation remains pending. Cargo crate archive-to-upstream source verification remains a dependency-review gate. Transaction parsing/signing and authorization remain `NX_STATUS_NOT_IMPLEMENTED`; the public Expo module remains fail-closed. No mock or JavaScript fallback is permitted.

## Native bridge rules

Kotlin/Swift native code may call the private Rust ABI. Secret phrases, roots, shares, child private keys, payment password segments and authorization state must never enter JavaScript/React Native, WDK, RPC, analytics, logs or crash reports. JNI restore accepts mutable ByteArray inputs and wipes them on exit. Native UI must own phrase display, masking, page sequencing and disposal; those UI/lifecycle integrations are still release blockers.

## Activation sequence

1. Pass the current Rust, Wallet Core, dependency-integrity, TypeScript, JNI and Swift native build/runtime checks.
2. Freeze the NXMS V3 dictionary fingerprint and cross-platform phrase vectors.
3. Complete Root/Session concurrency, expiry, failure and memory-lifecycle tests.
4. Scheme A root-to-master derivation profile is frozen; complete dependency source/tarball review and independently sourced five-chain address KATs.
5. Build-verify the Rust address derivation candidate on host/Android/iOS, then implement and verify chain-specific transaction parsers, signatures and signature verification.
6. Implement native-only Vault creation, per-share display/backup, restore, payment authorization and Shield receipt checks.
7. Complete internal security review and testnet acceptance before building fresh Android/iOS application packages.

The Rust Shamir/frame/codec code is real implementation, but it does not yet constitute a complete or enabled Vault wallet.
