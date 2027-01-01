# NovaX Vault-only migration audit — 2027-01-01

## Decision
NovaX is Vault-only. Ordinary BIP-39 wallet creation, import, recovery, derivation, storage and signing are out of product scope. Vault remains NXMS V2 + original Shamir k-of-n only. The native engine remains fail-closed until audited implementation and platform acceptance pass.

## Audit snapshot
Repository branch: `feat/nxms-1-vault-mnemonic`
Audited commit: `42fa501a7030b0f83f9dd7f14b05f01a1cf96a05`

This is an initial source-level audit, not a claim that the full repository migration is complete.

## Confirmed ordinary-wallet-only code to remove or retire
- `packages/wallet-core/src/runtime.js`: imports BIP-39 mnemonic validation/seed conversion, creates a WDK runtime from ordinary mnemonic, exposes ordinary five-chain wallet derivation/recovery aliases, and signs through that WDK runtime. Replace the product-facing WDK role with public-chain data/unsigned-transaction construction only; do not allow it to receive Vault secrets.
- `packages/wallet-core/src/vault.js`: despite the filename, its phrase generation/validation functions are ordinary BIP-39 wallet functions. Its legacy create/unlock stubs are fail-closed. Remove ordinary phrase functions and retire misleading wallet-facing exports after callers/tests are migrated.
- `packages/wallet-core/src/index.ts`: generic WalletRuntime/NovaXWalletRuntime interfaces expose a wallet runtime with send/sign methods. Review and replace with Vault-safe public-chain/unsigned transaction interfaces; no secret-bearing WDK runtime.
- `packages/wallet-core/package.json`: direct `bip39` dependency and `./bip39-wallet-runtime` export are ordinary-wallet-only and should be removed after all references and tests are migrated.
- `packages/wallet-ui/src/app.js` and `packages/wallet-ui/src/styles.css`: legacy UI explicitly presents ordinary wallet creation, BIP-39 generation, restore and unlock. Remove this product surface or replace with Vault-only mobile-compatible presentation; do not leave a usable ordinary wallet flow.
- `packages/wallet-core/test/dual-mnemonic-isolation.test.js`: contains positive ordinary BIP-39 wallet behavior tests. Retain only negative security assertions that ordinary BIP-39 material cannot create, restore, unlock, attach to or access Vault.

## Vault code that must be retained and hardened, not deleted
- `packages/wallet-core/src/nxms-2.js`: NXMS V2 share encoding/decoding and wordlist fingerprint checks.
- `packages/wallet-core/src/vault-shamir-v2.js`: Vault share split/restore flow. Its current JS Shamir dependency is not approved as the production native engine; keep release disabled until replaced/validated by reviewed Rust implementation.
- `packages/wallet-core/src/vault-root-v2.js`, `vault-universal-policy.js`, `vault-runtime.js`, `shared-vault*.js`, and their security tests.
- `native/novax-crypto-core`: shared Rust ABI scaffold. It currently has WalletBip39 domain/import ABI entries and returns NotImplemented for secret, derivation and signing operations. Remove the ordinary-wallet ABI/domain in the Vault-only migration, while keeping all Vault operations fail-closed until implemented.
- `test-vectors/fixtures/novax-native-vectors-v1.json`: inspect and retain only relevant generic primitives / Vault vectors; do not treat synthetic fixtures as five-chain KATs.

## Shared primitives — retain only after independent review
- Secure randomness/CSPRNG, hash functions, KDFs, byte encoding, constant-time comparison, zeroization and chain-specific public-key/address/signature primitives are not inherently BIP-39 and may be required by Vault.
- Do not retain the BIP-39 library merely because it supplies a hash or general utility. Replace any shared primitive usage with an independently reviewed primitive dependency.
- Chain-specific key derivation/signature algorithms must be implemented behind the common Rust core; Kotlin and Swift are bridges/test runners, not separate crypto implementations.

## Required negative security tests
1. Standard BIP-39 vectors may be used only as adversarial input fixtures; no ordinary wallet generation/import path remains.
2. BIP-39 phrase rejected by every Vault create/restore/unlock/recovery entry point.
3. BIP-39 seed, passphrase, storage record or session cannot attach to or unlock a Vault.
4. Mixed NXMS V2 share sets, altered threshold, duplicate share indexes and insufficient shares fail.
5. Vault root/private key/share material never crosses JS, RPC, analytics, crash/logging or cloud storage boundaries.
6. Native ABI reports unavailable until every required operation is implemented and accepted.

## Ordered implementation gates
1. Complete repository-wide source/import/call-site audit and classify all BIP-39 references.
2. Remove ordinary wallet UI/API/storage/recovery/signing paths; update lockfile and tests. Preserve the negative isolation tests above.
3. Complete audited NXMS V2 + native Shamir and Rust Vault core. No production JS Shamir fallback.
4. Produce authoritative five-chain known-answer tests for Ethereum, BNB Smart Chain, TRON, Bitcoin and Solana.
5. Add one versioned JSON vector runner consumed by Rust tests and Kotlin/Swift bridge tests.
6. Verify Android and iOS both load the same Rust engine, pass identical vectors, and fail closed if the library/ABI is absent.

## Safety and scope notes
- This audit does not certify the current JS Shamir implementation, NXMS dictionary, Rust ABI scaffold or chain integration as production safe.
- Do not delete generic crypto primitives until import/call-site analysis proves they are ordinary-wallet-only.
- No new Android/iOS builds are requested by this documentation change. Preserve previously successful artifacts; rebuild only after relevant source changes and explicit build authorization under the project's build policy.
- Vault stays unavailable and no real-asset transfers are permitted until all security and five-chain testnet acceptance gates pass.

## Additional mobile source findings (same audited snapshot)
- `packages/mobile/app/index.tsx` is still an ordinary WDK wallet home: it calls `wallet.generateMnemonic(12)`, `wallet.restoreWallet`, `wallet.unlock`, stores an ordinary phrase in React state, and exposes the create/restore/unlock controls. This is the highest-priority mobile UI/API migration target.
- `packages/mobile/app/_layout.tsx` wraps the entire app in `WdkAppProvider`; this provider currently initializes the standard WDK wallet manager. Vault-only migration must remove the wallet-manager secret lifecycle and retain only an explicitly public-data / unsigned-transaction WDK boundary.
- `packages/mobile/app/vault.tsx` is already a Vault status/acceptance screen and states the correct boundary, but it is currently a secondary screen alongside the ordinary wallet home.
- `packages/mobile/src/security/vault-native-engine.ts`, `VaultV2CreateFlow.tsx`, and `VaultV2RestoreFlow.tsx` are Vault-native bridge/flow scaffolds. They pass only session IDs and public descriptors across JS; they still depend on a native module that is unavailable and must remain fail-closed.
- `packages/mobile/src/config/wdk.ts` defines public testnet endpoints and network identity checks. This public-chain configuration can be retained after removing WDK mnemonic wallet management, subject to unsigned-transaction-only boundary review.

The mobile home and root provider must be included in the removal plan; deleting only the legacy web wallet UI would leave ordinary BIP-39 wallet creation and recovery active in the primary Android/iOS product.
