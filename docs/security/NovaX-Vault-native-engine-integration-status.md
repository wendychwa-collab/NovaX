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
