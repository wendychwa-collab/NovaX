# NovaX incremental architecture fusion plan

Date: 2027-01-01
Branch: feat/nxms-1-vault-mnemonic

## Formal architecture decision: shared engine, two mnemonic systems

**Approved decision (2027-01-01): adopt Option B.** NovaX shares one reviewed low-level cryptographic implementation and common five-chain derivation/signing interfaces, while retaining two strictly separate mnemonic and recovery systems.

| Domain | Ordinary wallet | NovaX Vault |
|---|---|---|
| Mnemonic | Standard BIP-39; preserve existing behavior | NovaX-exclusive NXMS V2 |
| Root and secret material | Independent ordinary-wallet root | Independent Vault root |
| Recovery | BIP-39 wallet recovery only | Original same-set Shamir shares meeting the original k-of-n threshold only |
| Storage | Ordinary wallet namespace | Isolated local Vault namespace |
| Authorization | Ordinary wallet authorization | Separate Vault transaction authorization |
| WDK access | Existing ordinary-wallet integration, subject to signer contract | Public chain data, unsigned transaction construction and authorized signed-artifact broadcast only; never Vault secrets or signing capability |

### Non-negotiable isolation invariants

1. Ordinary-wallet BIP-39 recovery must never restore, unlock, recreate, attach to, enumerate, or otherwise gain access to any Vault.
2. Vault recovery is possible only from the original share set for that Vault, meeting its originally configured threshold. No password-only, capsule, cloud, HMAC-key, BIP-39, or alternate recovery route.
3. The two systems must not share root keys, seed material, mnemonic material, recovery artifacts, storage namespaces, or authorization state.
4. Sharing an audited low-level implementation does not mean sharing secret instances, roots, derivation domains, or recovery formats.
5. The common engine may provide reviewed primitives and chain-specific derivation/signing backends, but each wallet domain must pass independent domain-separation and negative-cross-access tests.
6. No Vault root, share, phrase, seed, private key, password segment, or signing capability may cross the React Native bridge or enter WDK.
7. NXMS V2 is not a BIP-39 wordlist substitution. Its versioned entropy/encoding/checksum/share-set binding and recovery validation must be specified and tested independently.
8. Keep Vault native capability disabled (isAvailable=false) until real native cryptography, platform parity, and adversarial tests pass.

This decision explicitly rejects replacing ordinary-wallet BIP-39 with NXMS V2 as a shortcut.

## Approved five-phase execution scope

### Phase 1 — Freeze dual-mnemonic architecture and isolation rules
- Preserve ordinary-wallet BIP-39 behavior and existing wallet compatibility.
- Freeze NXMS V2 as Vault-exclusive, with original k-of-n Shamir recovery.
- Add explicit domain separation across root generation, derivation, storage, authorization and recovery.
- Add negative tests proving BIP-39 material cannot unlock or recover Vault and NXMS shares cannot be imported as an ordinary BIP-39 wallet.
- Keep all legacy unsafe Vault recovery routes disabled.
**Exit gate:** architecture decision recorded; isolation contract implemented in code; cross-domain negative tests pass.

### Phase 2 — Establish shared cryptographic core and five-chain interfaces
- Select the shared implementation only after dependency provenance, exact version, source revision, audit scope and license review.
- Pin toolchain and dependency versions with reproducible lockfiles.
- Define one stable native API for key-domain creation, derivation, transaction review and signing, with explicit domain identifiers.
- Implement chain-specific backends for Ethereum, BNB, TRON, Bitcoin and Solana; preserve their distinct curves, paths, address encodings and transaction formats.
- Keep secrets native-only. TypeScript receives opaque session handles and non-secret results.
- Preserve ordinary-wallet BIP-39 derivation compatibility; reuse reviewed primitives where appropriate without merging wallet domains.
**Exit gate:** shared core builds reproducibly for Android and iOS; domain separation and five-chain public derivation interfaces have independent known-answer tests.

### Phase 3 — Complete Kotlin / Swift native Vault key engines
- Replace registration-only scaffolds with actual native-only Vault operations behind the existing Expo module names.
- Implement native entropy/root generation, Shamir split/reconstruction, NXMS V2 encoding/decoding, share ceremony, address derivation and transaction signing.
- Enforce original share-set identity, k-of-n threshold, unique share indexes, checksum/version validation and root commitment.
- Implement secure input/display lifecycle, one-time transaction authorization, expiry, cancellation and memory clearing.
- Keep Kotlin and Swift behavior identical; neither platform may fall back to JavaScript cryptography.
- Keep isAvailable=false until every required operation and security test is real and passing.
**Exit gate:** both platforms pass the same native contract and vectors; no secret values are returned to JavaScript or WDK.

### Phase 4 — Freeze five-chain vectors and validate Vault recovery/signatures
- Maintain versioned known-answer vectors for all five chains and both mnemonic domains.
- Verify derivation paths, network identity, public address, transaction digest and signature format per chain.
- Verify Vault create, share backup and cross-device restore using only the original shares.
- Test insufficient threshold, duplicate/mixed shares, wrong Vault, altered words, invalid checksum, wrong network, tampered payload and replay cases.
- Independently compare Android/iOS outputs and verify testnet transactions before production enablement.
- Keep all testing on testnets; do not move real assets.
**Exit gate:** identical cross-platform vectors; positive and negative restore/signature suites pass; five-chain testnet verification evidence is recorded.

### Phase 5 — Integrate Shield, pinned public-key verification and production KMS
- Keep Shield advisory-only for risk findings: warn, explain severity and request user confirmation without intercepting transfer intent.
- Hard-reject only integrity/authorization failures such as invalid receipt signature, digest mismatch, wrong chain/network/account, expired receipt or replay.
- Provision a production signing key in KMS/HSM with immutable key identity; no private key in source control or app bundles.
- Pin the corresponding public key in Android and iOS and verify receipts natively.
- Use durable atomic nonce/replay protection and receipt expiry.
- Bind receipts to exact canonical transaction bytes, chain, network, account, nonce and expiry; native code recomputes the digest immediately before signing.
- Three password segments authorize only the single reviewed outgoing transaction and never Vault unlock or recovery.
- Validate KMS algorithm/key compatibility with live integration tests and rotation/revocation procedures.
**Exit gate:** live KMS signing, native pinned-key verification, replay/expiry negative tests and advisory-only risk behavior pass on both platforms.

## Architecture ownership

| Layer | Responsibility and integration rule |
|---|---|
| Existing mobile UI/navigation | Preserve screens and routes; never render Vault secret phrases in React Native. |
| TypeScript Vault orchestration | Session lifecycle, public descriptor validation, state transitions and non-secret errors; bridge only public metadata and opaque session handles. |
| Kotlin Expo module | Android native-only Vault UI, secure input/display lifecycle and shared-core adapter; no secret bytes/phrases/password segments returned to JS. |
| Swift Expo module | iOS equivalent native-only UI and shared-core adapter; same contract and vectors as Android. |
| Shared cryptographic implementation | Reviewed primitives, Shamir, NXMS2 codec, HKDF, chain derivation and local signing; one reviewed implementation with separate secret domains. |
| WDK | Public RPC, balances, fee estimates, unsigned transaction construction and authorized signed-artifact broadcast; never receive Vault secrets or signing capability. |
| Nova Shield | Risk assessment, canonical transaction digest, signed receipt issuance and policy metadata; mobile verifies receipts against a pinned production public key. |
| Ordinary BIP-39 wallet | Existing independent creation, import, recovery and signing; must never create, unlock, attach to or recover any Vault. |

## Bridge and transaction boundaries

TypeScript-to-native may carry opaque session identifiers, non-secret ceremony options, public share descriptors/acknowledgements, chain/network/account identifiers, public addresses, unsigned transaction bytes for native review, signed artifacts and non-secret status. It must never carry Vault roots, share bytes/words, reconstructed seeds, private keys, intermediate derivation material, password segments, concatenated passwords or authorization secrets.

A session identifier is not an authorization credential. Native code binds it to an in-memory session with expiry, operation state and one-time use semantics.

WDK receives only public chain requests and a final signed transaction artifact after native signing and Shield authorization. Verify its exact installed signer contract. If it requires extractable keyPair/private-key material, do not adapt Vault through that path; use WDK for public orchestration and a narrow broadcast adapter.

Shield receipts bind the exact canonical unsigned transaction digest, chain/network, account/sender, expiry, one-time nonce and policy assessment version. Native code verifies the receipt signature with a pinned public key and recomputes the digest from the exact bytes immediately before signing. Three password segments authorize only that one reviewed transaction and are collected/combined inside native UI and memory.

## Compatibility and rollback

- Keep ordinary BIP-39 wallet code paths unchanged.
- Keep existing screens and routes; replace only secret-bearing Vault actions with native calls.
- Gate each native capability separately; never use a JavaScript or mock fallback.
- Keep Vault fail-closed while native implementation or platform integration is incomplete.
- Preserve the existing public WDK gateway and Shield risk pipeline; add adapters around them rather than broad rewrites.
- Roll back an adapter independently without migrating wallet data or changing Vault recovery rules.

## Current verified implementation status

- The TypeScript Vault wrapper and Kotlin/Swift Expo module registrations exist.
- Both native modules still report isAvailable=false and reject every secret operation.
- Public WDK request and signed-artifact boundary validation exists; a typed broadcast entry point exists, but no production WDK broadcast adapter is proven here.
- Shield risk pipeline, receipt issuer and AWS KMS signer adapter are prototypes; production KMS key, mobile pinned-key verification and durable production nonce store are not confirmed.
- Previous Android and iOS compile jobs were cancelled; no successful native build is claimed.
- The repository previously had no root or module-level Cargo.toml, Cargo.lock or rust-toolchain.toml; a shared Rust core must be introduced only after dependency review and toolchain selection.
- The mobile workspace pins WDK packages individually in packages/mobile/package.json and the npm lockfile. Keep exact versions stable while validating external-signer contracts and building narrow adapters.
- The current Shield risk pipeline treats several risk findings as block, conflicting with advisory-only behavior. Refactor risk outcomes into warning/severity information while retaining hard rejection for cryptographic/integrity failures.
- The AWS KMS signer adapter is an injected capability with no confirmed production key; code-level adapter presence does not provision KMS or validate a live signing key.

No Vault secret operation or real-asset transaction may be enabled based solely on this plan.