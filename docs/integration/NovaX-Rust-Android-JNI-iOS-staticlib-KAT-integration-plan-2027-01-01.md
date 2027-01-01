# NovaX Rust Android JNI and iOS static library integration plan

Date: 2027-01-01
Status: **execution plan; native Rust linkage is not yet implemented**

## Shared core

One `novax-crypto-core` Rust crate is the only owner of root/share/child-key/signing secrets. Android and iOS use thin native adapters. React Native/JavaScript receives only public addresses, opaque session handles and signed transaction artifacts.

## Android

1. Build Rust for the supported Android ABIs with pinned NDK/toolchain and Cargo target versions.
2. Produce `libnovax_crypto_core.so` or an explicitly reviewed static linkage arrangement for each ABI.
3. Define a narrow JNI boundary with length-checked byte buffers and explicit ownership; no Java/Kotlin Strings for secret phrases/passwords.
4. Keep secret input in native-owned mutable buffers; avoid duplicate copies and clear buffers on all exit paths.
5. Add Kotlin instrumentation tests that call the actual JNI library, not a mock Expo module.
6. Record Cargo.lock hash, Rust version, NDK version, target triple, library SHA-256 and fixture corpus SHA-256.

## iOS

1. Build Rust static libraries for every supported iOS device/simulator target with pinned toolchain and target triples.
2. Package an XCFramework with architecture/platform slices and verify the lipo/framework metadata.
3. Link the XCFramework through the Podspec/Xcode target and expose a narrow Swift wrapper.
4. Keep secrets in native-owned Data/UnsafeMutableRawBufferPointer allocations with documented copy/zeroization limits.
5. Add Swift XCTest that calls the actual linked Rust library, not a stub or mock.
6. Record Cargo.lock hash, Rust version, Xcode/SDK version, target triple, library SHA-256 and fixture corpus SHA-256.

## Common parity gate

All Rust, Android and iOS tests consume exactly the same checked-in public fixture corpus. Compare exact output bytes and explicit error codes. A passing JS test or ABI shell test does not prove native linkage.

## Fail-closed sequencing

- Before Rust crypto exists: link/ABI smoke tests may run, but create/restore/derive/sign remain unavailable.
- After primitives are independently reviewed: run Rust host KATs.
- After platform linking: run Android JNI and iOS Swift XCTest with identical fixtures.
- Only after parity and adversarial tests pass may native capability reporting be changed.

No mobile rebuild is required merely to add this plan. Build only after a real implementation change and when no previously successful artifact must be preserved.
