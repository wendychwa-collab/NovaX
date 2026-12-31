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
const letters = (n) => { let out = ''; for (let i = 0; i < 3; i++) { out = String.fromCharCode(97 + (n % 26)) + out; n = Math.floor(n / 26) } return out }\nconst wordlist = Array.from({ length: 2048 }, (_, i) => `word${letters(i)}`)

test('NXMS-1 round-trips WDK share bytes without changing them', () => {
  for (const length of [21, 25, 29, 33, 37]) {
    const source = Array.from({ length }, (_, i) => (i * 17 + length) & 0xff)
    const hex = source.map((byte) => byte.toString(16).padStart(2, '0')).join('')
    const encoded = encodeWdkShareToNxms(hex, wordlist)
    assert.equal(encoded.scheme, NXMS_SCHEME)
    assert.ok(encoded.wordCount >= 8 && encoded.wordCount <= NXMS_MAX_WORDS)
    assert.equal(decodeNxmsToWdkShare(encoded.words, encoded, wordlist), hex)
  }
})

test('NXMS-1 rejects unknown words, wrong metadata and transcription corruption', () => {
  const encoded = encodeWdkShareToNxms('ab'.repeat(37), wordlist)
  const damaged = [...encoded.words]
  damaged[0] = wordlist[(wordlist.indexOf(damaged[0]) + 1) % wordlist.length]
  assert.throws(() => decodeNxmsToWdkShare(damaged, encoded, wordlist), /checksum/)
  assert.throws(() => decodeNxmsToWdkShare(encoded.words, { ...encoded, byteLength: 36 }, wordlist), /word count|checksum|padding/)
  assert.throws(() => decodeNxmsToWdkShare(['not-in-dictionary', ...encoded.words.slice(1)], encoded, wordlist), /Unknown/)
})

test('NXMS-1 refuses a dictionary that is not exactly 2048 unique words', () => {
  assert.throws(() => encodeWdkShareToNxms('ab'.repeat(21), wordlist.slice(1)), /2048/)
  const duplicate = [...wordlist]
  duplicate[1] = duplicate[0]
  assert.throws(() => encodeWdkShareToNxms('ab'.repeat(21), duplicate), /unique/)
})
