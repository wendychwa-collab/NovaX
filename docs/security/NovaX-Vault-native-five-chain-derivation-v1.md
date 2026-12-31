# NovaX Vault V1 native five-chain derivation profile

Status: **SPECIFICATION DRAFT — NOT IMPLEMENTED / Vault remains disabled**.

## Separation

The 256-bit random Vault root is independent of every BIP-39 wallet seed. No ordinary wallet runtime, WDK mnemonic constructor, password, cloud artifact, or BIP-39 conversion may participate.

The native key engine owns the root and all derived key material. JavaScript may submit a public transaction request and receive a public address or signed transaction artifact; it must never receive the root, chain seed, private key, or intermediate derivation material.

## Versioned derivation construction

For each `(chain, network, accountIndex)` tuple:

1. Native code obtains the 32-byte root only after original NXMS-2 share recovery.
2. Run HKDF-SHA-512 with IKM = 32-byte root; salt = UTF-8 `NovaX/Vault/Derivation/V1`; info = UTF-8 `NovaX/Vault/Chain/<chain>/Network/<network>/Account/<accountIndex>`; output length = 64 bytes.
3. For secp256k1 chains, treat the 64-byte output as the BIP-32 seed and use the exact chain path below.
4. For Solana, treat the 64-byte output as the SLIP-0010 Ed25519 seed and use the exact hardened path below.
5. Native code derives the account key, computes the public address, signs locally, and zeroizes root-derived buffers on every exit path.
6. Chain-domain separation means BNB and Ethereum use separate HKDF info strings even though both use the EVM coin type and compatible transaction formats.

This is a NovaX-specific derivation profile. It is not a BIP-39 mnemonic seed and cannot be restored by a normal wallet mnemonic. The KDF profile and all paths must be frozen with published deterministic test vectors before any account is created in production.

## Chain paths

| Chain | Curve / key algorithm | Path |
|---|---|---|
| Ethereum | secp256k1 / BIP-32 | `m/44'/60'/0'/0/{accountIndex}` |
| BNB Smart Chain | secp256k1 / BIP-32 | `m/44'/60'/0'/0/{accountIndex}` with distinct BNB HKDF domain |
| TRON | secp256k1 / BIP-32 | `m/44'/195'/0'/0/{accountIndex}` |
| Bitcoin mainnet | secp256k1 / BIP-32, BIP-84 P2WPKH | `m/84'/0'/0'/0/{accountIndex}` |
| Bitcoin testnet | secp256k1 / BIP-32, BIP-84 P2WPKH | `m/84'/1'/0'/0/{accountIndex}` |
| Solana | Ed25519 / SLIP-0010 | `m/44'/501'/{accountIndex}'/0'` |

## Native signing interface

The bridge contract is `packages/mobile/src/security/vault-native-key-engine.contract.ts`. It defines native creation that emits one X-share phrase page at a time; native restoration from original phrase + matching public descriptor pairs; address derivation for all five chains; EVM/BNB, TRON, Bitcoin PSBT and Solana signing; and explicit native `dispose()`.

No production native implementation exists yet. The interface file is a contract, not a claim of signing capability. The stock WDK private-key signer classes are not accepted because their live objects expose private key buffers. WDK may remain the account/transaction/RPC orchestration layer only if its custom signer boundary is proven not to export keys; otherwise native signing and WDK submission remain separate.

## Required test vectors and acceptance

- Fixed root test vector per chain/network/account with expected public address.
- HKDF info separation tests proving Ethereum and BNB do not share derived keys.
- BIP-32 / SLIP-0010 known-answer tests at the underlying derivation layer.
- Cross-platform byte-for-byte identical outputs on Android and iOS.
- Sign/verify tests for all five chains and invalid-transaction rejection.
- No key getter, serialization, bridge return, logging, crash report or telemetry exposure.
- Native memory wipe tests, lifecycle interruption tests and crash-dump review.
- Independent cryptographic review of the custom root-to-chain derivation construction.

## Release rule

Until the native engine, test vectors, physical-device tests and independent review pass, `NOVAX_VAULT_SIGNING_RELEASE_ENABLED` stays false. Do not silently substitute the BIP-39 WDK runtime.
