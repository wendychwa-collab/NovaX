# NovaX Vault exact five-chain network binding

**Implementation status: TypeScript boundary guards added; native enforcement and chain transaction adapters remain incomplete. Vault stays disabled.**

## Why a generic network label is insufficient

The value `testnet` alone does not distinguish Ethereum Sepolia from BNB Chain Testnet, TRON Shasta or Bitcoin Testnet. Signing authorization, address derivation and the signed artifact must bind to an exact chain/network identifier.

## Current NovaX test identities

| Chain | Network label | Exact network ID | Payload |
|---|---|---|---|
| Ethereum | testnet | `eip155:11155111` | EVM transaction |
| BNB Chain | testnet | `eip155:97` | EVM transaction |
| TRON | testnet | `tron:shasta` | TRON transaction |
| Bitcoin | testnet | `bip122:000000000933ea01ad0ee984209779ba` | PSBT |
| Solana | devnet | `solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG` | Solana transaction |

## Code changes

- `VaultNetworkId` is part of the native engine contract, derivation profile, transaction request and signed artifact.
- The WDK/public gateway account and unsigned transaction types carry the exact network ID.
- `vault-network-identity.ts` freezes the supported test-network map and rejects chain/network or payload-type mismatches.
- The JS wrapper performs an early validation before native derivation/signing and verifies that the returned signed artifact matches the requested chain/network.

## Native implementation requirements

These JS guards are defense in depth, not the security boundary. Kotlin and Swift must independently validate the same exact network ID, parse the unsigned transaction, derive the transaction digest, bind the native review/password authorization to chain + network ID + account + digest, and include the exact network ID in the signed artifact. Native transaction parsers must reject wrong-chain payloads, chain-ID mutation, account mutation, and replay across networks.

WDK remains public-data-only. It may construct unsigned transactions and broadcast a user-authorized native signed artifact only after exact artifact validation. It must never receive Vault root material, share phrases/bytes, seed, private key, derivation intermediates, transaction password or reusable signing authorization.

## Release boundary

This change does not implement native cryptography, transaction parsing, or WDK signed-artifact submission. It does not enable Vault. All five-chain native implementation, cross-platform vectors, adversarial mutation tests, physical Android/iOS drills and independent security review remain required.
