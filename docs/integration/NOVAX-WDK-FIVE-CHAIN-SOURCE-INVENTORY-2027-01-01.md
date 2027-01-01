# NovaX five-chain WDK source inventory and fusion execution — 2027-01-01

**Status:** Source inspection completed for the currently pinned official modules. This is not a claim that Vault signer integration or five-chain signing is complete.

## 1. Repository and package baseline

NovaX already contains:
- Git submodule `vendor/tetherto-wdk` at commit `d173d89020f8c0a46e096f79c89fd7487a9ce816`.
- Mobile dependencies for WDK Core and all four official chain packages.
- `packages/mobile/wdk.config.js` selecting exactly five product networks: Bitcoin, Ethereum, BNB (same EVM module), TRON and Solana.
- A config test that prevents Spark/TON/Aptos and the WDK React Native seed-backed provider from being reintroduced.

Current package pins read from package manifests and NovaX lock/config:
| Product chain | Official WDK package | NovaX pin | Current source capability evidence |
|---|---|---:|---|
| Ethereum | `@tetherto/wdk-wallet-evm` | `1.0.0-beta.29` | EVM account, native/token operations, transaction signing, EIP-1559 via ethers; exported `ISignerEvm` custom signer contract |
| BNB Smart Chain | Same EVM package | `1.0.0-beta.29` | Reuse EVM implementation with explicit BNB chain/network config and chain-ID binding; separate NovaX network policy |
| TRON | `@tetherto/wdk-wallet-tron` | `1.0.0-beta.21` | TRX, TRC-20, arbitrary smart-contract/prebuilt TronWeb transactions, resource/fee quote, chain-specific `ISignerTron` |
| Bitcoin | `@tetherto/wdk-wallet-btc` | `1.0.0-beta.17` | UTXO data, PSBT build/sign/broadcast, BIP-84/BIP-44, fee selection, `ISignerBtc.signPsbt` |
| Solana | `@tetherto/wdk-wallet-solana` | `1.0.0-beta.24` | SOL, SPL and Token-2022 transfers; transaction message handling; fee/rent/transfer-fee quote; `ISignerSolana` |

WDK Core is pinned to `@tetherto/wdk@1.0.0-beta.24`. The WDK Core and EVM/TRON/Solana modules resolve `@tetherto/wdk-wallet@1.0.0-beta.28`; the pinned Bitcoin module currently resolves a nested `@tetherto/wdk-wallet@1.0.0-beta.17`. This is a material version/API compatibility risk. Do not paper over it with a root-level override.

All four chain packages and WDK Core declare Apache-2.0 in their package manifests. Any copied/extracted source must preserve Tether copyright notices, Apache license text, NOTICE files where present, and a source/version attribution record. Re-check the actual pinned tarball and all transitive dependency licenses before shipping.

## 2. Important source-level findings

### Custom signer is the intended integration point, not stock WDK private-key signers

The official packages expose chain-specific signer contracts:
- EVM: `ISignerEvm.signTransaction(tx)`, typed-data and authorization methods.
- TRON: `ISignerTron` and TRON-specific transaction signing.
- Bitcoin: `ISignerBtc.signPsbt(psbt)`; caller finalizes the partially signed PSBT.
- Solana: `ISignerSolana` and transaction-byte signing.

The stock private-key signer implementations expose private-key material through their `keyPair` while live. They are **not approved** for NovaX Vault custody. Never pass NXMS shares, Vault Root, mnemonic or derived private key into WDK's seed/private-key signer constructors or `new WDK(seed)`.

NovaX must implement chain-specific native-backed adapters. The JS/WDK layer may carry only public address/path metadata, opaque session handle, unsigned public transaction payload and signed public artifact. Any adapter that needs a private key in JS is rejected.

### Chain coverage is not equivalent to NovaX transaction review

- EVM module reuses ethers and has ERC-20/account operations, but NovaX must still independently decode every supported calldata selector, approval, permit/authorization and contract effect. Unknown or multi-effect calls must fail closed.
- BNB is not a new cryptographic engine: use the EVM module with explicit chain ID 97 for the current BNB testnet, and keep Ethereum Sepolia chain ID 11155111 separate.
- TRON module documents TRC-20, arbitrary contract calls and fee/resource quoting. NovaX still needs strict protobuf/canonical transaction review and exact effect decoding before native signing.
- Bitcoin module builds/signs PSBT and handles UTXO/fee selection. NovaX must independently verify every input, output, change output, fee, network, script and sighash. Ordinals/Runes remain separate protocol adapters.
- Solana module documents classic SPL and Token-2022. Its README explicitly rejects some Token-2022 cases (for example unsupported transfer-hook/confidential-transfer configurations) and describes extension-specific behavior. NovaX must mirror/review these constraints and reject unsupported extensions before authorization.

## 3. Five-chain network configuration currently present

Current NovaX test networks:
- Ethereum Sepolia — chain ID 11155111.
- BNB Chain Testnet — chain ID 97.
- TRON Shasta.
- Bitcoin Testnet.
- Solana Devnet.

The current mobile WDK config maps ETH and BNB to the EVM package, with one module each for TRON, BTC and SOL. Existing test `vault-wdk-config.test.js` checks this five-module selection and prevents accidental Spark/TON/Aptos or seed-backed React Native provider reintroduction.

## 4. Integration decision

WDK should supply reusable public-chain orchestration and chain primitives wherever the exact API is proven:
- public RPC/provider calls, balances and history;
- unsigned transaction/PSBT/message construction;
- fee/resource estimation and UTXO/blockhash lookup;
- chain codecs, serialization helpers and supported token operations;
- submission of an exact NovaX-signed artifact and confirmation polling, if the pinned API permits it without invoking a WDK signer.

NovaX Rust/native remains authoritative for:
- NXMS V2 and Shamir recovery;
- Root and child-key derivation/lifetime;
- transaction canonicalization, complete effect review and asset eligibility;
- 0.7% gross-to-net fee computation and atomic route validation;
- three-segment authorization, one-time digest binding;
- final signature generation and independent signature verification.

Do not call WDK account `sendTransaction()` for Vault spends if it invokes a WDK-owned signer or combines construction/signing/broadcast in a way that bypasses NovaX review. Prefer WDK unsigned build/quote primitives plus a separate exact-artifact broadcast method.

## 5. Current status (evidence-based)

| Work item | Status |
|---|---|
| Official WDK repos/packages identified | Source-inspected |
| WDK submodule and five mobile packages already present | Confirmed in repository |
| Five-chain worklet selection | Configured and contract-tested |
| Per-chain module API/custom signer source inspection | Initial source inspection completed |
| Version compatibility (especially BTC nested base wallet beta.17) | Open blocker |
| Exact tarball SRI, full dependency/license/security audit | Not completed |
| Native-backed five-chain signer adapters | Not implemented/accepted |
| WDK unsigned transaction -> NovaX native review -> sign -> exact broadcast integration | Not implemented/accepted |
| Full five-chain parser and independent verifier | Not completed |
| Five-chain testnet end-to-end | Not completed |

## 6. Next implementation order

1. Resolve the BTC beta.17/base-wallet beta.17 signer API compatibility; compare exact package tarball, changelog, lockfile integrity and tests before any upgrade.
2. Build an EVM/BNB proof-of-concept native signer adapter using only a test native signer and deterministic vectors; verify exact transaction bytes and chain IDs. Do not expose real Vault keys to JS.
3. Build TRON adapter proof, then Bitcoin PSBT adapter, then Solana transaction-message adapter.
4. Add WDK-built unsigned transaction fixtures for native coin and token transfers, plus malformed/unknown-selector/unsupported-extension cases.
5. Add exact signed-artifact broadcast tests and independent chain-native signature verification.
6. Only after adapters work, migrate/reuse the needed WDK parsing/codec/source subsets in the native design where JS/Bare runtime is not an acceptable trust boundary.
7. Keep `nx_core_is_available() == 0` and mobile release builds disabled until all NovaX Vault gates and five-chain testnet checks pass.

## 7. Official source references

- WDK Core: https://github.com/tetherto/wdk
- EVM: https://github.com/tetherto/wdk-wallet-evm
- TRON: https://github.com/tetherto/wdk-wallet-tron
- Bitcoin: https://github.com/tetherto/wdk-wallet-btc
- Solana: https://github.com/tetherto/wdk-wallet-solana
- Wallet module overview: https://docs.wdk.tether.io/sdk/wallet-modules/
