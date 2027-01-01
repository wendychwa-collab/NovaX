# NovaX shared native cryptographic core

This crate is the shared Rust ABI boundary intended for Android/Kotlin and iOS/Swift adapters.

## Current status

**Contract scaffold only. No cryptographic primitive is implemented.**

- `nx_core_is_available()` returns 0.
- Every wallet import, Vault create/restore, address derivation, signing and session-dispose operation returns `NX_STATUS_NOT_IMPLEMENTED`.
- There are no Rust cryptographic dependencies yet. Do not add them until the exact source, release archive, audit scope, platform support and lockfile are reviewed.
- Kotlin and Swift must keep their Expo modules unavailable until the Rust implementation and both platform test suites are complete.

## Secret boundary

Kotlin/Swift native UI may pass private mnemonic/share inputs directly to this FFI using native-owned buffers. JavaScript/React Native must never call this ABI directly or receive mnemonic phrases, share bytes, roots, child private keys, signing password segments or reusable authorization tokens.

The only JavaScript-facing values remain opaque session IDs, public addresses and signed public transaction artifacts. Native code must independently enforce the root-domain discriminator so a wallet-BIP39 session cannot be used as a Vault-NXMS-V2 session or vice versa.

## Intended implementation sequence

1. Complete dependency and audit-scope approval.
2. Implement secure randomness, memory ownership/zeroization, HKDF, BIP-32 secp256k1, SLIP-0010 Ed25519 and NXMS V2 Shamir behind typed root domains.
3. Add chain-specific parsing, derivation, address encoding, signing and signature verification for Ethereum, BNB Smart Chain, TRON, Bitcoin and Solana.
4. Match independently generated known-answer vectors on Rust, Android and iOS.
5. Complete native share ceremony, cross-device restore and adversarial isolation tests.
6. Only then change capability reporting from unavailable to available after security review.

No production or testnet Vault secret operation is enabled by this scaffold.
