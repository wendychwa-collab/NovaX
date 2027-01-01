import { sha256 } from '@noble/hashes/sha2.js'
import { NXMS_1_WORDLIST, NXMS_1_WORDLIST_ID } from './nxms-1-wordlist.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'

export const NXMS_SCHEME = 'NOVAX-NXMS-1'
export const NXMS_VERSION = 1
export const NXMS_WORDLIST_SIZE = 2048
export const NXMS_MIN_WORDS = 8
export const NXMS_MAX_WORDS = 30
export { NXMS_1_WORDLIST, NXMS_1_WORDLIST_ID }
export const NXMS_1_WORDLIST_SHA256 = '8e85da62a38e85585b0b5e674036709f90c7db788243686d7ed8a074c54eb954'
const actualWordlistFingerprint = bytesToHex(sha256(new TextEncoder().encode(NXMS_1_WORDLIST.join('\n') + '\n')))
if (actualWordlistFingerprint !== NXMS_1_WORDLIST_SHA256) throw new Error('NXMS-1 dictionary fingerprint mismatch')
const CHECKSUM_BYTES = 4

function assertWordlist(wordlist) {
  if (!Array.isArray(wordlist) || wordlist.length !== NXMS_WORDLIST_SIZE) {
    throw new Error('NXMS-1 requires exactly 2048 dictionary entries')
  }
  const normalized = wordlist.map((word) => {
    if (typeof word !== 'string') throw new Error('NXMS-1 dictionary entries must be strings')
    const value = word.normalize('NFKD').trim().toLowerCase()
    if (!/^[a-z]{3,16}$/.test(value)) throw new Error('NXMS-1 words must be 3–16 lowercase ASCII letters')
    return value
  })
  if (new Set(normalized).size !== NXMS_WORDLIST_SIZE) throw new Error('NXMS-1 dictionary words must be unique')
  return normalized
}

function bytesToIndices(bytes) {
  const indices = []
  let accumulator = 0
  let bitCount = 0
  for (const byte of bytes) {
    accumulator = (accumulator << 8) | byte
    bitCount += 8
    while (bitCount >= 11) {
      bitCount -= 11
      indices.push((accumulator >>> bitCount) & 0x7ff)
      accumulator &= (1 << bitCount) - 1
    }
  }
  if (bitCount > 0) indices.push((accumulator << (11 - bitCount)) & 0x7ff)
  return { indices, paddingBits: (11 - bitCount) % 11 }
}

function indicesToBytes(indices, byteLength) {
  if (!Number.isInteger(byteLength) || byteLength < 1) throw new Error('NXMS-1 byteLength metadata is required')
  const expectedWords = Math.ceil((byteLength * 8) / 11)
  if (indices.length !== expectedWords) throw new Error('NXMS-1 word count does not match byteLength metadata')
  let accumulator = 0
  let bitCount = 0
  const output = []
  for (const index of indices) {
    accumulator = (accumulator << 11) | index
    bitCount += 11
    while (bitCount >= 8 && output.length < byteLength) {
      bitCount -= 8
      output.push((accumulator >>> bitCount) & 0xff)
      accumulator &= (1 << bitCount) - 1
    }
  }
  if (output.length !== byteLength || accumulator !== 0) throw new Error('NXMS-1 padding or payload length is invalid')
  return Uint8Array.from(output)
}

function checksum(payload) {
  return sha256(payload).slice(0, CHECKSUM_BYTES)
}

/**
 * Convert an opaque WDK Shamir hex payload to NXMS-1 words.
 * The WDK bytes are preserved exactly; only a 4-byte SHA-256 truncation is
 * appended for transcription-error detection. Recovery metadata is returned
 * separately and must be stored with the share, never guessed.
 */
export function encodeWdkShareToNxms(shareHex, wordlist = NXMS_1_WORDLIST, options = {}) {
  if (options.allowLegacyEncodingForMigrationTest !== true) {
    throw new Error('NXMS-1 disclosed dictionary is legacy decode-only; new Vault shares must use the reviewed Rust NXMS V2 frame encoder')
  }
  if (typeof shareHex !== 'string' || !/^(?:[0-9a-f]{2})+$/i.test(shareHex)) {
    throw new Error('A complete byte-aligned WDK share is required')
  }
  const dictionary = assertWordlist(wordlist)
  const payload = hexToBytes(shareHex)
  const check = checksum(payload)
  const framed = new Uint8Array(payload.length + CHECKSUM_BYTES)
  framed.set(payload)
  framed.set(check, payload.length)
  const { indices } = bytesToIndices(framed)
  const words = indices.map((index) => dictionary[index])
  if (words.length < NXMS_MIN_WORDS || words.length > NXMS_MAX_WORDS) {
    throw new Error(`NXMS-1 share length must be between ${NXMS_MIN_WORDS} and ${NXMS_MAX_WORDS} words; got ${words.length}`)
  }
  return Object.freeze({
    scheme: NXMS_SCHEME,
    version: NXMS_VERSION,
    byteLength: payload.length,
    wordCount: words.length,
    ...(wordlist === NXMS_1_WORDLIST ? { wordlistId: NXMS_1_WORDLIST_ID } : {}),
    words: Object.freeze(words),
    phrase: words.join(' ')
  })
}

/** Decode words using the separately persisted byteLength metadata. */
export function decodeNxmsToWdkShare(wordsOrPhrase, metadata, wordlist = NXMS_1_WORDLIST) {
  const dictionary = assertWordlist(wordlist)
  if (!metadata || metadata.scheme !== NXMS_SCHEME || metadata.version !== NXMS_VERSION ||
      !Number.isInteger(metadata.byteLength) || metadata.byteLength < 1 ||
      (wordlist === NXMS_1_WORDLIST && metadata.wordlistId !== NXMS_1_WORDLIST_ID)) {
    throw new Error('Valid NXMS-1 recovery metadata is required')
  }
  const words = Array.isArray(wordsOrPhrase)
    ? wordsOrPhrase
    : typeof wordsOrPhrase === 'string'
      ? wordsOrPhrase.normalize('NFKD').trim().toLowerCase().split(/\s+/)
      : null
  if (!words || words.length < NXMS_MIN_WORDS || words.length > NXMS_MAX_WORDS ||
      (metadata.wordCount !== undefined && metadata.wordCount !== words.length)) {
    throw new Error('NXMS-1 word count is outside the permitted range or metadata does not match')
  }
  const indexByWord = new Map(dictionary.map((word, index) => [word, index]))
  const indices = words.map((word) => {
    const index = indexByWord.get(String(word).normalize('NFKD').trim().toLowerCase())
    if (index === undefined) throw new Error('Unknown NXMS-1 dictionary word')
    return index
  })
  const framed = indicesToBytes(indices, metadata.byteLength + CHECKSUM_BYTES)
  const payload = framed.slice(0, metadata.byteLength)
  const supplied = framed.slice(metadata.byteLength)
  const expected = checksum(payload)
  let diff = 0
  for (let i = 0; i < CHECKSUM_BYTES; i++) diff |= supplied[i] ^ expected[i]
  if (diff !== 0) throw new Error('NXMS-1 checksum verification failed')
  return bytesToHex(payload)
}
