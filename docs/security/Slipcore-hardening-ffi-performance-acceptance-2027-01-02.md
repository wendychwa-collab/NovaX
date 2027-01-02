# Slipcore next-stage execution and acceptance gates

Date: 2027-01-02
Branch: feat/novax-slip39-native-migration
PR: #32 (must remain Draft until all gates pass)

## Parallel workstreams

The following workstreams proceed in parallel, with integration gated by their
own evidence. A file existing, a workflow being configured, or a host test
passing does not mean mobile integration or security acceptance has passed.

1. Fuzz: independent fuzz targets for EMS, Share, RS1024, Shamir, and
   Group/Member recovery. Fuzz inputs are bounded; crash cases become permanent
   regression tests. The CI campaign is a short smoke run, not sustained fuzzing.
2. Secret lifetime review: trace Master Secret, EMS, PBKDF2 password/salt/output,
   Feistel halves, Shamir coefficients, digest/random buffers, recovered
   intermediates and phrase buffers across success, errors, early returns,
   allocation failures, panic/unwind, cancellation and session disposal.
3. Native FFI: integrate Slipcore as a distinct SLIP-0039 path. Do not silently
   route SLIP-0039 operations to the existing NXMS V2 JNI/Swift bridge or change
   the NXMS V2 legacy format. Use a typed opaque session handle and narrow C ABI.
4. Android: JNI calls the Slipcore-backed C ABI directly. Secret phrase bytes
   may be copied only into native-owned mutable buffers used by the trusted
   local display/recovery UI; never to React Native, JavaScript, logs, analytics
   or crash telemetry.
5. iOS: Swift calls the same C ABI. Use mutable native-owned buffers with
   explicit lifetime/zeroization handling; never bridge phrase or Master Secret
   bytes into JavaScript or diagnostic output.
6. Cross-platform parity: the exact same fixed public fixture corpus and
   negative cases run through Rust host, Android JNI and iOS Swift FFI. Compare
   statuses and exact non-secret fixture results, not secret values in logs.

## FFI separation requirements

- native/novax-slip39 is the canonical implementation of the unmodified
  SLIP-0039 wordlist, 33-word 256-bit share format, RS1024, GF(256), Group /
  Member thresholds and EMS.
- The existing native/novax-crypto-core JNI/Swift bridge currently exposes
  NXMS V2-oriented operations. Existing JNI/Swift smoke tests therefore do not
  count as Slipcore integration tests.
- Implemented an initial separate C ABI crate at
  `native/novax-slipcore-ffi`, depending on Slipcore plus the standalone
  `native/novax-key-derivation` crate. The existing NXMS V2 core also uses
  that shared address-derivation crate, but Slipcore FFI does not depend on or
  link the legacy NXMS V2 crate. This preserves a distinct SLIP-0039 session
  registry and does not alter the legacy format.
- Added opaque random 64-bit sessions owning the transient Master Secret and
  Share values; 15-minute idle expiry; explicit lock-one, lock-all and dispose.
  The handle is not a pointer/address and no Master Secret, EMS plaintext,
  private-key or Shamir coefficient getter is exported.
- Added native ABI operations for Vault create, original-share restore,
  share count, one-phrase-at-a-time output, per-share backup acknowledgement,
  session locking/disposal and five-chain public-address derivation.
- Address derivation borrows the Master Secret only inside the Rust runtime;
  only the public address string crosses the C ABI. Android JNI and iOS Swift
  wrappers are separate from the old NXMS V2 bridge and are not Expo
  AsyncFunctions.
- Android source now has a dedicated JNI adapter/Kotlin entry point and
  NDK build script. iOS source now has a dedicated Swift wrapper, bridging
  header, podspec XCFramework declaration and static-library build script.
  These source-level additions are not yet evidence of successful Android/iOS
  compilation or real-device operation.
- Vault recovery accepts original 33-word SLIP-0039 phrases and their original
  metadata; subscription/Pro entitlement is not checked during recovery.
- Remaining FFI acceptance: CI compile/test on current head, actual Android
  NDK/JNI and iOS XCFramework/Swift compile, five-chain same-vector parity,
  malformed/stale/forged/concurrent handle tests, lifecycle and memory
  zeroization tests, device-level recovery/derivation verification.

## Secret clearing review

The EMS code now wraps PBKDF2 password, salt, round output, Feistel halves and
temporary result buffers in Zeroizing. The Share codec also wraps the decoded
word-index list, packed bit buffers, reconstructed byte buffer, encoded index
buffer and value-to-index scratch list. RS1024 checksum creation and verification
wrap their combined input vectors in Zeroizing. The word parser clears a
partially built index vector on malformed-word early return. These targeted
changes add drop-based clearing protection alongside explicit clearing where
appropriate; they are not completion of the full secret-lifetime audit.

The full review must also inspect Shamir and Group implementation details,
allocator/Vec reallocations, clones, secret-bearing error paths, platform byte
arrays, native UI copies, cancellation, app backgrounding, logging, crash
reporting and compiler-optimized release builds. Any path without a defensible
clearing guarantee remains a blocker. Do not claim ordinary drop of a Vec
clears its contents.

## Exponent and performance policy

SLIP-0039 stores a four-bit iteration exponent in each share. The standard
PBKDF2-HMAC-SHA256 iteration count is 10,000 x 2^e in total, implemented as
four rounds of 2,500 x 2^e iterations each.

Illustrative total iteration counts:
- e=0: 10,000
- e=1: 20,000
- e=5: 320,000
- e=10: 10,240,000
- e=15: 327,680,000

Policy:
- New NovaX Vault creation uses the product-selected low exponent (initial
  benchmark profile: e=1). This is a product profile choice, not a change to
  the SLIP-0039 standard.
- Recovery must honor the original valid exponent in the mnemonic metadata,
  including high values up to the standard four-bit maximum. Never clamp,
  rewrite, or silently reject a valid share solely to make recovery faster.
- PBKDF2 work runs away from the UI/main thread. Native UI remains responsive
  and displays an honest busy/progress state. Backgrounding or cancellation must
  reach a safe cleanup boundary; no partial Vault/session may be published.
- High exponent may legitimately take much longer than new Vault creation.
  Do not invent a fixed completion time before measuring supported devices.

## Required performance and reliability tests

The Rust test module includes two ignored/manual harnesses:
- benchmark_low_exponent_vault_creation_profiles: e=1 creation, Group/Member
  split and 33-word encoding for 2/3 and 8/8 profiles.
- stress_high_exponent_vault_recovery: full create/split/encode/recover/decrypt
  round trip at e=10 and e=15 using a 2/3 profile.

Run host measurements with:
    cargo test --manifest-path native/novax-slip39/Cargo.toml benchmark_low_exponent_vault_creation_profiles -- --ignored --nocapture
and
    cargo test --manifest-path native/novax-slip39/Cargo.toml stress_high_exponent_vault_recovery -- --ignored --nocapture

These are host diagnostics, not substitutes for Android/iOS device measurements.
The device acceptance matrix must record, for each minimum-supported Android
and iPhone model: OS/build, CPU class, thermal state, battery state, exponent,
profile, wall time, peak memory, UI frame stalls, completion/failure, and
whether the app remained responsive. Repeat enough times to report P50/P95 and
cold/warm results. Include:
- e=1 new Vault creation with 2/3 and 8/8 share generation and phrase encoding;
- e=10 and e=15 recovery from original shares;
- malformed checksum / insufficient shares must fail without creating a session;
- low-memory pressure, app background/foreground, cancellation and process
  interruption must not leave a partial or unlocked Vault;
- repeat create/recover cycles to catch leaks and gradual slowdown.

## CI gates and reporting

- Existing Slipcore CI: formatting, offline secret-crate dependency boundary,
  Clippy with warnings denied, Rust tests, and pinned Trezor reference vectors.
- New NovaX Slipcore hardening workflow: five independent bounded fuzz smoke
  jobs. A passing smoke run is not sustained fuzz acceptance.
- Separate CI jobs cover Android JNI compile and a JVM/JNI host-runtime parity
  smoke, iOS Swift FFI compile and a Swift host-runtime parity smoke, shared
  five-chain derivation KATs, and opaque-session host tests. Still add actual
  Android emulator instrumentation, iOS Simulator XCTest, device parity,
  sanitizers, sustained fuzz and full secret-boundary/security review.
- Each gate reports status as not started / implemented / compiled / tested /
  independently verified / security reviewed / accepted, with commit SHA and
  CI URL. Never combine these states into a single "done" label.

## Release boundary

Keep nx_core_is_available() == 0, production recovery/signing disabled, PR #32
Draft, and no real-asset transfers until all relevant Rust, Fuzz, zeroization,
JNI, Swift FFI, parity, device performance and independent security review gates
have passed.
