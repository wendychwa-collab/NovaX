# Legacy NovaX Native Crypto Core — NXMS Preservation Only

This crate is a preserved legacy implementation. Its NXMS V2/V3 phrase/frame and Shamir Vault paths are **not** the active NOVA Vault Core and must not be used to create or restore new NovaX Vaults. New Vault creation/recovery belongs exclusively to `nova-vault-core` over `nova-slip39-core`. The new `nova-vault-ffi` dependency graph is tested to exclude this crate. Preserve this crate only for reviewed, explicit legacy recovery/migration and isolated historical candidate code.

## Implemented code (not release-enabled)

- NXMS V2 fixed 56-byte frame encoding/decoding and 41-index bit packing.
- NXMS V3 2,048-entry candidate dictionary, stable index mapping, 41-word phrase codec and synthetic KAT.
- Shamir GF(256) split/reconstruct with OS CSPRNG, full share-set commitment, mixed-set and inconsistent-share rejection.
- Zeroizing RootSecret, VaultShare, frame and temporary secret buffers.
- Native Root/Session registry, opaque random handles, 15-minute idle expiry, phrase export/restore and explicit session disposal.
- C ABI v3 plus private Android JNI and iOS Swift adapter source files.

## Explicitly not implemented

- Rust Scheme A BIP-32/SLIP-0010 derivation and five-chain public address encoders are implemented as candidate code; address CI/KAT and independent source/vector checks remain separate release gates.
- EIP-1559 type-2 unsigned native-asset transfer parser for Ethereum Sepolia and BNB testnet, canonical review digest, opaque native-credential proof boundary and one-time authorization primitive are candidate code under CI validation. Contract calldata and non-empty access lists are explicitly rejected until native confirmation can decode and display their effects. Rust C ABI now returns sender, recipient, amount, fee cap estimate, protocol digest and review digest; Android JNI/Kotlin and iOS Swift bridges have private review methods. This is not yet a complete native transaction pipeline.
- TRON protobuf parsing/signing, Bitcoin PSBT/BIP-143 parsing/signing, Solana message parsing/signing, and all five-chain signature verification.
- Complete native-only share ceremony UI, backup confirmation UI, cross-device recovery UI and app-background lifecycle integration.
- Physical-device testing and end-to-end secret leakage/memory audits.

The nx_core_is_available() capability intentionally returns 0. Current CI evidence (2027-01-01): committed Cargo.lock generation, `cargo test --locked`, dependency-graph reproducibility, Rust host tests, Android arm64/x86_64 Rust builds, real Rust C ABI JNI host smoke, Android JNI adapter compilation and ABI symbol checks passed in workflow runs 53134173684 and 53134173665. The iOS Rust/Swift job in run 53134173665 is still queued and has no passing result. Rust Scheme A five-chain address KAT passes against the committed expected values, but a second independent implementation/source-provenance confirmation remains pending. Cargo crate archive-to-upstream source verification remains a dependency-review gate. Only the EVM type-2 plain native-asset transfer parser and review bridge plus internal review/authorization primitives have been added in the current feature branch; native three-segment verification is not implemented, authorization is not yet connected to the Vault session lifecycle or signing ABI, and all chain signers/verifiers remain `NX_STATUS_NOT_IMPLEMENTED`. The C ABI signing entry and public Expo module remain fail-closed. No mock or JavaScript fallback is permitted.

## Native bridge rules

Kotlin/Swift native code may call the private Rust ABI. Secret phrases, roots, shares, child private keys, payment password segments and authorization state must never enter JavaScript/React Native, WDK, RPC, analytics, logs or crash reports. JNI restore accepts mutable ByteArray inputs and wipes them on exit. Native UI must own phrase display, masking, page sequencing and disposal; those UI/lifecycle integrations are still release blockers.

## Activation sequence

1. Pass the current Rust, Wallet Core, dependency-integrity, TypeScript, JNI and Swift native build/runtime checks.
2. Freeze the NXMS V3 dictionary fingerprint and cross-platform phrase vectors.
3. Complete Root/Session concurrency, expiry, failure and memory-lifecycle tests.
4. Scheme A root-to-master derivation profile is frozen; complete dependency source/tarball review and independently sourced five-chain address KATs.
5. Build-verify Scheme A address derivation, the EVM parser and Android/iOS review bridges; complete EVM token/contract-call decoding and TRON, Bitcoin and Solana parsers with chain-specific positive/negative vectors.
6. Integrate native transaction review, implement the actual native three-segment verifier and lifecycle invalidation, bind one-use authorization to the session registry, then implement each chain signer and local verifier.
7. Complete native-only Vault creation, per-share display/backup, restore, payment authorization and Shield advisory/integrity boundary checks.
8. Complete internal security review and testnet acceptance before building fresh Android/iOS application packages.

The Rust Shamir/frame/codec code is real implementation, but it does not yet constitute a complete or enabled Vault wallet.


## Legacy-only restrictions

- Do not add `novax-crypto-core` as a dependency of `nova-vault-core` or `nova-vault-ffi`.
- Do not call `nx_vault_create_shamir_v2`, `nx_vault_restore_original_nxms_v2`, or NXMS V3 phrase APIs from a new Vault creation or SLIP-0039 restore flow.
- Keep `nx_core_is_available() == 0`; the legacy capability must remain fail-closed.
- Keep NXMS dictionaries, fixtures, known-answer vectors and decoders unchanged for legacy recovery until a separate migration flow has been accepted.
- Any migration must explicitly recover with the original NXMS decoder, create a separate new SLIP-0039 Vault, restore it on another device, compare all five chain addresses, and obtain user confirmation before any legacy-retirement decision.
