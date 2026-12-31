import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeVaultShareV2, decodeVaultShareV2 } from '../src/nxms-2.js'

test('NXMS-2 codec round-trips opaque share bytes losslessly', () => {
  const original = Uint8Array.from({ length: 33 }, (_, i) => (i * 37 + 11) & 0xff)
  const encoded = encodeVaultShareV2(original)
  const decoded = decodeVaultShareV2(encoded.phrase, {
    scheme: encoded.scheme,
    version: encoded.version,
    wordlistId: encoded.wordlistId,
    byteLength: encoded.byteLength,
    wordCount: encoded.wordCount
  })
  assert.deepEqual(decoded, original)
  decoded.fill(0)
  original.fill(0)
})

test('NXMS-2 codec rejects tampered phrases and incorrect descriptors', () => {
  const original = new Uint8Array(33).fill(42)
  const encoded = encodeVaultShareV2(original)
  assert.throws(() => decodeVaultShareV2(encoded.phrase.replace(/^\S+/, 'zzzzzzz'), encoded), /Unknown|checksum/)
  assert.throws(() => decodeVaultShareV2(encoded.phrase, { ...encoded, byteLength: 32 }), /word count|checksum|padding/)
  original.fill(0)
})
