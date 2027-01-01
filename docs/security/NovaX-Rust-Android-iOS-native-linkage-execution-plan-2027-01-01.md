# NovaX Rust-to-native platform integration plan

Date: 2027-01-01
Status: implementation plan; Rust linkage not implemented

## Verified current baseline

- Rust crate: native/novax-crypto-core, crate types rlib, staticlib and cdylib.
- Rust operations for Shamir create/restore, address derivation, signing and session disposal remain NotImplemented; core availability returns 0.
- Android Expo module is registered, but its Gradle configuration does not build Rust with the Android NDK, package a Rust shared library, or call JNI.
- iOS Expo module and Podspec exist. The Podspec currently compiles module source files and depends on ExpoModulesCore; it does not link a Rust static library or XCFramework.
- Kotlin and Swift methods still reject every secret operation. They are fail-closed scaffolds, not native bridges.
- Existing Android/iOS shell workflows compile app shells; they do not prove Rust target builds, native linking, or cryptographic parity.

## Target architecture

One Rust implementation owns all secret operations. Kotlin and Swift are thin byte-oriented bridges to that same implementation. No crypto algorithm is reimplemented in either platform layer.

Rust owns:
- CSPRNG root creation;
- NXMS V2 phrase frame parsing and encoding;
- Shamir split/reconstruction;
- root commitment and session lifecycle;
- five-chain key derivation and transaction signing;
- receipt/digest verification and secret memory handling.

Kotlin/Swift may receive only:
- opaque session handles;
- non-secret progress/status and error codes;
- public descriptors, addresses and public chain metadata;
- unsigned transaction bytes and signed transaction bytes where required by the approved API.

Mnemonic words, share bytes, root bytes and private keys must never cross the JavaScript bridge or be serialized into app state.

## Android work items

1. Select the reviewed ABI binding strategy (handwritten JNI or generated UniFFI); document ownership and panic/error mapping.
2. Add a reproducible Cargo/NDK build for the exact Android ABI(s), initially arm64-v8a; add other ABIs only when product requirements and CI capacity are confirmed.
3. Build the Rust shared library for the pinned NDK/API level and package it under the correct jniLibs/Gradle target.
4. Implement JNI byte-array input/output with strict length limits, no retained Java pointers, no secret strings and deterministic error mapping.
5. Add Kotlin instrumentation tests that load the shared KAT JSON fixture corpus and compare public outputs and error codes.
6. Verify library presence in the APK, ELF architecture, exported symbols, runtime load and native call execution on an emulator.
7. Test cancellation, activity backgrounding, process death and session disposal; document limits of managed-memory zeroization.

## iOS work items

1. Choose and pin a Rust target matrix: aarch64-apple-ios for device and aarch64-apple-ios-sim for Apple Silicon simulator; add x86_64 simulator only if required.
2. Build the static library for each target with a pinned Rust toolchain and Apple SDK/Xcode version.
3. Package target libraries and headers as a versioned XCFramework, or an equivalently reproducible static framework.
4. Update the existing Podspec to link the generated framework and required system libraries; verify module maps and architecture slices.
5. Implement a thin Swift byte-oriented wrapper with deterministic status/error mapping and no secret strings.
6. Add Swift XCTest loading the same JSON fixture bytes as Rust and Android.
7. Verify device/simulator architectures, link metadata, app launch and native calls.

## Shared CI requirements

- Pin Rust toolchain, NDK, Xcode and SDK versions.
- Cache only immutable, checksum-verified dependencies; use locked Cargo resolution.
- Add Rust host tests, Android target compile/link and instrumentation, iOS device/simulator compile/link and XCTest.
- Upload native libraries and test reports with commit SHA, toolchain versions and SHA-256.
- Record the exact shared fixture file SHA-256 in all platform jobs.
- Fail if a platform silently skips a vector or uses a separate expected-value file.
- Keep isAvailable=false until all required platform and security gates pass.

## No premature rebuild rule

Do not restart or repeat an already successful Android/iOS app build solely to show activity. New app builds are justified only after a code change that requires fresh artifact evidence and the user has authorized the new build under the project's build policy. Rust target compile/link tests may be run independently of a full app build when they do not overwrite or invalidate existing successful artifacts.

## Required acceptance evidence

- Rust target triple and crate build command;
- native library/framework artifact, architecture inspection and SHA-256;
- Android APK or iOS app commit provenance when a new app build is authorized;
- actual JNI/Swift native invocation result;
- KAT fixture hash, vector IDs and test counts;
- failure-path and no-secret-leak test evidence;
- independent reviewer signoff.

Until then, a successful Expo/Gradle/Xcode shell build is not evidence that the Vault cryptographic engine is linked or operational.
