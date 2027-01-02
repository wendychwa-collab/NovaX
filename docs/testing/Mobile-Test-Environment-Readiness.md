# NovaX Android / iOS Native Test Environment Readiness

Status: **preparation checklist — device and host readiness not yet verified**.

This document defines the test environment needed for Slipcore and Vault integration. Listing a tool or device here does not mean it is installed, connected, or has passed a test.

## Android

### Host prerequisites
- [ ] Supported desktop host available (Windows, macOS, or Linux).
- [ ] Android Studio installed and first-run setup completed.
- [ ] Android SDK Platform, SDK Build-Tools, Platform-Tools, and Command-line Tools installed.
- [ ] Rust toolchain and Android Rust targets installed for the project's supported ABIs.
- [ ] Android NDK and CMake installed at versions pinned by the project.
- [ ] Project JNI build task runs from a clean checkout with locked dependencies.

### Runtime targets
- [ ] Android Emulator image installed for a supported API level.
- [ ] Emulator boots and can install/launch a trivial test APK.
- [ ] At least one physical Android test device available, with USB debugging enabled by its owner.
- [ ] Device ABI/API level recorded; USB install and log collection verified.
- [ ] Air-gap test can disable/deny Wi-Fi, cellular, Bluetooth/BLE, NFC, hotspot/tethering, and other applicable radios.

### Required NovaX acceptance evidence
- [ ] Rust JNI loads and reports the expected native ABI/version.
- [ ] Slipcore tests run on-device through the intended native boundary.
- [ ] Vault recovery succeeds using locally entered shares while all radios/network adapters are disabled.
- [ ] Secret buffers are cleared on success and injected failure paths; no secret appears in JNI results, logs, crash output, or app snapshots.
- [ ] Five-chain public addresses match the independent reference vectors and the iOS result.
- [ ] Negative tests prove secret-domain network/radio access is denied.

## iOS

### Host prerequisites
- [ ] A Mac capable of running a project-supported Xcode version is available.
- [ ] Xcode installed; first launch and required platform components completed.
- [ ] Command Line Tools selected and Swift toolchain available.
- [ ] Rust toolchain and required iOS Rust targets installed.
- [ ] iOS native library build and Swift FFI link succeed from a clean checkout.

### Runtime targets
- [ ] Required iOS Simulator runtime installed.
- [ ] Simulator boots and installs/launches a minimal test app.
- [ ] A physical iPhone test device is available for later device-only validation.
- [ ] Signing/provisioning is configured only when physical-device installation is required.
- [ ] Air-gap test procedure can disable/deny Wi-Fi, cellular, Bluetooth/BLE, NFC, UWB, and other applicable communication interfaces.

### Required NovaX acceptance evidence
- [ ] Swift FFI loads and reports the expected native ABI/version.
- [ ] Slipcore tests run through the intended Swift/native boundary.
- [ ] Vault recovery succeeds using locally entered shares with communication interfaces disabled.
- [ ] Secret buffers are cleared on success and injected failure paths; no secret appears in Swift objects, logs, crash output, snapshots, or FFI responses.
- [ ] Five-chain public addresses match the independent reference vectors and Android result.
- [ ] Negative tests prove secret-domain network/radio access is denied.

## Cross-platform test record

For each run, record commit SHA, OS version, device/emulator model, ABI, toolchain versions, test command, result, and artifact/log references. Never attach mnemonic words, shares, Master Secret, private keys, or other secret-bearing test data to CI artifacts.

| Gate | Android | iOS | Status |
|---|---|---|---|
| Host/toolchain ready | Pending | Pending | Not verified |
| Emulator/Simulator boots | Pending | Pending | Not verified |
| Native FFI/JNI smoke test | Pending | Pending | Not started |
| Slipcore on-device tests | Pending | Pending | Not started |
| Vault recovery, air-gapped | Pending | Pending | Not started |
| Memory zeroization/failure tests | Pending | Pending | Not started |
| Five-chain address parity | Pending | Pending | Not started |

## Important limitations

- Android Studio/Android Emulator can be prepared on a supported desktop host. iOS Simulator requires macOS and Xcode; it cannot be prepared or run from a Windows/Linux-only environment.
- A simulator pass is not equivalent to physical-device validation.
- Environment setup is not implementation acceptance. Do not enable production signing, real-asset transfers, Vault activation, or release builds based only on successful tool installation.
- No mnemonic or share phrase should be entered into ChatGPT, GitHub issues, CI logs, screenshots, or test reports.
