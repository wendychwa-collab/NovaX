#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRATE="$ROOT/native/novax-crypto-core"
OUTPUT="$ROOT/packages/mobile/modules/novax-vault-key-engine/android/src/main/jniLibs"

NDK="${ANDROID_NDK_HOME:-}"
if [[ -z "$NDK" ]]; then
  : "${ANDROID_HOME:?ANDROID_HOME or ANDROID_NDK_HOME must be set}"
  NDK="$(find "$ANDROID_HOME/ndk" -mindepth 1 -maxdepth 1 -type d | sort | tail -n 1)"
fi
: "${NDK:?Android NDK directory not found}"

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) HOST_TAG="linux-x86_64" ;;
  Darwin-arm64) HOST_TAG="darwin-arm64" ;;
  Darwin-x86_64) HOST_TAG="darwin-x86_64" ;;
  *) echo "Unsupported Android NDK host: $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac
NDK_BIN="$NDK/toolchains/llvm/prebuilt/$HOST_TAG/bin"
test -x "$NDK_BIN/aarch64-linux-android23-clang"
test -x "$NDK_BIN/x86_64-linux-android23-clang"

rustup target add aarch64-linux-android x86_64-linux-android
mkdir -p "$OUTPUT/arm64-v8a" "$OUTPUT/x86_64"
(
  cd "$CRATE"
  CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="$NDK_BIN/aarch64-linux-android23-clang" \
    cargo build --release --locked --target aarch64-linux-android
  CARGO_TARGET_X86_64_LINUX_ANDROID_LINKER="$NDK_BIN/x86_64-linux-android23-clang" \
    cargo build --release --locked --target x86_64-linux-android
)
install -m 0644 "$CRATE/target/aarch64-linux-android/release/libnovax_crypto_core.so" "$OUTPUT/arm64-v8a/libnovax_crypto_core.so"
install -m 0644 "$CRATE/target/x86_64-linux-android/release/libnovax_crypto_core.so" "$OUTPUT/x86_64/libnovax_crypto_core.so"
