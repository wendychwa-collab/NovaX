# NovaX Vault Android / iOS acceptance matrix

Status: **NOT RUN ON PHYSICAL DEVICES — release gate remains closed**.

## Current CI evidence

Latest code head at this update: `148643c5c1a0a296fa3ba5a88c5cde873c4f66c0`.

GitHub Actions run: [52993046823](https://github.com/wendychwa-collab/NovaX/actions/runs/52993046823).

| Platform / gate | Current result | Meaning |
|---|---|---|
| wallet-core | PASS | Core automated tests passed for this run's head. |
| mobile TypeScript | PASS | React Native TypeScript checks passed for this run's head. |
| Android debug APK | IN PROGRESS at last inspection | Gradle `assembleDebug` was still running; no APK success claim. |
| iOS simulator | QUEUED at last inspection | No iOS build result yet. |
| Android physical device | NOT RUN | Requires real hardware. |
| iOS physical device | NOT RUN | Requires real hardware. |
| Cross-device restore | NOT RUN | Requires the completed native engine and real devices. |

CI success is not a Vault security sign-off. The current native bridge wrapper intentionally fails closed because no `NovaXVaultKeyEngine` Kotlin/Swift implementation is registered.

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
