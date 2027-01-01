#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRATE="$ROOT/native/novax-crypto-core"
OUTPUT="$ROOT/packages/mobile/modules/novax-vault-key-engine/android/src/main/jniLibs"

if ! command -v cargo-ndk >/dev/null 2>&1; then
  cargo install cargo-ndk --locked
fi

rustup target add aarch64-linux-android x86_64-linux-android
mkdir -p "$OUTPUT"
(
  cd "$CRATE"
  cargo ndk -t arm64-v8a -t x86_64 -o "$OUTPUT" build --release --locked
)
test -s "$OUTPUT/arm64-v8a/libnovax_crypto_core.so"
test -s "$OUTPUT/x86_64/libnovax_crypto_core.so"
