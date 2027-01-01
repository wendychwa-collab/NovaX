import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  encodeWdkShareToNxms,
  decodeNxmsToWdkShare,
  NXMS_SCHEME,
  NXMS_MAX_WORDS
} from '../src/nxms-1.js'

// Test-only synthetic dictionary. The production dictionary must be curated,
// frozen, reviewed and shipped as a separately versioned 2048-word asset.
const letters = (n) => { let out = ''; for (let i = 0; i < 3; i++) { out = String.fromCharCode(97 + (n % 26)) + out; n = Math.floor(n / 26) } return out }
const wordlist = Array.from({ length: 2048 }, (_, i) => `word${letters(i)}`)

test('NXMS-1 round-trips WDK share bytes without changing them', () => {
  for (const length of [21, 25, 29, 33, 37]) {
    const source = Array.from({ length }, (_, i) => (i * 17 + length) & 0xff)
    const hex = source.map((byte) => byte.toString(16).padStart(2, '0')).join('')
    const encoded = encodeWdkShareToNxms(hex, NXMS_1_WORDLIST, { allowLegacyEncodingForMigrationTest: true }) wordlist)
    assert.equal(encoded.scheme, NXMS_SCHEME)
    assert.ok(encoded.wordCount >= 8 && encoded.wordCount <= NXMS_MAX_WORDS)
    assert.equal(decodeNxmsToWdkShare(encoded.words, encoded, wordlist), hex)
  }
})

test('NXMS-1 rejects unknown words, wrong metadata and transcription corruption', () => {
  const encoded = encodeWdkShareToNxms('ab'.repeat(37), NXMS_1_WORDLIST, { allowLegacyEncodingForMigrationTest: true }) wordlist)
  const damaged = [...encoded.words]
  damaged[0] = wordlist[(wordlist.indexOf(damaged[0]) + 1) % wordlist.length]
  assert.throws(() => decodeNxmsToWdkShare(damaged, encoded, wordlist), /checksum/)
  assert.throws(() => decodeNxmsToWdkShare(encoded.words, { ...encoded, byteLength: 36 }, wordlist), /word count|checksum|padding/)
  assert.throws(() => decodeNxmsToWdkShare(['not-in-dictionary', ...encoded.words.slice(1)], encoded, wordlist), /Unknown/)
})

test('NXMS-1 refuses a dictionary that is not exactly 2048 unique words', () => {
  assert.throws(() => encodeWdkShareToNxms('ab'.repeat(21), NXMS_1_WORDLIST, { allowLegacyEncodingForMigrationTest: true }) wordlist.slice(1)), /2048/)
  const duplicate = [...wordlist]
  duplicate[1] = duplicate[0]
  assert.throws(() => encodeWdkShareToNxms('ab'.repeat(21), NXMS_1_WORDLIST, { allowLegacyEncodingForMigrationTest: true }) duplicate), /unique/)
})


import { NXMS_1_WORDLIST, NXMS_1_WORDLIST_ID } from '../src/nxms-1-wordlist.js'

test('NovaX fixed dictionary has exactly 2048 stable, unique ASCII entries', () => {
  assert.equal(NXMS_1_WORDLIST.length, 2048)
  assert.equal(new Set(NXMS_1_WORDLIST).size, 2048)
  assert.equal(NXMS_1_WORDLIST_ID, 'novax-nxms1-en-2048-v2')
  assert.ok(NXMS_1_WORDLIST.every((word) => /^[a-z]{7}$/.test(word)))
  assert.equal(NXMS_1_WORDLIST[0], 'tuvufuh')
  assert.equal(NXMS_1_WORDLIST[2047], 'gumekeh')
})

test('default NXMS-1 encoder uses the frozen NovaX dictionary', () => {
  const source = 'a7'.repeat(37)
  const encoded = encodeWdkShareToNxms(source, NXMS_1_WORDLIST, { allowLegacyEncodingForMigrationTest: true })
  assert.equal(encoded.wordCount, 30)
  assert.equal(decodeNxmsToWdkShare(encoded.phrase, encoded), source)
})


test('canonical dictionary ID is required for default-dictionary recovery', () => {
  const encoded = encodeWdkShareToNxms('42'.repeat(21), NXMS_1_WORDLIST, { allowLegacyEncodingForMigrationTest: true })
  assert.throws(
    () => decodeNxmsToWdkShare(encoded.phrase, { ...encoded, wordlistId: 'other-dictionary-v1' }),
    /metadata/
  )
})


test('published CSV preserves every frozen dictionary index exactly', () => {
  const csv = readFileSync(new URL('../../../docs/security/NXMS-1-wordlist.csv', import.meta.url), 'utf8')
  const rows = csv.trimEnd().split('\n')
  assert.equal(rows[0], 'index,word')
  assert.equal(rows.length, 2049)
  for (let index = 0; index < NXMS_1_WORDLIST.length; index += 1) {
    assert.equal(rows[index + 1], index + ',' + NXMS_1_WORDLIST[index])
  }
})

test('NXMS-1 disclosed legacy dictionary cannot issue new shares by default', () => {
  assert.throws(() => encodeWdkShareToNxms('aabbccdd'), /decode-only/)
})
