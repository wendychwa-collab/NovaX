# NovaX Vault × Tether WDK integration boundary — 2027-01-01

## Decision

NovaX is Vault-only. Tether WDK is a chain module / public-network adapter, never a seed manager for NovaX.

**Prohibited:** `new WDK(vaultRoot)`, passing NXMS words/shares/root bytes to WDK, creating a WDK BIP-39 seed, using `WdkAppProvider` / React Native Core wallet inventory as Vault lifecycle, invoking WDK `sendTransaction()` for a Vault spend, or allowing WDK's own signer implementation to hold Vault private keys.

WDK's documented `new WDK(seed)` constructor accepts a BIP-39 phrase or raw BIP-32 master seed. Both are incompatible with the NovaX Vault secret boundary. WDK's chain modules expose signer-aware extension points in their newer releases, so the intended integration is application-owned, native-backed chain signers with no key export.

## Runtime ownership

1. **Native Vault engine (Rust, called from Kotlin/Swift):** owns NXMS V2 decoding, original k-of-n validation/reconstruction, root lifetime, chain child-key derivation, transaction parsing/review, signature generation, and secure disposal.
2. **WDK chain modules:** public RPC/indexer operations, address-bound balance/history reads, fee/UTXO/blockhash lookups, chain-specific unsigned transaction population/serialization, and broadcast/receipt polling. They receive only public addresses, public transaction inputs, and public signed artifacts.
3. **Nova Shield:** inspects the exact fully populated unsigned transaction. It produces a signed one-transaction receipt bound to the canonical transaction digest. Shield remains advisory for ordinary risk findings; cryptographic receipt/digest mismatch is a signing-integrity failure.
4. **Native-backed WDK signer adapter:** an app-owned signer object implementing the exact chain-specific WDK signer contract. It exposes public address/derivation operations and routes transaction signing to the native Vault bridge. `keyPair` must be `null`; no private key, seed, root or share buffer may be exposed. A signer callback may carry only a public transaction object, session identifier and one-transaction Shield receipt/digest.
5. **Broadcast:** after native signing, the adapter returns a chain-native signed artifact. A separate explicit broadcast operation submits that exact artifact; it must not rebuild, mutate or re-sign the transaction.

WDK's base `ISigner` is not sufficient by itself for every chain: EVM adds `ISignerEvm.signTransaction` / typed-data operations, and each concrete chain has its own signing semantics. NovaX must implement only the transaction capabilities it has reviewed. Message signing, typed data, DApp arbitrary signing, gasless and Spark are disabled until separately designed and audited.

## Five-chain module inventory in the current lockfile

| Chain | Current NovaX pin | WDK signer evidence / issue |
|---|---:|---|
| Ethereum + BNB Smart Chain | EVM beta.29 | EVM custom `ISignerEvm` is documented; must verify exact beta.29 package tarball and Bare runtime behavior. |
| TRON Shasta | TRON beta.21 | Current WDK docs say managers/accounts accept chain-specific signers; verify exact package interface and transaction canonicalization. |
| Solana Devnet | Solana beta.24 | Current WDK docs say manager/account accepts a Solana signer; verify exact package interface and fully-signed transaction relay. |
| Bitcoin Testnet | BTC beta.17 | **Known version mismatch:** this pin resolves base `wdk-wallet` beta.17. Current BTC docs show custom `ISignerBtc` and signer path handling in later releases (beta.19 current). Do not assume the pinned beta.17 has the same contract. Upgrade only after comparing package tarball, lockfile SRI, changelog, derivation/network behavior and tests. |

WDK core beta.24 and the EVM/TRON/Solana modules resolve `@tetherto/wdk-wallet` beta.28, while BTC beta.17 pins beta.17. This split is a concrete integration risk; do not paper over it by forcing a global dependency override.

## Changes in this integration pass

- Removed unused `@tetherto/wdk-react-native-core` from the mobile app. Its hooks/provider and persisted wallet inventory are not the NovaX Vault lifecycle.
- Removed the non-product Spark wallet and Spark native addon from mobile dependencies and the WDK worklet module selection.
- Restricted `wdk.config.js` to exactly Ethereum, BNB, TRON, Bitcoin and Solana.
- Added a static contract test that rejects accidental Spark/TON/Aptos module reintroduction and rejects WDK React Native wallet-provider reintroduction.
- Kept the WDK packages pinned for now; no blind mass-upgrade was performed.

These are real integration-boundary cleanup changes, **not** a completed native signer integration. The current native Rust ABI still returns `NotImplemented` and `nx_core_is_available() == 0`; Kotlin/Swift bridge implementations remain unavailable. Vault signing stays disabled.

## Required implementation gates

1. Audit and pin all five concrete module tarballs and signer contracts. Resolve the BTC beta.17/base-wallet beta.17 mismatch first.
2. Implement native-backed signer adapters per chain. No seed constructor, no `keyPair.privateKey`, no JS key material.
3. Prove exact path/address compatibility with independent known-answer vectors. In particular BTC testnet network/coin type and Solana hardened path must match the pinned module configuration.
4. Build unsigned transactions with WDK, canonicalize and scan the exact payload with Shield, then ask native Vault to parse and verify the receipt/digest before signing.
5. Relay only the native-signed artifact with the matching chain/network identity. Test replay, payload substitution, wrong chain, wrong account, wrong fee and wrong receipt rejection.
6. Implement Rust Shamir/root/derivation/signature operations, Kotlin JNI and Swift bridge; add shared JSON KATs across Rust/Kotlin/Swift and WDK serialization.
7. Prove zero secret egress across WDK worklets, RPC, analytics, crash reports, logs, storage and native memory lifecycle.
8. Only after all above pass, build/install/launch Android and iOS. Preserve existing successful artifacts; do not rebuild completed artifacts without a newly approved source change.

## Source references

- WDK constructor accepts mnemonic or raw BIP-32 seed: https://docs.wdk.tether.io/sdk/core-module/api-reference/
- WDK account `signTransaction()` returns a signed payload without broadcasting: https://docs.wdk.tether.io/sdk/core-module/guides/transactions/
- WDK base signer contracts and version mapping: https://docs.wdk.tether.io/sdk/core-module/api-reference/
- EVM custom signer contract: https://docs.wdk.tether.io/sdk/wallet-modules/wallet-evm/api-reference/
- BTC current custom signer and release history: https://wdk.tether.io/developers/blocks/wdk-wallet-btc
- TRON chain-specific signer support: https://docs.wdk.tether.io/sdk/wallet-modules/wallet-tron/
- Solana signer support and derivation: https://docs.wdk.tether.io/sdk/wallet-modules/wallet-solana/
