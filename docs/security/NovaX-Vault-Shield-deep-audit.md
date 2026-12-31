# NovaX Vault & Shield — deep implementation audit

Audit date: 2027-01-01  
Scope: `feat/nxms-1-vault-mnemonic` branch, Vault native bridge, NXMS-2 share flow, five-chain public-data boundary, WDK runtime middleware, Shield policy, and mobile transaction entry points.

## Executive status

**Not ready for real transaction testing or commercial testing.** The Vault and Shield UI/security boundaries can be tested, but real Vault secret operations and all mobile sends remain fail-closed.

| Area | Verified state | Remaining release blocker |
|---|---|---|
| Vault native Android | Kotlin Expo module registered; operations reject; `isAvailable=false` | No native Shamir, derivation, signer, secure share UI, or native recovery UI |
| Vault native iOS | Swift Expo module registered; operations reject; `isAvailable=false` | Same as Android; no physical-device validation |
| NXMS-2 | JS codec/root/Shamir implementation has unit tests | JS implementation is test-only; production package exports removed; must be ported to reviewed native implementation |
| Secret bridge isolation | Contract and create/restore screens no longer send share phrases/root through RN bridge | Native secure UI and native memory lifecycle still need implementation |
| Five-chain public boundary | Testnet identities and chain-specific public transaction request shapes exist | Native derivation/address generation/signature verification and five-chain adapters absent |
| WDK broadcast | Public gateway contract only permits public data and an authorized signed artifact | No complete native-sign → Shield approval → WDK broadcast integration |
| Shield policy | Unknown/unparsed payloads block; explicit confirmation and a complete risk assessment are required | No live risk provider, contract parser, simulator, or mobile confirmation integration |
| Device and adversarial tests | CI static gate and automated tests only | Android/iOS physical devices, cross-device restore, fuzzing, tamper and lifecycle tests not run |

## Findings and changes made

### Critical — Shield previously allowed execution after warning failures

The previous WDK middleware displayed a warning but still called the underlying signer/broadcaster if the warning callback failed, returned false, or was absent. That was not a security gate.

**Changed:** `executeWithShield` now blocks unknown/unparsed transactions, requires a risk assessor, requires the assessment to show a verified network, clear recipient risk, applicable contract verification, successful simulation, a transaction digest and a signed one-transaction receipt, and then requires a confirmation callback to return literal `true`. Missing, failed, declined, or incomplete checks do not call the underlying execution callback.

**Important limitation:** no real risk-assessment provider is connected yet. Therefore transactions remain blocked; the new contract is a fail-closed integration point, not evidence that address reputation or simulation is already operational. The exact canonical unsigned payload is also mandatory: the current mobile WDK hook does not build/provide it, so it blocks before any signer call. A new orchestration boundary now expresses the required build → parse exact payload → Shield receipt → native Vault sign → signed-artifact validation → WDK broadcast order, but it deliberately requires injected parser, risk provider, receipt verifier, native engine and gateway implementations that are not yet connected.

### Critical — Vault share phrases crossed the JavaScript bridge in the old interface

The former native contract accepted phrase-bearing restore arguments and returned phrase-bearing share objects to JavaScript. The former React flow could hold and display the secret words.

**Changed:** the native contract now returns public descriptors only. Native create is defined as a complete three-stage native ceremony; native restore collects original shares and reconstructs the root inside native UI/memory. The React flows receive only public metadata and opaque session IDs. The legacy JavaScript share-display component was removed, legacy screens no longer accept wallet mnemonics, and the legacy secure-store type no longer references phrase-bearing objects.

**Important limitation:** Kotlin and Swift are still fail-closed registration scaffolds. The native secure UI and cryptographic implementation do not yet exist, so the new flows intentionally cannot create or restore a real Vault.

### High — JavaScript Vault secret APIs were publicly reachable

The NXMS-2 JavaScript implementation can create roots and Shamir share phrases, but it is not suitable as the production Vault engine under the native-only secret-handling requirement.

**Changed:** package subpath exports for `vault-shamir-v2`, `vault-root-v2`, and `nxms-2` were removed. The code remains available to internal unit tests only; production mobile flows now call the native module and fail closed.

### High — NXMS descriptor validation needed to match the Shamir implementation

An overly strict descriptor check assumed the share index could not exceed the number of shares and imposed a word-count formula that did not match the current encoder's behavior. CI exposed this mismatch.

**Changed:** validation retains the supported index range, fixed share byte length, word-count bounds, same-share-set checks, unique indexes, checksum validation, and original threshold enforcement. The share phrase's embedded index must still match its descriptor.

### High — WDK public transaction input validation was incomplete

The previous gateway checked key names but did not fully validate chain-specific amounts, recipient formats, Bitcoin outpoints or duplicate inputs.

**Changed:** the public build boundary now checks chain identity, exact allow-listed keys, address shape, positive bounded atomic-unit values, EVM calldata encoding, TRON memo bounds, Solana blockhash shape, Bitcoin input/output structure, duplicate outpoints, and positive fee remainder. This is format and boundary validation only; it is not a native signature or chain consensus validation.

## Remaining blockers by module

### Vault

1. Implement Android Kotlin and iOS Swift native cryptographic engines using maintained, reviewed primitives.
2. Implement native-only NXMS-2 encoding/decoding and Shamir create/recover; verify the exact original k-of-n profile and same share-set.
3. Implement native secure share display and restore input with the three forward-only stages, masking, background clearing and cancellation handling.
4. Implement independent native derivation and address generation for Ethereum Sepolia, BNB Testnet, TRON Shasta, Bitcoin Testnet and Solana Devnet.
5. Add deterministic vectors for every chain, network mismatch tests, address vectors and independent cross-implementation verification.
6. Implement native transaction parsing/canonicalization and one-shot three-segment authorization for the exact reviewed transaction digest. Password segments and authorization state must never cross the RN bridge.
7. Verify native signatures and return only the signed public artifact; then connect the artifact to the public WDK gateway without exposing Vault key material.
8. Complete cross-device original-share recovery, corruption/wrong-share/wrong-threshold tests, memory lifecycle checks, fuzzing, physical Android/iOS drills and independent security review.

### Shield

1. Select and connect an actual recipient-risk source; unknown or unavailable results must block.
2. Add chain-specific contract/token metadata and ABI parsing; token approvals and transfers remain blocked until the contract and exact call are verified.
3. Connect a simulation engine for all supported chains; reverts, unknown outcomes and RPC identity mismatches must block.
4. Connect the risk assessor to the mobile WDK send adapter and a native transaction confirmation surface.
5. Implement a signed, one-transaction Shield receipt with a pinned verifier key. The native engine must verify its signature, expiry, nonce, chain/network and canonical transaction digest; the WDK broadcast adapter must validate the signed artifact envelope and receipt hash. This verification key/provider is not yet implemented.\n6. Ensure the exact canonical transaction reviewed by Shield is the one authorized by Vault and later broadcast. Recompute/compare the transaction digest at every boundary.
7. Add tests for malicious recipients, malicious contracts, unlimited approvals, altered calldata, changed fee/recipient/amount, stale blockhashes, wrong chain IDs, RPC failures, callback exceptions and repeated submissions.

## Current safety posture

- Ordinary BIP-39 remains ordinary-wallet-only and cannot create, unlock, attach to or recover any Vault.
- Original NXMS-2 share mnemonics at the original threshold remain the only permitted Vault recovery credential.
- Vault root, share phrases, derived keys, password segments and reusable authorization state must remain native-only.
- Vault remains disabled until native cryptography, native UI, vectors, physical-device tests and independent review pass.
- Shield sends remain blocked until a real risk assessment and explicit user confirmation are connected.
- Test networks only; no mainnet or production authorization is implied by this audit.
