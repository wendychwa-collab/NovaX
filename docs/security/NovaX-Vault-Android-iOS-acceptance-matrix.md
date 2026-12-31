# NovaX Vault Android / iOS acceptance matrix

Status: **NOT RUN ON PHYSICAL DEVICES — release gate remains closed**.

## Automated build gates

| Platform | Required automated gate | Current evidence |
|---|---|---|
| Android | WDK bundle, Expo prebuild, Gradle debug APK | GitHub Actions run 335 in progress |
| iOS | WDK bundle, Expo prebuild, CocoaPods, simulator build | GitHub Actions run 335 queued |
| Shared | wallet-core tests, mobile TypeScript check | GitHub Actions run 335 in progress |

## Physical-device cross-device restore drill

Must be run with at least one real Android device and one real iPhone/iPad. Do not use production funds or mainnet accounts.

1. Android creates a test Vault using a test-only random root and selected k-of-n profile.
2. Each X share is shown on its own forward-only three-stage page. Confirm no back navigation, clipboard/export controls, app-switcher preview, screen capture leakage, logs or analytics contain a phrase.
3. Save original shares independently. Remove the creating device's app data and verify no local secret can be recovered from app storage, Android backup or cloud backup.
4. Restore on iOS using only the original share phrases and matching public descriptors from the same share-set. Verify threshold, root commitment and all five public addresses against the independent test record.
5. Restore the same Vault on Android from the same original shares. Verify identical addresses and derivation vectors.
6. Negative tests: BIP-39 phrase, mixed share-set, duplicate index, wrong threshold, wrong dictionary version, insufficient shares, altered phrase and corrupted descriptor must all fail.
7. Reverse direction: create on iOS, restore on Android.
8. Interrupt creation/restore by backgrounding, force-closing, rebooting, screen locking and process termination. Confirm native session disposal and that no root/private key survives outside the approved native session.
9. Verify transaction signing and address derivation for Ethereum, BNB, TRON, Bitcoin and Solana against independent vectors; verify signatures and reject wrong-network transactions.
10. Inspect crash reports, app logs, OS backups, device filesystem and network telemetry. Only public metadata and explicitly user-authorized transaction artifacts may leave the device.

## Evidence required before sign-off

- Android APK and iOS simulator/physical build artifact hashes.
- Device models, OS versions, app commit SHA and build fingerprints.
- Screen recordings of forward-only share ceremony (using synthetic test secrets only).
- Cross-device test vector report with public addresses and signature verification results.
- Backup/restore inspection results and crash/log/telemetry scan.
- Native memory cleanup report and independent reviewer approval.

## Release rule

Simulator build success is not physical-device acceptance. No Vault release, production account creation or mainnet use until all steps pass and evidence is attached to the PR.
