# NovaX Vault V2 validation results — 2026-12-31

Status: **Vault remains disabled. Partial CI pass; five-chain Vault signing, full egress audit, native memory audit and physical-device acceptance remain open.**

## 1. Shamir package provenance and audit mapping

- Application dependency is pinned exactly to `shamir-secret-sharing@0.0.4` in `packages/wallet-core/package.json`.
- The published package tarball SRI is independently corroborated by public lockfiles:
  `sha512-ui8u/cIg2j16b9on/LH3V/glL6wHdwiTo/Iajzqx0STniBvuOzl6VYUxhrow3waF0dggovJfYiBZSWfTAN4XLQ==`.
- The v0.0.4 Git tag resolves to source commit `ab8673658aeece52b6961d4aade2b0a62f7e1299`. The Cure53 2023 report scope names commit `3383ad927211615f3d70b5ceb5489f8a149be191`; these are not the same source revision (23 commits apart).
- The v0.0.4 source imports the package's CSPRNG subpath and changes input/range validation. Its polynomial coefficient generation samples the leading coefficient from the full byte range, including zero. Privy's 2025 engineering note describes this as a deliberate change to align with perfect-secrecy properties and says Cure53 revised its recommendation; that note is not itself a new audit report for the exact published tarball.
- Therefore upstream audit history is verified, but a strict audit-to-tarball sign-off is **not** claimed. The exact v0.0.4 tarball still needs direct registry metadata/signature/provenance verification and independent cryptographic review of the release diff and integration.
- The NovaX repository currently has **no root `package-lock.json`**. The SRI above is not yet enforced by NovaX's npm lockfile. Do not treat this dependency pin as complete supply-chain locking.

Evidence:
- npm package page: https://www.npmjs.com/package/shamir-secret-sharing
- upstream v0.0.4 tag: https://github.com/privy-io/shamir-secret-sharing/releases/tag/v0.0.4
- audited source commit: https://github.com/privy-io/shamir-secret-sharing/commit/3383ad927211615f3d70b5ceb5489f8a149be191
- v0.0.4 source commit: https://github.com/privy-io/shamir-secret-sharing/commit/ab8673658aeece52b6961d4aade2b0a62f7e1299
- Cure53 report: https://cure53.de/audit-report_privy-sss-library.pdf
- Privy 2025 coefficient note: https://blog.privy.io/blog/zero-leading-coefficients-cryptography
- corroborating published lockfile: https://code.demipass.com/demipass/blob/package-lock.json

## 2. Current NovaX CI evidence

PR head inspected: `1d1142e40ea76cda8ec10fe18506d2a8e26c4641`.

- NovaX CI run `52983703522`: **success**. Mobile core/WDK bundle and typechecks, web-wallet build, browser-extension build, and wallet tests all completed successfully.
- NovaX Vault validation run `52983703490`:
  - `wallet-core`: **success** — dependency install, `npm ls sodium-native --all`, wallet-core tests and typecheck all completed.
  - `mobile-typecheck`: **success** — dependency install, dependency-tree check and mobile TypeScript check completed.
  - `android-debug-build`: still **in progress** at `assembleDebug` after dependency install, sodium-native/MMKV/Nitro checks, WDK worklet bundle and Expo prebuild succeeded.
  - `ios-simulator-build`: **queued** at the time of this record.
- No APK/IPA build pass is claimed until the native jobs complete and their artifacts are verified.

## 3. WDK five-chain Vault key/signing boundary

- Existing `runtime.js` remains the ordinary-wallet path: it validates a BIP-39 phrase, derives a BIP-39 seed, then constructs WDK with that seed. It must not be reused to restore or unlock a Vault.
- The public WDK project and current wallet-module documentation describe the standard manager path as seed-phrase/BIP-39 based. Some modules expose custom signer interfaces, but the complete five-chain custom-signer contract and exact installed versions have not yet been reviewed end-to-end.
- No code currently proves that the independent Vault root can be transformed into five chain-specific signing keys without routing through BIP-39 or exposing raw keys. Do not pass the Vault root into the ordinary WDK constructor and do not convert it to a BIP-39 phrase.
- Required next phase: inspect exact pinned EVM, TRON, Bitcoin and Solana signer APIs; define a dedicated native/local Vault signer boundary; bind each chain derivation path to reviewed primitives; then add deterministic test vectors and sign/verify tests for all five chains. Until that is independently reviewed, Vault-to-WDK signing remains unimplemented.

References:
- https://github.com/tetherto/wdk
- https://github.com/tetherto/wdk-wallet-evm
- https://github.com/tetherto/wdk-wallet-tron
- https://github.com/tetherto/wdk-wallet-btc
- https://github.com/tetherto/wdk-wallet-solana

## 4. Zero-egress and data-flow audit

Not yet passed. Required evidence is a source-to-sink review and runtime instrumentation covering:
- RPC and HTTP clients, API requests, websocket messages and background sync;
- telemetry, analytics, crash reporting, breadcrumbs and diagnostics;
- console/structured logs, exception serialization and support exports;
- clipboard, screenshots, OS backups, app state persistence and navigation params;
- root bytes, share bytes, phrase strings, descriptors, derived keys and signing payloads.

The restore UI currently hands reconstructed root bytes to an application callback in memory. That callback is an explicit trust boundary and must be audited before it is wired into the production application. A comment saying “do not upload” is not an enforcement mechanism. Add tests that fail if secret-tagged values cross a network/log/analytics sink, and verify with runtime interception on Android and iOS.

## 5. Memory residue and native boundary

Not yet passed. Current JavaScript buffer clearing is best-effort only. Immutable strings, runtime copies, JIT/compiler temporaries and garbage collection prevent a guarantee of complete erasure. Required work:
- keep root/key operations in a native memory-safe boundary where feasible;
- avoid converting secret bytes to long-lived strings;
- zeroize native mutable buffers on every exit path;
- inspect crash dumps, heap snapshots, app-switcher snapshots and process lifecycle;
- test lock, background, force-close, crash, low-memory and device reboot paths;
- obtain independent review of the memory model.

## 6. Android/iOS device acceptance

Not yet passed. CI simulator/debug builds are not physical-device acceptance. Required drills:
- create Vault on device A, individually confirm every share, lock local mnemonic display, and verify no cloud/backend secret writes;
- restore on device B using only original share phrases at the original threshold;
- reject insufficient, duplicate, mixed-set, altered-threshold, corrupted and wrong-version shares;
- test app background/foreground, process death, restart, device lock/unlock, biometric changes, OS backup/restore and uninstall/reinstall;
- verify Android backup exclusion and iOS Keychain device-only semantics on physical devices;
- repeat on supported Android and iOS OS/device versions and preserve sanitized test evidence.

## Release decision

**Vault remains disabled.** The current passing CI covers code-level tests and typechecking only. It does not establish package audit approval, npm lockfile pinning, five-chain Vault signing, zero-egress, native memory erasure, physical cross-device recovery, or independent security approval.
