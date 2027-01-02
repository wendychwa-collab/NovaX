#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRATE="$ROOT/native/novax-slipcore-ffi"
OUTPUT="$ROOT/packages/mobile/modules/novax-vault-key-engine/ios/NovaXSlipcoreFFI.xcframework"
SIMULATOR_DIR="$CRATE/target/novax-ios-simulator-universal"
SIMULATOR_LIBRARY="$SIMULATOR_DIR/libslipcore_ffi.a"

rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
(
  cd "$CRATE"
  cargo build --release --target aarch64-apple-ios
  cargo build --release --target aarch64-apple-ios-sim
  cargo build --release --target x86_64-apple-ios
)

# A single universal simulator library avoids passing two equivalent
# iOS-simulator platform slices to xcodebuild -create-xcframework.
rm -rf "$SIMULATOR_DIR"
mkdir -p "$SIMULATOR_DIR"
lipo -create \
  "$CRATE/target/aarch64-apple-ios-sim/release/libslipcore_ffi.a" \
  "$CRATE/target/x86_64-apple-ios/release/libslipcore_ffi.a" \
  -output "$SIMULATOR_LIBRARY"

rm -rf "$OUTPUT"
xcodebuild -create-xcframework \
  -library "$CRATE/target/aarch64-apple-ios/release/libslipcore_ffi.a" -headers "$CRATE/include" \
  -library "$SIMULATOR_LIBRARY" -headers "$CRATE/include" \
  -output "$OUTPUT"
test -d "$OUTPUT"
