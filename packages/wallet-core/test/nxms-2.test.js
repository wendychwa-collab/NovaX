import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeVaultShareV2, decodeVaultShareV2, NXMS_2_WORDLIST_ID, NXMS_2_WORDLIST_SHA256 } from '../src/nxms-2.js'
import { NXMS_2_WORDLIST } from '../src/nxms-2-wordlist.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

test('NXMS-2 codec round-trips opaque share bytes losslessly', () => {
  const original = Uint8Array.from({ length: 33 }, (_, i) => (i * 37 + 11) & 0xff)
  const encoded = encodeVaultShareV2(original, { allowLegacyEncodingForMigrationTest: true })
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
  const encoded = encodeVaultShareV2(original, { allowLegacyEncodingForMigrationTest: true })
  assert.throws(() => decodeVaultShareV2(encoded.phrase.replace(/^\S+/, 'zzzzzzz'), encoded), /Unknown|checksum/)
  assert.throws(() => decodeVaultShareV2(encoded.phrase, { ...encoded, byteLength: 32 }), /word count|checksum|padding/)
  original.fill(0)
})


test('NXMS-2 binds the frozen 2048-word NovaX dictionary to its published fingerprint',()=>{
 assert.equal(NXMS_2_WORDLIST_ID,'novax-nxms2-en-2048-v2')
 assert.equal(NXMS_2_WORDLIST.length,2048)
 assert.equal(new Set(NXMS_2_WORDLIST).size,2048)
 assert.equal(bytesToHex(sha256(new TextEncoder().encode(NXMS_2_WORDLIST.join('\n')+'\n'))),NXMS_2_WORDLIST_SHA256)
 assert.equal(NXMS_2_WORDLIST_SHA256,'8e85da62a38e85585b0b5e674036709f90c7db788243686d7ed8a074c54eb954')
})

test('NXMS-2 disclosed legacy dictionary cannot issue new shares by default', () => {
  assert.throws(() => encodeVaultShareV2(new Uint8Array(32).fill(7)), /decode-only/)
})
