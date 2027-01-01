#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRATE="$ROOT/native/novax-crypto-core"
HEADER="$CRATE/include/novax_crypto_core.h"
OUTPUT="$ROOT/packages/mobile/modules/novax-vault-key-engine/ios/NovaXCryptoCore.xcframework"

rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
(
  cd "$CRATE"
  cargo build --release --locked --target aarch64-apple-ios
  cargo build --release --locked --target aarch64-apple-ios-sim
  cargo build --release --locked --target x86_64-apple-ios
)
rm -rf "$OUTPUT"
xcodebuild -create-xcframework \
  -library "$CRATE/target/aarch64-apple-ios/release/libnovax_crypto_core.a" -headers "$CRATE/include" \
  -library "$CRATE/target/aarch64-apple-ios-sim/release/libnovax_crypto_core.a" -headers "$CRATE/include" \
  -library "$CRATE/target/x86_64-apple-ios/release/libnovax_crypto_core.a" -headers "$CRATE/include" \
  -output "$OUTPUT"
test -d "$OUTPUT"
