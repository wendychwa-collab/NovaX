# NovaX incremental architecture fusion plan

Date: 2027-01-01
Branch: feat/nxms-1-vault-mnemonic

## Decision

Preserve the existing NovaX application architecture and integrate missing capabilities through additive adapters and narrowly scoped replacements. Do not rewrite the wallet, replace the existing UI, migrate ordinary BIP-39 wallet flows, or replace WDK/Shield wholesale.

This plan is an implementation contract, not a claim that the listed cryptographic capabilities are already implemented.

## Architecture ownership

| Existing layer | Remains responsible for | Integration rule |
|---|---|---|
| Existing mobile UI and navigation | Screens, ordinary wallet UX, public status and confirmation presentation | Keep existing routes/components; never render Vault secret phrases in React Native |
| TypeScript Vault orchestration | Session lifecycle, public descriptor validation, state transitions and non-secret errors | Bridge only public metadata and opaque session handles |
| Kotlin Expo module | Android native-only Vault UI, secure input/display lifecycle and Rust-core adapter | No secret bytes/phrases/password segments returned to JS |
| Swift Expo module | iOS equivalent native-only UI and Rust-core adapter | Same contract and vectors as Android |
| Shared cryptographic implementation | Shamir, NXMS2 codec, HKDF, chain derivation and local signing | One reviewed implementation shared by both platforms; no parallel JS crypto |
| WDK | Public RPC, balances, fee estimates, unsigned transaction construction and authorized signed-artifact broadcast | Must not receive root, shares, seed, private key, password segments or signing capability |
| Nova Shield | Risk assessment, canonical transaction digest, signed receipt issuance and policy metadata | Mobile verifies receipt natively against a pinned production public key |
| Ordinary BIP-39 wallet | Existing independent wallet creation, import, recovery and signing | Must never create, unlock, attach to or recover any Vault |

## Interface boundaries to preserve

### TypeScript-to-native bridge

Allowed:
- Opaque session identifiers.
- Original k-of-n profile and non-secret ceremony options.
- Public share descriptors and per-share acknowledgement status.
- Chain/network/account identifiers and public addresses.
- Unsigned transaction bytes only where the native parser needs them for local review.
- Signed transaction artifacts and non-secret operation status.

Forbidden:
- Vault root, share bytes, share mnemonic words, reconstructed seed, child private keys, intermediate derivation material.
- Any of the three transaction-password segments, concatenated password, or authorization secret.
- Secret-bearing error messages, analytics properties, crash breadcrumbs or debug output.

A session identifier is not an authorization credential. Native code must bind it to an in-memory session with expiry, operation state and one-time use semantics.

### Native-to-WDK boundary

WDK receives only public chain requests and a final signed transaction artifact after native signing and Shield authorization. The selected WDK adapter must be verified against its exact installed package version. If that package requires extractable keyPair/private-key material, do not adapt Vault through that path; retain WDK for public orchestration and use a narrow broadcast adapter.

### Shield-to-native boundary

The signed receipt must bind at minimum:
- Exact canonical unsigned transaction digest.
- Chain and network identity.
- Account/sender address.
- Expiration and one-time nonce.
- Policy decision and risk assessment version.

Native code verifies the receipt signature using a pinned production public key, then independently recomputes the digest from the exact transaction bytes it is about to sign. Three password segments authorize only that one reviewed transaction and are collected/combined inside native UI and memory.

## Additive implementation sequence

1. **Compatibility and build baseline**
   - Record current package versions, lockfiles, Expo module versions, Android Gradle/NDK settings, iOS deployment target and existing CI jobs.
   - Add adapter interfaces without changing current ordinary-wallet or WDK public-data behavior.
   - Verify Android and iOS compile jobs independently before cryptographic changes.

2. **Native Vault core integration**
   - Select and pin the Shamir, HKDF, curve and codec dependencies only after exact source/audit review.
   - Add a shared native core behind the existing Kotlin and Swift Expo module names.
   - Keep isAvailable=false until real native operations and all required tests pass.
   - Preserve NXMS2 descriptors and UI flow where compatible; native code is authoritative for descriptor and share-set validation.

3. **Vault recovery closure**
   - Native root generation, Shamir split, native-only share ceremony, native-only restore input and cross-device restore.
   - Reject mixed share sets, duplicate indexes, wrong threshold, tampered words/checksums, wrong share-set commitment and BIP-39 inputs.
   - Compare root commitment after restore; clear session memory on completion, cancellation, timeout and app background.

4. **Five-chain adapter fusion**
   - Implement per-chain derivation and signing under one Rust core, but keep chain-specific codecs, paths, curves and transaction parsers.
   - Freeze known-answer vectors and independently compare all five public addresses.
   - Run testnet signing and verification for each chain before enabling any WDK broadcast adapter.

5. **Shield transaction closure**
   - Provision production KMS key and immutable key identifier outside source control.
   - Pin the matching public key in Android/iOS; implement native receipt verification and durable anti-replay.
   - Add native three-segment, one-transaction authorization and exact-payload digest verification.
   - Broadcast only the authorized signed artifact.

6. **Release validation**
   - Android and iOS clean build, install and launch.
   - Cross-platform vectors identical.
   - Original-share cross-device restore succeeds; all negative/adversarial restore cases fail.
   - Five testnet addresses and signatures independently verified.
   - Secret-egress audit covers RPC, API, logs, analytics, crash reports, backups and native memory.
   - Independent security review and reproducible build evidence recorded.

## Compatibility and rollback

- Keep ordinary BIP-39 wallet code paths unchanged.
- Keep existing screens and routes; replace only the secret-bearing Vault action implementation with native calls.
- Gate each new native capability separately; never use a JavaScript or mock fallback.
- Keep Vault fail-closed while native implementation or platform integration is incomplete.
- Preserve the existing public WDK gateway and Shield risk pipeline; add adapters around them rather than broad rewrites.
- Roll back an adapter independently without migrating wallet data or changing Vault recovery rules.

## Current verified implementation status

At the time this plan was added:
- The TypeScript Vault wrapper and Kotlin/Swift Expo module registrations exist.
- Both native modules still report isAvailable=false and reject every secret operation.
- Public WDK request and signed-artifact boundary validation exists; a typed broadcast entry point exists, but no production WDK broadcast adapter is proven by this document.
- Shield risk pipeline, receipt issuer and AWS KMS signer adapter are prototypes; production KMS key, mobile pinned-key verification and durable production nonce store are not confirmed.
- The previous Android and iOS compile jobs were cancelled; no successful native build is claimed here.

No Vault secret operation or real-asset transaction may be enabled based solely on this plan.


## Additional integration findings from source inspection

- The repository currently has no root or module-level `Cargo.toml`, `Cargo.lock` or `rust-toolchain.toml`. Therefore the shared Rust core is not yet scaffolded; it must be added alongside the existing Expo module rather than replacing it.
- The mobile workspace pins WDK packages individually in `packages/mobile/package.json` and the npm lockfile. Keep those exact versions stable while validating the installed external-signer contracts and building narrow adapters.
- The current Shield risk pipeline treats several risk findings (for example flagged recipients, unresolved contracts, and high/critical simulation severity) as `block`. This conflicts with NovaX's advisory-only Shield product rule. Refactor risk outcomes into warning/severity information, while retaining hard rejection only for cryptographic/integrity failures such as invalid receipt signatures, transaction digest mismatch, wrong chain/network/account, expired receipts and replay. A risk warning itself must not intercept the user's transfer intent.
- The AWS KMS signer adapter is still an injected capability with no confirmed production key; correcting its KeySpec comment does not provision KMS or validate a live signing key.
