# NovaX Vault ↔ WDK five-chain integration contract

**Status: design/compatibility audit only. No WDK Vault signer is enabled.**

## Pinned application package set inspected

| Component | Pinned version | Lockfile observation |
|---|---:|---|
| `@tetherto/wdk` | `1.0.0-beta.24` | resolves `@tetherto/wdk-wallet@1.0.0-beta.28` |
| EVM (ETH + BNB) | `1.0.0-beta.29` | resolves base wallet beta.28 |
| TRON | `1.0.0-beta.21` | resolves base wallet beta.28 |
| Solana | `1.0.0-beta.24` | resolves base wallet beta.28 |
| Bitcoin | `1.0.0-beta.17` | resolves a nested `@tetherto/wdk-wallet@1.0.0-beta.17` |

This version split matters. The current WDK shared signer contract is documented in later base-wallet releases, but Bitcoin is pinned to a separate older base-wallet copy. A direct root dependency upgrade does not upgrade the nested copy inside a concrete wallet module.

## Chain-by-chain integration boundary

- **Ethereum:** WDK EVM may orchestrate RPC, fee estimation, transaction construction and broadcast. Vault derivation and transaction signing must stay in the native engine.
- **BNB:** Reuse the EVM transaction format and account implementation, but preserve NovaX's separate BNB derivation domain and network/account binding.
- **TRON:** WDK TRON may orchestrate provider and transaction construction; native Vault must derive the key and sign only after native canonical transaction review.
- **Solana:** WDK Solana may orchestrate RPC and transaction construction; native Vault must retain Ed25519 key material and sign the canonical message/transaction natively.
- **Bitcoin:** The pinned BTC module uses a nested base-wallet beta.17 copy. Do not assume it supports the newer shared external-signer contract. Native Vault must own PSBT parsing, input/output review and signing. WDK BTC can be used for read-only/provider tasks until the exact installed module's signer and signed-PSBT submission behavior is proven.

## Why a generic ISigner adapter is not yet enabled

The documented WDK `ISigner` surface includes `derive`, `getAddress`, `sign(message)`, `dispose`, and nullable `keyPair` / `path`. WDK `signTransaction(tx)` is an account-level method, not an `ISigner` method. The concrete wallet module must actually support signer injection; the base interface alone is not proof.

NovaX must not:
- pass Vault root bytes, BIP-39 seed, private keys, share bytes or password into `new WDK(seed)` or any JS signer;
- return a non-null `keyPair` containing private material;
- allow generic message signing to bypass the native three-segment transaction authorization;
- let WDK's own signing implementation bypass native transaction canonicalization and review;
- rely on a root-level `@tetherto/wdk-wallet` version to change a concrete module's nested dependency.

## Required native transaction adapter

The supported integration shape is:

1. WDK constructs or fetches unsigned chain transaction data using the pinned module's public transaction/provider APIs.
2. A chain-specific NovaX adapter serializes the exact unsigned transaction/PSBT/message to canonical bytes and tags chain, network and account index.
3. The adapter passes only that unsigned payload to `authorizeAndSignTransaction`.
4. The native engine independently parses/canonicalizes it, computes the digest, shows the native review, collects the three password segments natively, and signs with native-held keys.
5. The adapter validates the returned signed artifact against the reviewed digest and submits/broadcasts it through a supported WDK/provider method only after explicit user authorization.

Every chain adapter needs integration tests proving the transaction bytes WDK constructs are exactly those the native engine reviews and signs. If a concrete module cannot accept a native-produced signed artifact without exposing key material or invoking its own signer, keep that module read-only/provider-only for Vault until a safe adapter is implemented.

## Release blockers

- Exact package-version signer compatibility matrix for all five chains.
- Native derivation and signing implementations and frozen vectors.
- EVM/BNB, TRON, BTC PSBT, and Solana transaction serializers/parsers with mutation tests.
- Cross-platform address/signature parity.
- Native transaction password UI and digest-bound authorization.
- No keyPair/private-key/seed leakage into JS, WDK, logs, analytics, crash reports, storage or network.
- Physical-device tests and independent security review.

The WDK documentation used for this audit describes the shared signer contract and warns that support depends on each concrete module/version. It also distinguishes account-level `signTransaction(tx)` from `ISigner.sign(message)`. NovaX must validate its exact pinned modules rather than infer compatibility from the base interface.
