# NovaX Native Five-Chain Engine Extraction and Integration Plan

Date: 2027-01-01
Status: execution baseline; implementation and acceptance remain pending.

## Governing rule

WDK is an upstream source reference and extraction base, not NovaX's permanent wallet runtime architecture. NovaX must decompose and selectively absorb license-compatible protocol codecs, transaction builders, fee estimators, serialization, and public-chain adapters into NovaX-owned modules. Every extracted component must record upstream repository/package, exact version or commit, source path, license, local modifications, and upstream reconciliation strategy.

Never copy code whose license or provenance cannot be verified. Do not copy WDK wallet seed lifecycle or stock private-key signer into the Vault trust boundary.

## Mandatory trust boundary

- NXMS V2, Shamir, Vault Root, child-key lifecycle, three-segment credential verification, one-time authorization, transaction review and final signing remain NovaX-native.
- WDK-derived modules may handle public chain data, unsigned transaction construction, serialization, fee estimation, broadcast and lookup.
- WDK code must never receive Vault Root, shares, mnemonic phrases, private keys, derivation intermediates, payment credentials or authorization tokens.
- No JavaScript/mock signing fallback. Keep `nx_core_is_available() == 0` until all release gates pass.

## Ordered implementation

### 1. Ethereum and BNB (first)
- Extract/rewrite the WDK EVM transaction construction and canonical serialization pieces into a NovaX-owned EVM module.
- Keep network/chain-id separation explicit (Ethereum Sepolia 11155111; BNB testnet 97 during test phase).
- Add strict native parsing for supported unsigned transaction envelopes and decoded contract effects. Do not accept calldata/access lists until the native review model can display every effect.
- Integrate a NovaX Rust secp256k1 signer and independent signature verifier only after the selected crypto dependency's source archive, license, maintenance and deterministic vectors are reviewed.
- Test native transfer, ERC-20/BEP-20 transfer, approval, malformed calldata, wrong chain, replay, fee cap and signed serialization.

### 2. TRON
- Extract/rewrite required Protobuf transaction codecs and TRC-20 builders.
- Validate owner, contract, parameter bytes, permission/approval effects, expiration, TAPOS/reference fields, txID and resource/fee limits.
- Add native signer and independent verifier with fixed positive/negative vectors.

### 3. Bitcoin
- Resolve the current dependency mismatch before changing pins. package-lock currently records top-level `@tetherto/wdk@beta.24` requiring `@tetherto/wdk-wallet ^beta.28`; EVM/TRON/Solana modules use `wdk-wallet beta.28`, while `wdk-wallet-btc beta.17` explicitly depends on `wdk-wallet beta.17`. Do not force an override without proving API/runtime compatibility.
- Compare beta.17 and beta.28 wallet interfaces and Bitcoin module peer/runtime requirements.
- Extract/rewrite UTXO selection, PSBT parsing/serialization, fee and change calculations. Validate all inputs, outputs, scripts, change, dust and fee bounds before signing.
- Keep Ordinals/Runes outside the ordinary BTC transfer adapter.

### 4. Solana
- Extract/rewrite Message and Instruction decoding/building, SPL and Token-2022 instruction handling.
- Validate account metas, program IDs, mint identity, decimals, authority/delegate/freeze/close/transfer-hook extensions, blockhash and rent/fee effects.
- Reject unsupported Token-2022 extensions until explicitly decoded and reviewed.
- Add native Ed25519 signing and independent verification.

### 5. Shared engine
- Common model: unsigned payload -> canonical chain parser -> asset identity/eligibility -> user-visible review facts -> native credential verification -> one-time authorization -> reparse and digest equality -> NovaX native signer -> independent verifier -> signed artifact.
- Review digest must bind chain, network, account, sender, all recipients/outputs, asset contract/mint, atomic amounts, fee, change, nonce/replay context, expiry and serialized payload digest.
- Shield remains advisory only; parser/integrity/authentication failures remain fail-closed.

### 6. 0.7% net-deducted fee
- Gross outgoing amount includes the NovaX fee; recipient net is gross less 70 bps. Network fee is separate.
- Use integer/fixed-point math and verified fresh USD quotes; reject stale/missing prices, ineligible assets and fee >= gross.
- Implement reviewed atomic routing per chain: EVM/BNB batch or reviewed smart-account; TRON atomic multi-action or reviewed smart-account; BTC multiple PSBT outputs; Solana multiple instructions in one message.
- Do not introduce hidden second transactions or unreviewed contracts/programs. Collector destinations and contract/program code require explicit review before activation.

### 7. Cross-platform and security acceptance
- Restore exactly the same deterministic test-only NXMS V2 shares and descriptor on Android JNI and iOS Swift FFI.
- Compare Root commitment and all five derived addresses/account indices.
- Negative cases: insufficient/duplicate/mixed/corrupt shares, malformed phrase, missing/wrong/unsupported dictionary descriptor.
- Test RNG failure at root, Shamir, session ID and authorization nonce; OOM at allocations; interrupted recovery; lock/dispose/background races; TTL; repeated/replayed authorization; temporary key/password/transaction/signature buffer zeroization.
- Only after all eight release gates and five testnet end-to-end flows pass may fresh Android/iOS apps be built from the same commit.

## Current verified baseline and blockers

- NovaX-owned EVM builder constructs unsigned EIP-1559 type-2 payloads for Sepolia (11155111) and BNB testnet (97).
- The native EVM parser decodes native transfers and selected ERC-20/BEP-20 transfer, approve and transferFrom effects; non-empty access lists remain rejected.
- Decoded review effects are bound into the transaction review digest.
- An internal k256 EVM signer/independent verifier module has been added but the latest Android CI fails on two warnings-as-errors in `evm_signer.rs`; it is not compiled/accepted yet.
- `nx_sign_authorized_transaction()` remains NotImplemented; the EVM signer is not connected to the one-time authorization pipeline.
- TRON, Bitcoin and Solana complete native transaction parsers/signers are not yet implemented.
- Current package-lock mismatch for Bitcoin beta.17 versus common beta.28 is a confirmed dependency graph fact, not yet a demonstrated runtime failure.
- Existing WDK git submodule is pinned to commit `d173d89020f8c0a46e096f79c89fd7487a9ce816`; wallet modules are separately versioned npm packages and must be reviewed separately.
- No source extraction, package pin change, signer implementation, fee routing or mobile app build is claimed by this plan document itself.

## Required evidence for every extracted module

Use `docs/integration/NOVAX-MODULE-EXTRACTION-RECORD-TEMPLATE.md` and complete all seven required records plus the three hard acceptance gates. In particular, every port must include identical fixed inputs and compared outputs from the original implementation and NovaX Rust implementation; compilation is not vector parity.

No module may be labelled extraction-complete without provenance, port-complete without fixed vector comparison, or accepted without CI, Android/iOS compilation where applicable, and security evidence.
