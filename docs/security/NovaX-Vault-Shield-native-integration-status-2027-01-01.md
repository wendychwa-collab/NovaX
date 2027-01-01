# NovaX Vault + Shield native integration status — 2027-01-01

## Executive status

**NOT READY for Vault use, real signing, real broadcast, or commercial testing.** The Kotlin and Swift files currently register an Expo module only. Both report `isAvailable=false` and reject every secret operation. This is the correct fail-closed state; do not flip it until the release gates below pass on both platforms.

This status is based on direct source inspection of:
- `packages/mobile/modules/novax-vault-key-engine/android/.../NovaXVaultKeyEngineModule.kt`
- `packages/mobile/modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift`
- `packages/mobile/src/security/vault-native-engine.ts`
- `packages/mobile/src/security/vault-native-key-engine.contract.ts`
- `packages/mobile/src/security/vault-shield-transaction.ts`
- `packages/novax-shield/src/index.js`

## Requested workstream status

| Workstream | Current verified state | Remaining release blocker |
| --- | --- | --- |
| Kotlin Shamir create/recover | Not implemented; native module rejects | Select and pin a reviewed native primitive; threshold, corruption, share-set and zeroization tests |
| Swift Shamir create/recover | Not implemented; native module rejects | Same construction and vectors as Android; cross-platform parity |
| Native three-stage share display | React Native flow calls native API, but native screen is not implemented | Native UI must render each share on isolated, forward-only pages; mask by default; background/timeout/leave clears display |
| Native restore input | API contract requests native input; no input screen/collector exists | Native text entry, wordlist/checksum validation, descriptor matching and threshold reconstruction |
| Five-chain derivation/address | API contract and derivation spec only | Native HKDF + BIP32/secp256k1 and SLIP-0010/Ed25519 implementation; frozen known-answer vectors |
| Five-chain signing | No native signer | Native parsers/reviewers/signers for EVM, TRON, Bitcoin PSBT, Solana; exact digest binding |
| Shield address-risk source | No production provider | Reputation source selection, freshness, provenance, timeout and unknown-risk blocking |
| Contract parser | No production chain-specific parser | Verified EVM ABI/approval, TRON contract, Bitcoin script/PSBT and Solana instruction decoding |
| Transaction simulator | No production simulator | Chain-specific simulation service, trace provenance, failure and timeout tests |
| Shield signed receipt | Current JS callback interface only; no issuer/key management | Server issuer, protected private key, canonical signed schema, expiry/nonce/network binding and key rotation |
| Native fixed-public-key verifier | Not implemented in Kotlin/Swift | Embed reviewed production public key; native signature verification and tamper/replay tests |
| WDK broadcast adapter | Public interface/orchestrator only | Real adapters for each chain; broadcast only native-signed artifact; verify returned txid and chain |
| Cross-device recovery | JS wrapper calls native restore contract, native restore is absent | Physical Android↔Android, iOS↔iOS and Android↔iOS drills with original shares only |
| Adversarial tests | Some JS fail-closed tests exist; native crypto tests absent | Wrong/mixed/duplicate/insufficient shares, corrupt words, wrong threshold, interruption, memory, bridge/egress and parser differential tests |

## Architecture invariants retained

1. Vault root is generated natively from platform CSPRNG and is independent of ordinary BIP-39 wallets.
2. Only original NXMS V2 shares from the same share set, matching original threshold and descriptors, may restore that Vault.
3. No password, ordinary BIP-39 mnemonic, cloud backup, HMAC capsule, device identifier or fallback key may substitute for original shares.
4. Share words, root bytes, derived seeds/private keys and the three password segments never cross React Native/JavaScript bridge.
5. The three password segments authorize one reviewed outgoing transaction only; they are not Vault unlock or recovery credentials.
6. WDK handles public RPC/fee/unsigned transaction construction and broadcast of a user-authorized native signed artifact only. WDK is never a Vault signer.
7. Unknown, incomplete, unverified or stale Shield data blocks signing. No advisory-only path may execute.
8. Test networks only; no mainnet funds or production release.

## Shield receipt protocol required before implementation

The signed receipt must be a versioned canonical envelope binding at minimum:
- exact SHA-256 digest of the canonical unsigned transaction bytes;
- chain, network ID and account public address;
- assessment ID, issue time, expiry, nonce and policy version;
- recipient risk result, contract verification result and simulation result;
- decision and severity.

The issuer signs the canonical envelope with Ed25519. The server-side private key must be held in a managed secret/KMS boundary, never shipped in the app. Kotlin and Swift each verify the signature against the same pinned production public key and reject unknown key IDs, malformed encodings, expired receipts, replayed nonces, network mismatch and digest mismatch. A test key/vector may be used only in tests and must not be compiled into production builds.

## Safe implementation order

1. Freeze canonical byte encodings and cross-platform known-answer vectors.
2. Complete a native primitive provenance and audit-scope review before choosing Shamir, HKDF, secp256k1, Ed25519 and chain parser libraries. Do not hand-roll cryptographic primitives.
3. Implement native session lifecycle, memory ownership and native-only share/restore UI.
4. Implement native Shamir and NXMS V2 codec, then prove all supported threshold and cross-device properties.
5. Implement HKDF and five independent chain domains; publish identical Android/iOS vectors.
6. Implement native transaction parsers and signing engines one chain family at a time.
7. Build Shield data providers, simulator and receipt issuer/verifier; verify the exact same digest natively before the three-segment authorization screen.
8. Implement WDK broadcast-only adapters and testnet integration.
9. Complete physical-device, interruption, memory/bridge/egress, differential and independent security review.

## CI findings and immediate repair

The last observed CI run for the earlier head failed in two areas:
- Shield unit fixtures did not provide contract addresses/canonical payloads required by the now stricter policy.
- Mobile typecheck found literal escaped newlines and an incomplete import in the chain gateway/orchestrator files.

These were corrected in the follow-up commits. A new CI run must still complete successfully before treating the repairs as verified. The native module remains deliberately disabled.
