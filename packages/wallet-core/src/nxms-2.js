import { sha256 } from '@noble/hashes/sha2.js'
import { NXMS_2_WORDLIST } from './nxms-2-wordlist.js'

export const NXMS_2_SCHEME = 'NOVAX-NXMS-2'
export const NXMS_2_VERSION = 2
export const NXMS_2_MIN_WORDS = 8
export const NXMS_2_MAX_WORDS = 30
export const NXMS_2_WORDLIST_ID = 'novax-nxms2-en-2048-v2'
export const NXMS_2_WORDLIST_SHA256 = '8e85da62a38e85585b0b5e674036709f90c7db788243686d7ed8a074c54eb954'
const CHECKSUM_BYTES = 4
const WORDS = NXMS_2_WORDLIST
const wordlistDigest = sha256(new TextEncoder().encode(WORDS.join('\n') + '\n'))
const actualWordlistFingerprint = Array.from(wordlistDigest, byte => byte.toString(16).padStart(2, '0')).join('')
wordlistDigest.fill(0)
if (actualWordlistFingerprint !== NXMS_2_WORDLIST_SHA256) throw new Error('NXMS-2 dictionary fingerprint mismatch')
const indexByWord = new Map(WORDS.map((word, index) => [word, index]))

function bytesToIndices(bytes) {
  const out = []
  let acc = 0, bits = 0
  for (const byte of bytes) {
    acc = (acc << 8) | byte
    bits += 8
    while (bits >= 11) {
      bits -= 11
      out.push((acc >>> bits) & 0x7ff)
      acc &= (1 << bits) - 1
    }
  }
  if (bits) out.push((acc << (11 - bits)) & 0x7ff)
  return out
}

function indicesToBytes(indices, byteLength) {
  if (!Number.isInteger(byteLength) || byteLength < 1) throw new Error('NXMS-2 byteLength metadata is required')
  if (indices.length !== Math.ceil(byteLength * 8 / 11)) throw new Error('NXMS-2 word count does not match byteLength')
  let acc = 0, bits = 0
  const out = []
  for (const index of indices) {
    acc = (acc << 11) | index
    bits += 11
    while (bits >= 8 && out.length < byteLength) {
      bits -= 8
      out.push((acc >>> bits) & 0xff)
      acc &= (1 << bits) - 1
    }
  }
  if (out.length !== byteLength || acc !== 0) throw new Error('NXMS-2 padding is invalid')
  return Uint8Array.from(out)
}

function checksum(bytes) {
  const fullDigest = sha256(bytes)
  try {
    return fullDigest.slice(0, CHECKSUM_BYTES)
  } finally {
    fullDigest.fill(0)
  }
}

/** Encode one opaque Shamir share. Public descriptor metadata is deliberately separate. */
export function encodeVaultShareV2(shareBytes, options = {}) {
  if (options.allowLegacyEncodingForMigrationTest !== true) {
    throw new Error('NXMS-2 disclosed dictionary is legacy decode-only; new Vault shares must use the reviewed Rust NXMS V2 frame encoder')
  }
  if (!(shareBytes instanceof Uint8Array) || shareBytes.byteLength < 2) throw new Error('A complete Shamir share is required')
  const framed = new Uint8Array(shareBytes.length + CHECKSUM_BYTES)
  const digest = checksum(shareBytes)
  try {
    framed.set(shareBytes)
    framed.set(digest, shareBytes.length)
    const indices = bytesToIndices(framed)
    try {
      const words = indices.map(i => WORDS[i])
      if (words.length < NXMS_2_MIN_WORDS || words.length > NXMS_2_MAX_WORDS) {
        throw new Error(`NXMS-2 share must contain 8–30 words; got ${words.length}`)
      }
      return Object.freeze({
        scheme: NXMS_2_SCHEME,
        version: NXMS_2_VERSION,
        wordlistId: NXMS_2_WORDLIST_ID,
        byteLength: shareBytes.length,
        wordCount: words.length,
        phrase: words.join(' '),
        words: Object.freeze(words)
      })
    } finally {
      indices.fill(0)
    }
  } finally {
    digest.fill(0)
    framed.fill(0)
  }
}

/** Decode with explicit public descriptor metadata; never infer or migrate V1. */
export function decodeVaultShareV2(phrase, metadata) {
  if (!metadata || metadata.scheme !== NXMS_2_SCHEME || metadata.version !== NXMS_2_VERSION ||
      metadata.wordlistId !== NXMS_2_WORDLIST_ID || !Number.isInteger(metadata.byteLength) ||
      metadata.byteLength < 2) throw new Error('Valid NXMS-2 share descriptor is required')
  const words = Array.isArray(phrase) ? phrase : typeof phrase === 'string'
    ? phrase.normalize('NFKD').trim().toLowerCase().split(/\s+/) : null
  if (!words || words.length < NXMS_2_MIN_WORDS || words.length > NXMS_2_MAX_WORDS ||
      words.length !== metadata.wordCount) throw new Error('NXMS-2 phrase length or descriptor mismatch')
  const indices = words.map(word => {
    const index = indexByWord.get(String(word).normalize('NFKD').trim().toLowerCase())
    if (index === undefined) throw new Error('Unknown NXMS-2 dictionary word')
    return index
  })
  let framed, payload, supplied, expected
  try {
    framed = indicesToBytes(indices, metadata.byteLength + CHECKSUM_BYTES)
    payload = framed.slice(0, metadata.byteLength)
    supplied = framed.slice(metadata.byteLength)
    expected = checksum(payload)
    let diff = 0
    for (let i = 0; i < CHECKSUM_BYTES; i++) diff |= supplied[i] ^ expected[i]
    if (diff !== 0) {
      payload.fill(0)
      throw new Error('NXMS-2 checksum verification failed')
    }
    return payload
  } finally {
    indices.fill(0)
    framed?.fill(0)
    supplied?.fill(0)
    expected?.fill(0)
  }
}
