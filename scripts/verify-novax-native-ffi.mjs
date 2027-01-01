import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const [header, androidHeader, iosHeader, rust, kotlinBridge, jni, swiftBridge, expoKotlin, expoSwift, dictionary] = await Promise.all([
  read('native/novax-crypto-core/include/novax_crypto_core.h'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/cpp/include/novax_crypto_core.h'),
  read('packages/mobile/modules/novax-vault-key-engine/ios/novax_crypto_core.h'),
  read('native/novax-crypto-core/src/lib.rs'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NativeVaultRustBridge.kt'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/cpp/NativeVaultRustJni.cpp'),
  read('packages/mobile/modules/novax-vault-key-engine/ios/NovaXVaultRustBridge.swift'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt'),
  read('packages/mobile/modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift'),
  read('native/novax-crypto-core/data/nxms-v3-wordlist-candidate.txt')
])

const dictionaryWords = dictionary.trimEnd().split(String.fromCharCode(10))
assert.equal(dictionaryWords.length, 2048, 'NXMS V3 dictionary must contain exactly 2048 entries')
assert.equal(new Set(dictionaryWords).size, 2048, 'NXMS V3 dictionary entries must be unique')
assert.ok(dictionaryWords.every(word => /^[bcdfghjklmnprstvwxz][aeiou][bcdfghjklmnprstvwxz][aeiou][bcdfghjklmnprstvwxz][aeiou][bcdfghjklmnprstvwxz]$/.test(word)), 'NXMS V3 dictionary words must match the fixed seven-letter shape')
const dictionaryFingerprint = createHash('sha256').update(dictionary).digest('hex')
assert.equal(androidHeader, header, 'Android JNI header differs from canonical Rust C ABI header')
assert.equal(iosHeader, header, 'iOS Swift header differs from canonical Rust C ABI header')
for (const symbol of [
  'nx_vault_create_shamir_v2',
  'nx_vault_copy_share_phrase',
  'nx_vault_restore_original_nxms_v2_phrases',
  'nx_session_dispose'
]) {
  assert.match(header, new RegExp(symbol))
  assert.match(rust, new RegExp('fn ' + symbol))
  assert.match(jni, new RegExp(symbol))
  assert.match(swiftBridge, new RegExp(symbol))
}
assert.match(kotlinBridge, /external fun createShares/)
assert.match(kotlinBridge, /external fun copySharePhrase/)
assert.match(kotlinBridge, /external fun restoreOriginalShares/)
assert.match(kotlinBridge, /external fun disposeSession/)
assert.match(rust, /fn nx_core_is_available\(\) -> u8\s*\{ 0 \}/)
assert.match(expoKotlin, /Constants\("isAvailable" to false\)/)
assert.match(expoSwift, /"isAvailable": false/)
assert.doesNotMatch(expoKotlin, /copySharePhrase|restoreOriginalShares/)
assert.doesNotMatch(expoSwift, /copySharePhrase|restoreOriginalShares/)
process.stdout.write('NovaX Rust C ABI headers and private Android JNI/iOS Swift adapters are structurally aligned; public Expo bridge remains fail-closed.\n')
process.stdout.write('NXMS V3 dictionary candidate SHA-256: ' + dictionaryFingerprint + String.fromCharCode(10))
