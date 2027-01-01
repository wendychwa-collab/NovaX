# NovaX Vault native engine integration status

**Status: native module registered; cryptographic implementation NOT complete; Vault remains disabled.**

## What is now present

- A local Expo native module package under `packages/mobile/modules/novax-vault-key-engine`.
- Android Kotlin and iOS Swift module registration, with matching method names for the TypeScript contract.
- The module explicitly exports `isAvailable=false`; every secret-bearing operation throws. This is an intentional fail-closed compile scaffold, not a mock crypto engine.
- The mobile wrapper now resolves the module through Expo Modules Core. Missing module, false availability, or native errors do not fall back to JavaScript signing.
- Android and iOS CI jobs prebuild and compile the native shells.

## Native implementation gates still open

1. Select and pin independently reviewed native primitives for Shamir, HKDF-SHA-512, BIP32/secp256k1, Ed25519, address codecs, and transaction parsing.
2. Implement all secret operations natively, keeping root, shares, child keys, password input and authorization state inside native memory/UI.
3. Freeze cross-platform derivation and signing vectors for ETH, BNB, TRON, BTC and SOL.
4. Implement native transaction parsing/review and transaction-bound three-segment authorization.
5. Verify the exact installed WDK wallet-module versions support external signers without reading/exporting `keyPair`; the native signer adapter must return no key material and delegate derivation/address/signing to the native engine.
6. Audit every secret source-to-sink path, including logs, analytics, crash reports, backups and network requests.
7. Complete physical Android/iOS cross-device restore drills and independent cryptographic/security review.

## WDK integration boundary

WDK remains the chain orchestration, RPC and broadcast layer only where the installed wallet module's external-signer contract can be proven compatible. A WDK adapter must not hold or receive a Vault root, seed, private key, share bytes or password. If a wallet module requires extractable key material or bypasses native transaction review, it is not eligible for Vault integration and its transaction path must remain separate.

The WDK documentation describes a shared `ISigner` interface with `derive`, `getAddress`, `sign` and `dispose`, while noting that `keyPair` and `path` may be exposed and support varies by module/version. NovaX must validate its exact pinned versions rather than assume universal compatibility.

## Release rule

Do not change `isAvailable=false` until the native implementations, test vectors, adversarial tests, egress review, physical-device tests and independent review are complete. A successful Gradle/Xcode compile proves only that the native module is linked and compiles; it does not prove Vault cryptographic readiness.


## 2027-01-01 integration hardening

- The JS ceremony wrapper now requires the final confirmation set to contain every original share index from 1 through n exactly once. It rejects missing, duplicate, out-of-range and substituted indexes before invoking native finalization.
- The create flow now checks each native descriptor against the originally selected threshold and total-share count, and rejects a descriptor whose share index falls outside that original set.
- The native finalization contract now includes the original total-share count, so the native implementation can independently enforce the same rule when it is implemented.
- These are bridge/orchestration integrity checks only. They do not create or display a share, perform Shamir, recover a root, derive an address, or sign a transaction.
- Latest branch commit: `55198a517318906a000902c4cfdc27feb92a770e`. Android/iOS platform CI was queued at the time of this update; no passing result is claimed.

The next implementation milestone remains native-only share ceremony and original-share restore backed by a cryptographically reviewed and pinned primitive. Do not implement a JavaScript fallback to make the screen appear functional.

## 2027-01-01 focused delivery tracks

The implementation work is now restricted to three end-to-end deliverables:

### A. Kotlin and Swift native Shamir engine

Required native implementation (still NOT implemented):
- Generate an independent Vault root and original k-of-n Shamir share set natively.
- Present each share in a native-only, forward-only three-stage ceremony; no phrase bytes/text may cross the JS bridge.
- Restore only from the same original share-set descriptors and the original threshold; reject mixed sets, duplicates, tampering, insufficient shares and ordinary BIP-39 input.
- Support cross-device recovery by entering the original share mnemonics on the destination device; no cloud, password, BIP-39 or device-key substitute.
- Clear native secret memory and abort on background, cancellation, timeout or failed confirmation.

### B. Five-chain native key fusion

Required native implementation (still NOT implemented):
- Native HKDF-SHA-512 and chain-specific derivation for Ethereum, BNB, TRON, Bitcoin and Solana.
- Independently verify address vectors and network identity for every supported chain.
- Sign locally in native code; only public addresses and signed transaction artifacts may leave the native boundary.
- BNB must retain its independent derivation domain; Bitcoin must use the correct mainnet/testnet coin type and address format.
- Do not use JavaScript crypto or expose WDK keyPair/private-key material as a fallback.

### C. Shield-to-Vault signing and broadcast

Required native/security implementation (still NOT implemented):
- Pin the production Shield verification public key in both native apps and verify the receipt signature natively.
- Bind the receipt to exact canonical unsigned payload digest, chain, network, account and short expiry; reject replay and mismatches.
- Collect the three password segments in native UI for one reviewed transaction only; they cannot unlock or recover Vault.
- Sign only the exact reviewed digest; broadcast only the resulting native-signed artifact after user authorization.

### Incremental integration added in this commit

- Added `broadcastVaultSignedArtifact()` as the single typed post-signing gateway entry point. It validates the public signed-artifact envelope and frozen test-network identity before invoking the configured chain gateway, and validates the returned transaction ID.
- This is an integration boundary, not a live WDK adapter, KMS key, native pinned-key verifier, or production broadcast implementation.

### Release gate

All three tracks remain blocked for real-asset use. Do not set native `isAvailable=true` until the native implementations, cross-platform vectors, adversarial tests, Android/iOS device drills, secret-egress review and independent security audit pass. Testnet-only until then.
