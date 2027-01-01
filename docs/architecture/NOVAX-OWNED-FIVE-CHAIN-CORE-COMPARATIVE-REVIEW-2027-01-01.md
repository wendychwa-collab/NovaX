# NovaX Native Five-Chain Core — Open-Source Comparative Review and Ownership Plan

Date: 2027-01-01
Branch: fix/vault-secret-boundary-kat
Status: research baseline; no third-party source is approved for direct inclusion by this document.

## Executive decision

NovaX will own wallet orchestration, the Vault boundary, transaction review, authorization, signer boundary, fee policy and final five-chain adapters. Third-party projects are protocol references and selective, license-cleared implementation sources only. Do not import a complete wallet framework or its seed/key lifecycle.

The five networks remain Ethereum, BNB Smart Chain, TRON, Bitcoin on-chain UTXO/PSBT, and Solana. Android/iOS are the product targets. Browser/Web remains deprioritized.

## Current repository evidence (not a release claim)

- Rust crate: native/novax-crypto-core, producing rlib/staticlib/cdylib.
- Native code currently contains NXMS frame/dictionary, Shamir, key derivation, a transaction review/one-time authorization module, EVM parser, EVM builder and standalone EVM ABI decoder.
- evm_parser.rs currently accepts plain unsigned EIP-1559 native transfers for Sepolia (11155111) and BNB testnet (97); it rejects non-empty calldata and non-empty access lists.
- evm_builder.rs constructs unsigned type-2 transactions only. It has no signer and does not broadcast.
- evm_abi.rs decodes selected ERC-20/BEP-20 transfer, approve and transferFrom selectors but is not yet integrated into the parser's complete review facts.
- transaction_pipeline.rs has chain-neutral review digest and one-time authorization primitives, but it is private and not yet connected to a complete five-chain signing flow.
- Cargo.toml does not yet declare a direct approved secp256k1 signer dependency. k256 0.13.4 exists transitively in Cargo.lock and remains a candidate only.
- nx_core_is_available() still returns 0. The authorized signing entry point remains NotImplemented.
- No complete TRON, Bitcoin or Solana native transaction parser/signer/verifier has been accepted.
- No end-to-end five-chain testnet signing/broadcast or current Vault mobile release build is claimed.

## Comparative source shortlist

This is a first-pass technical comparison, not a completed security audit. Before any source is copied, pin an exact release/commit and inspect source, license, NOTICE/copyright, transitive dependencies, advisories, tests and mobile target behavior.

| Candidate | Primary value | Platform | Initial licensing evidence | NovaX decision |
|---|---|---|---|---|
| Tether WDK (tetherto/wdk, wdk-wallet-*) | Unified chain APIs, public RPC orchestration, unsigned tx/PSBT construction, fee estimation | TypeScript/Bare/React Native | Existing NovaX inventory records Apache-2.0 for pinned official packages; re-verify each artifact | Primary extraction/reference baseline; exclude stock seed/private-key signer and seed lifecycle |
| Trust Wallet Core (trustwallet/wallet-core) | Broad chain primitives, C ABI, Swift/Kotlin bindings, serialization/address/crypto comparisons | C++ core with C/Swift/Kotlin interfaces | Repository states Apache-2.0 | Cross-validation oracle and possible isolated source; do not adopt whole framework without boundary review |
| Bitcoin Dev Kit (bitcoindevkit/bdk) | Descriptor wallet model, UTXO selection, PSBT construction/finalization, miniscript | Rust | Apache-2.0 OR MIT | Preferred Bitcoin design reference; evaluate narrow crates and exact MSRV/dependency graph |
| rust-bitcoin + rust-psbt | Bitcoin protocol data structures, transaction encoding, scripts, addresses, PSBT v0/v2 | Rust | Confirm exact crate/repository license at pinned revision | Strong low-level Bitcoin reference; independent vectors against Bitcoin Core required |
| Anza Solana SDK (anza-xyz/solana-sdk) | Solana message/transaction/instruction model, account metas, blockhash and signature semantics | Rust | Current repository metadata/docs indicate Apache-2.0; verify pinned artifacts | Preferred protocol reference for native Solana parsing; avoid importing client/RPC stack into secret boundary |
| Solana Kit (anza-xyz/kit) | Modern TypeScript transaction-message, codecs and signer abstractions | TypeScript | Verify exact package license and dependency tree | Compare WDK Solana builder/serialization; not a native signer boundary |
| TRON Trident (tronprotocol/trident) | Protobuf/gRPC transaction construction, ABI/TRC-20 operations, transaction signing and resource semantics | Java | License must be confirmed from exact repository/tag before copying | Protocol oracle and fixture generator; prefer native Rust protobuf/protocol implementation |
| TRON official wallet API/protocol docs | raw_data serialization, txID = SHA-256(raw_data), secp256k1 signature attachment, broadcast behavior | Protocol/API documentation | Documentation terms, not source-code license | Mandatory independent behavior reference; cross-check Trident and WDK |
| RustCrypto k256 / Rust secp256k1 | ECDSA low-S, public-key recovery, deterministic signing and verification | Rust | k256 is Apache-2.0 OR MIT; exact crate checksum/source and target compatibility still need verification | Candidate only; select one backend after security review and Android/iOS cross-target build |

### Key comparison findings

1. Trust Wallet Core has broad chain coverage and mobile integration evidence, but is C++ and much larger than NovaX's needed trust boundary. Treat it as a cross-validation oracle and a possible source for isolated, license-cleared primitives only.
2. BDK + rust-bitcoin + rust-psbt offer the strongest Rust-native Bitcoin path. NovaX should own spend policy and review record, and may depend on narrowly scoped protocol crates only after dependency/license/security review.
3. Anza Solana SDK is the protocol reference for transaction/message semantics. NovaX must explicitly decode every instruction and relevant account meta; never approve a message based only on a decoded top-level transfer label.
4. TRON Trident provides a useful protocol comparison, especially protobuf and TRC-20 behavior, but it is a Java SDK. The native implementation should be Rust-first and checked against independent Trident-generated fixtures and official protocol behavior.
5. WDK remains useful for unsigned construction, RPC and fee/resource data, but its stock wallet lifecycle and signer are outside NovaX's Vault boundary. The BTC module's nested wdk-wallet beta.17 versus common beta.28 mismatch remains unresolved; do not force an override without proving compatibility.

## NovaX-owned target architecture

### A. Shared Rust core
- Vault: NXMS V2 framing/dictionary, Shamir k-of-n, root/session lifecycle, zeroization, recovery integrity.
- Key derivation: explicit chain/domain-separated derivation interfaces; no mnemonic or root material leaves Rust.
- Cryptography: one reviewed secp256k1 backend for EVM/TRON/BTC and one reviewed Ed25519 backend for Solana; independent verify APIs and fixed vectors.
- Transaction envelope: typed network, account, sender, all recipients/outputs, asset identity, amount, fee, change, nonce/replay context, expiry and serialized-payload digest.
- Review: strict canonical parser, decoded effects, asset qualification, 0.7% net-deducted fee calculation and chain-specific atomicity checks.
- Authorization: native three-segment verifier proof, one-time short-lived digest binding; reparse exact payload before signing.
- Shield: advisory warnings only; never alters or blocks the user's transfer intent. Parser/integrity/auth failures remain fail-closed.

### B. Five chain adapters
- EVM shared engine: Ethereum + BNB chain IDs, RLP/type-2 serialization, native transfer, ERC-20/BEP-20 transfer/approve/transferFrom and subsequent permit/multicall support only when fully decoded.
- TRON: canonical protobuf/raw_data decode, owner/permission checks, TAPOS/reference and expiration checks, txID, TRX/TRC-20 effects, resource/fee review.
- Bitcoin: native on-chain UTXO, descriptor/script policy, PSBT v0/v2, all-input/all-output/change/sighash/fee validation. Lightning is not in scope.
- Solana: legacy and versioned messages, address lookup table resolution, all instructions/program IDs/account metas, SPL and Token-2022 extensions, blockhash and fee/rent effects.
- Every adapter implements the same conceptual contract: build unsigned -> parse/review -> authorize -> sign in Rust -> independently verify -> serialize signed artifact -> broadcast exact bytes -> confirm.

### C. Mobile boundary
Kotlin/JNI and Swift/FFI call the same Rust implementation. JS/WDK may carry public transaction bytes, public metadata and opaque session handles only. No Vault shares, root, mnemonic, private key, derivation intermediate, password segment or authorization token may cross JS, RPC, analytics, logs or crash reporting.

## Extraction and reuse rules

For every copied, adapted or rewritten source module, add a ledger row with:
- upstream repository URL, exact commit/tag/package version and exact source file paths;
- SPDX license, copyright/NOTICE obligations, transitive dependency license report;
- source archive checksum/SRI and lockfile checksum;
- copied lines vs clean-room rewrite vs protocol-only reference classification;
- local patch/diff, NovaX module owner, upstream update/reconciliation policy;
- security advisories/audit version correspondence and unresolved findings;
- deterministic positive/negative vectors, fuzz/property tests, Android/iOS build/runtime results.

No code from GPL/AGPL or unclear-license sources may enter the proprietary/commercial NovaX codebase without an explicit licensing decision. A public GitHub repository is not automatically reusable.

## Required implementation order

1. EVM/BNB finish the active slice: integrate ABI effects into parser and review model; add sender/chain/network/access-list/calldata binding; review exact k256 source archive and checksum; implement native secp256k1 sign + independent recover/verify; fixed vectors for Sepolia and BNB testnet; end-to-end unsigned->review->authorization->sign->verify->serialize tests.
2. TRON native adapter: protobuf canonical parser and builder, txID, TRX/TRC-20 effect decoder, secp256k1 signer/verifier, Shasta fixtures and negative tests.
3. Bitcoin native adapter: resolve BDK/rust-bitcoin/rust-psbt selection and licenses; UTXO selection/PSBT parse/build/finalize; fee/change/sighash policy; Bitcoin testnet vectors.
4. Solana native adapter: Anza message model comparison; legacy/v0 parsing, lookup table resolution, instruction/effect review, Ed25519 sign/verify; Devnet fixtures.
5. Cross-chain conformance: common API contract, fixed KATs, malformed payload tests, mutation/replay tests, fuzzing and cross-implementation comparisons against Trust Wallet Core/BDK/Trident/Anza/WDK where appropriate.
6. Native integration and leakage audit: Kotlin/JNI + Swift/FFI, native memory lifecycle, no-secret telemetry/RPC audit, interruption/background/expiry/recovery tests.
7. Only after all eight Vault acceptance gates and all five testnet paths pass, create new Android/iOS builds from the same commit. Do not reuse retired packages or prematurely enable signing.

## Immediate blockers to keep visible
- EVM token decoder is not yet connected to parser/review/UI.
- EVM signer and independent verifier are not implemented; k256 not approved.
- TRON, Bitcoin and Solana native parsers/signers/verifiers remain incomplete.
- Exact dependency and license audit for third-party extracted code is incomplete.
- WDK Bitcoin module base-wallet version mismatch remains open.
- No five-chain end-to-end testnet evidence; no current Vault APK/IPA build is authorized.

## Public source references
- WDK overview: https://wdk.tether.io/blog/introduction-to-wdk-wallet-development-kit
- Trust Wallet Core: https://github.com/trustwallet/wallet-core
- BDK: https://github.com/bitcoindevkit/bdk
- rust-bitcoin: https://github.com/rust-bitcoin/rust-bitcoin
- rust-psbt: https://github.com/rust-bitcoin/rust-psbt
- Anza Solana SDK: https://github.com/anza-xyz/solana-sdk
- TRON Trident: https://github.com/tronprotocol/trident
- TRON transaction signing flow: https://developers.tron.network/docs/api-signature-and-broadcast-flow
- RustCrypto k256: https://github.com/RustCrypto/elliptic-curves/tree/master/k256