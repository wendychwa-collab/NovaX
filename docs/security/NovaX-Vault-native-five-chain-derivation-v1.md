# NovaX Vault V1 native five-chain derivation profile

Status: **BLOCKED / NOT IMPLEMENTED**.

## Why this proposal is blocked

The former HKDF-per-chain proposal in this file conflicts with the current vault-native-key-engine contract and NovaX five-chain derivation/signing profile:
- The TypeScript contract and signing profile intentionally give Ethereum and BNB Smart Chain the same BIP-32 account path/address.
- The withdrawn proposal derives separate HKDF outputs for Ethereum and BNB, which would produce different keys and addresses.
- The exact mapping from the 32-byte NXMS Vault root to BIP-32 / SLIP-0010 master input has not been frozen consistently across all normative documents.

Do not implement the former HKDF construction, and do not silently select a replacement. This is a key-derivation protocol decision that must be resolved before five-chain KAT generation or any Vault address is created.

## Current shared constraints

- NovaX is Vault-only. There is no ordinary BIP-39 wallet feature in this product.
- Vault recovery is exclusively the original NXMS V2 Shamir k-of-n share set.
- Root, shares, child private keys and payment authorization remain native-only.
- The currently defined path identifiers are recorded in the TypeScript native key-engine contract and the five-chain derivation/signing profile; they remain profile proposals until root-to-master derivation is frozen.
- Five-chain transaction parsing, signing and verification are not implemented. The Rust address and signing ABI functions remain closed.

## Required resolution

Before implementation, freeze one consistent specification for:
1. Root-to-BIP-32 master seed construction for secp256k1 chains.
2. Root-to-SLIP-0010 master seed construction for Solana.
3. Whether ETH and BNB share identical key/address derivation (the current contract says yes).
4. Bitcoin testnet-only path/network binding.
5. Exact chain-specific transaction signing formats and KAT provenance.

Until this is resolved, no five-chain derivation code, addresses, signatures or testnet transfers may be marked accepted.
