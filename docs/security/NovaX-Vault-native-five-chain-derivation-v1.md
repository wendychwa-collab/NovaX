# NovaX Vault V1 native five-chain derivation profile

Status: **FROZEN FOR IMPLEMENTATION — SCHEME A.** The complete normative profile is [NovaX Vault Derivation Profile v1 — Scheme A](./NovaX-Vault-derivation-profile-v1-SCHEME-A-FROZEN.md).

## Frozen root-to-master mapping

- The 32-byte root reconstructed from the original NXMS V2 Shamir ceremony is passed directly as the seed message to standard BIP-32 master-key generation for secp256k1 chains. Standard BIP-32 uses HMAC-SHA512 with key `Bitcoin seed`.
- The same 32-byte root is passed directly as the seed message to standard SLIP-0010 Ed25519 master-key generation for Solana. Standard SLIP-0010 uses HMAC-SHA512 with key `ed25519 seed`.
- No per-chain HKDF or custom pre-derivation layer is permitted in v1.
- ETH and BNB Smart Chain share coin type 60 and therefore the same account key/address for the same Vault/account index. Chain ID remains mandatory in transaction parsing and signing.
- TRON uses coin type 195. Bitcoin v1 is testnet-only, BIP-84 coin type 1, native SegWit v0 P2WPKH. Solana uses SLIP-0010 Ed25519 coin type 501 and Devnet test acceptance.

## Frozen paths

| Chain | Path | v1 policy |
|---|---|---|
| Ethereum | `m/44'/60'/{accountIndex}'/0/0` | Sepolia acceptance |
| BNB Smart Chain | `m/44'/60'/{accountIndex}'/0/0` | Testnet chain ID 97 |
| TRON | `m/44'/195'/{accountIndex}'/0/0` | Shasta acceptance |
| Bitcoin | `m/84'/1'/{accountIndex}'/0/0` | Testnet only |
| Solana | `m/44'/501'/{accountIndex}'/0'` | Devnet acceptance |

## Implementation status

This is a frozen protocol decision, **not an implementation claim**. The Rust C ABI address derivation and transaction signing functions remain unimplemented; `nx_core_is_available()` remains fail-closed. No production address, signature, testnet transfer or mobile app release may be accepted until reviewed dependencies, independent KATs, negative tests, Rust implementation, Android JNI and iOS Swift FFI parity, Vault UI, authorization, Shield/WDK integration and internal security gates all pass.

No ordinary BIP-39 wallet functionality is part of NovaX. Vault recovery remains exclusively the original same-ceremony NXMS V2 Shamir shares meeting the original threshold. No external cryptographic audit is required by the current product direction; internal findings and evidence remain release blockers.
