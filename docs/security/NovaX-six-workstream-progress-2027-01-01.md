# NovaX six-workstream execution ledger

Date: 2027-01-01
Branch: `feat/nxms-1-vault-mnemonic`
Product scope: Vault-only, Android/iOS first, five chains, testnet only.

This ledger distinguishes implemented source changes from passing CI and from native cryptographic completion.

## 1. Vault-only product and source cleanup

**Implemented in this pass**
- Mobile root screen now routes directly to the Vault status screen.
- Removed the WDK WalletManager provider and worklet bundle from the mobile app root.
- Mobile navigation now exposes only Vault and settings.
- WDK-dependent address/balance widgets were replaced with explicit not-yet-connected public-data placeholders; no fake addresses or balances are shown.
- Browser and extension wallet UI entry point now displays a deferred-client notice and exposes no key generation, restore or local storage flow.
- Removed ordinary BIP-39 wallet runtime source and its positive derivation/recovery tests.
- Removed ordinary runtime package exports and wallet-core direct dependencies on BIP-39, WDK wallet managers and JS Shamir.
- Vault public entry points now reject create/restore until native acceptance.

**Still required**
- Complete a full repository-wide reference/dependency audit, including unused routes, native generated projects and CI scripts.
- Review remaining BIP-39 transitive packages from unrelated dependencies; package presence alone must not create an app capability.
- Verify npm clean install, typecheck and all tests on the current head.

## 2. NXMS V2 and 2048-word dictionary

**Implemented in this pass**
- Added a separately named, frozen NXMS V2 dictionary module; the V2 codec no longer imports the NXMS-1 module.
- Added deterministic checks for exactly 2,048 unique seven-character normalized entries and the published SHA-256 fingerprint.
- Added a pairwise Levenshtein-distance gate rejecting spelling pairs at distance 1 or 2.

**Not approved yet**
- The copied candidate list still requires human linguistic, phonetic, dialect, handwriting and accessibility review. Edit distance is not phonetic review.
- Phrase-only recovery is unresolved. The current 33-byte share plus 4-byte checksum takes 27 words, but share-set ID, k, n and the 32-byte root commitment are out-of-band. The 30-word cap leaves only 66 bits after the 264-bit share; it cannot safely hold a strong integrity commitment plus required metadata.
- Tracked in Issue #5. Do not silently truncate integrity or weaken the 256-bit share.

## 3. Rust native Vault/Shamir engine

**Implemented in this pass**
- Rust/C ABI is Vault-only ABI v2; ordinary BIP-39 root domain and import function are absent.
- JavaScript Shamir implementation has been disabled and replaced with explicit fail-closed functions.
- JS Shamir dependency was removed from wallet-core.
- Tests now require JS create/restore to fail closed.

**Still required**
- Select and audit native cryptographic dependencies and exact source/release artifacts.
- Implement CSPRNG, Shamir, root lifecycle, NXMS codec, integrity validation and zeroization in Rust.
- Add native KATs and independent security review. Rust operations still return NotImplemented and core availability remains false.

## 4. Five-chain derivation and signing

**Implemented**
- ABI chain IDs enumerate Ethereum, BNB Smart Chain, TRON, Bitcoin and Solana.
- TypeScript derivation profiles and chain-specific payload unions remain documented and tested.

**Still required**
- Implement reviewed secp256k1/BIP32 and Ed25519/SLIP-10 derivation, address encodings, transaction parsing/signing and verification in Rust.
- Add known-answer vectors for every chain and compare outputs across Rust, Kotlin and Swift.
- No native address derivation or signing is currently operational.

## 5. Android Kotlin and iOS Swift integration

**Implemented**
- Mobile app no longer mounts the ordinary WDK WalletManager provider.
- Native module registration remains present and fail-closed.

**Still required**
- Link the Rust core into Android JNI and iOS static framework/module.
- Implement native-only share ceremony and recovery screens, local session lifecycle, secure memory handling and cancellation/background clearing.
- Native modules currently return `isAvailable=false`; they are not yet linked to the Rust implementation.

## 6. CI, platform validation and testnet acceptance

**Started**
- Added mobile-shell and fail-closed regression tests.
- Current PR head triggers NovaX CI, Vault validation and archived-APK emulator workflows.

**Not yet accepted**
- Current-head CI results must be green; queued/running/cancelled is not success.
- Android current-code APK and iOS Simulator .app must be built only after code/type/test gates pass, installed and launched, and their commit SHA, size and SHA-256 recorded.
- The archived APK workflow is explicitly an old-commit diagnostic, not current product acceptance.
- Five-chain testnet transfer tests must follow native KAT and simulator acceptance. No mainnet or real assets.

## Release state

`isAvailable=false` remains mandatory. No JS fallback, no ordinary BIP-39 wallet, no secret cloud persistence, and no mainnet signing. This pass makes substantial Vault-only boundary changes but does not claim that the native cryptographic engine, five-chain signing or mobile builds are complete.
