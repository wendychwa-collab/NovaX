import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const [header, androidHeader, iosHeader, rust, kotlinBridge, jni, swiftBridge, expoKotlin, expoSwift, dictionary, nxms1Source, nxms2Source, phraseVectorSource] = await Promise.all([
  read('native/novax-crypto-core/include/novax_crypto_core.h'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/cpp/include/novax_crypto_core.h'),
  read('packages/mobile/modules/novax-vault-key-engine/ios/novax_crypto_core.h'),
  read('native/novax-crypto-core/src/lib.rs'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NativeVaultRustBridge.kt'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/cpp/NativeVaultRustJni.cpp'),
  read('packages/mobile/modules/novax-vault-key-engine/ios/NovaXVaultRustBridge.swift'),
  read('packages/mobile/modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt'),
  read('packages/mobile/modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift'),
  read('native/novax-crypto-core/data/nxms-v3-wordlist-candidate.txt'),
  read('packages/wallet-core/src/nxms-1-wordlist.js'),
  read('packages/wallet-core/src/nxms-2-wordlist.js'),
  read('test-vectors/fixtures/novax-nxms-v3-phrase-vectors-v1.json')
])

const dictionaryWords = dictionary.trimEnd().split(String.fromCharCode(10))
assert.equal(dictionaryWords.length, 2048, 'NXMS V3 dictionary must contain exactly 2048 entries')
assert.equal(new Set(dictionaryWords).size, 2048, 'NXMS V3 dictionary entries must be unique')
assert.ok(dictionaryWords.every(word => /^[bcdfghjklmnprstvwxz][aeiou][bcdfghjklmnprstvwxz][aeiou][bcdfghjklmnprstvwxz][aeiou][bcdfghjklmnprstvwxz]$/.test(word)), 'NXMS V3 dictionary words must match the fixed seven-letter shape')
const dictionaryFingerprint = createHash('sha256').update(dictionary).digest('hex')
const FROZEN_NXMS_V3_DICTIONARY_SHA256 = 'b69f8a3c24127497c42a834d5f445a31623c62272a71d143390c43cb0f0171ec'
assert.equal(dictionaryFingerprint, FROZEN_NXMS_V3_DICTIONARY_SHA256, 'NXMS V3 dictionary fingerprint changed; protocol version and review required')

const parseLegacyWords = (source, label) => {
  const match = source.match(/const WORDS = `([\\s\\S]*?)`/)
  assert.ok(match, label + ' wordlist declaration was not found')
  const words = match[1].trim().split(/\\s+/)
  assert.equal(words.length, 2048, label + ' must contain 2048 words')
  assert.equal(new Set(words).size, 2048, label + ' must be unique')
  return new Set(words)
}
const legacyNxms1 = parseLegacyWords(nxms1Source, 'NXMS-1')
const legacyNxms2 = parseLegacyWords(nxms2Source, 'NXMS-2')
assert.ok(dictionaryWords.every(word => !legacyNxms1.has(word)), 'NXMS V3 must not overlap the NXMS-1 legacy dictionary')
assert.ok(dictionaryWords.every(word => !legacyNxms2.has(word)), 'NXMS V3 must not overlap the NXMS-2 legacy dictionary')

const phraseVector = JSON.parse(phraseVectorSource)
assert.equal(phraseVector.dictionary_id, 'novax-nxms2-en-2048-v3')
assert.equal(phraseVector.word_count, 41)
assert.equal(phraseVector.words.length, 41)
assert.equal(phraseVector.word_indices.length, 41)
for (let i = 0; i < 41; i += 1) {
  assert.equal(dictionaryWords[phraseVector.word_indices[i]], phraseVector.words[i], 'Cross-runtime NXMS V3 vector mismatch at word ' + i)
}
assert.equal(Buffer.from(phraseVector.frame_hex, 'hex').length, 56, 'NXMS V3 vector frame must be 56 bytes')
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
