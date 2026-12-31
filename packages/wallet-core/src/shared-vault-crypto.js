import { splitMnemonic, combineMnemonic, encrypt as wdkEncrypt, decrypt as wdkDecrypt } from '@tetherto/wdk-utils'
import { validateMnemonic } from 'bip39'
import { hmac } from '@noble/hashes/hmac.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js'
import { encodeWdkShareToNxms, decodeNxmsToWdkShare, NXMS_SCHEME, NXMS_VERSION, NXMS_1_WORDLIST_ID } from './nxms-1.js'

const SCHEME = 'WDK-SHAMIR-BIP39'
const VERSION = 1
const AUTH_TAG_BYTES = 32

const NXMS_AUTH_KEY_CAPSULE_SCHEME = 'NOVAX-NXMS-1-AUTH-KEY'
const NXMS_AUTH_KEY_CAPSULE_VERSION = 1

/**
 * Portable, separately encrypted copy of the HMAC key. Never bundle this
 * capsule with the set of share phrases; store it in a different location.
 * The passphrase is user supplied and is never persisted by this module.
 */
export function createNxmsAuthenticationKeyCapsule(authenticationKeyHex, recoveryPassphrase) {
  assertEncryptionPassphrase(recoveryPassphrase)
  const key = parseAuthenticationKey(authenticationKeyHex)
  key.fill(0)
  return Object.freeze({
    scheme: NXMS_AUTH_KEY_CAPSULE_SCHEME,
    version: NXMS_AUTH_KEY_CAPSULE_VERSION,
    cipher: 'WDK-AES-256-GCM-SCRYPT',
    payload: wdkEncrypt(authenticationKeyHex, recoveryPassphrase)
  })
}

export function restoreNxmsAuthenticationKeyFromCapsule(capsule, recoveryPassphrase) {
  assertEncryptionPassphrase(recoveryPassphrase)
  if (!capsule || capsule.scheme !== NXMS_AUTH_KEY_CAPSULE_SCHEME ||
      capsule.version !== NXMS_AUTH_KEY_CAPSULE_VERSION ||
      capsule.cipher !== 'WDK-AES-256-GCM-SCRYPT' || typeof capsule.payload !== 'string') {
    throw new Error('Invalid NXMS-1 authentication-key recovery capsule')
  }
  const keyHex = wdkDecrypt(capsule.payload, recoveryPassphrase)
  const key = parseAuthenticationKey(keyHex)
  key.fill(0)
  return keyHex
}

function canonicalShareRecord(record) {
  return JSON.stringify([record.scheme, record.version, record.shareSetId, record.index, record.threshold, record.totalShares, record.share])
}

function parseAuthenticationKey(keyHex) {
  if (typeof keyHex !== 'string' || !/^[0-9a-f]{64}$/i.test(keyHex)) throw new Error('A separately protected 32-byte share authentication key is required')
  return hexToBytes(keyHex)
}

function equalHexConstantTime(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length % 2) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 2) diff |= parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16)
  return diff === 0
}

export function generateShareAuthenticationKey() {
  const crypto = globalThis.crypto
  if (!crypto?.getRandomValues) throw new Error('Secure random generation is unavailable')
  const key = crypto.getRandomValues(new Uint8Array(AUTH_TAG_BYTES))
  try { return bytesToHex(key) } finally { key.fill(0) }
}

export function createShareAuthenticationRecord(record, authenticationKeyHex) {
  if (!record || !validateShamirMnemonicShare(record) || record.scheme !== SCHEME || record.version !== VERSION ||
      typeof record.shareSetId !== 'string' || !record.shareSetId || !Number.isInteger(record.index) ||
      !Number.isInteger(record.threshold) || !Number.isInteger(record.totalShares) || record.index < 1 ||
      record.threshold < 2 || record.totalShares < record.threshold || record.index > record.totalShares) throw new Error('Invalid share record for authentication')
  const key = parseAuthenticationKey(authenticationKeyHex)
  try {
    const tag = hmac(sha256, key, new TextEncoder().encode(canonicalShareRecord(record)))
    return Object.freeze({ scheme: SCHEME, version: VERSION, shareSetId: record.shareSetId, index: record.index, tag: bytesToHex(tag) })
  } finally { key.fill(0) }
}

export function verifyShareAuthenticationRecord(record, authenticationRecord, authenticationKeyHex) {
  if (!authenticationRecord || authenticationRecord.scheme !== SCHEME || authenticationRecord.version !== VERSION ||
      authenticationRecord.shareSetId !== record?.shareSetId || authenticationRecord.index !== record?.index ||
      typeof authenticationRecord.tag !== 'string' || !/^[0-9a-f]{64}$/i.test(authenticationRecord.tag)) return false
  try {
    const expected = createShareAuthenticationRecord(record, authenticationKeyHex)
    return equalHexConstantTime(expected.tag, authenticationRecord.tag)
  } catch { return false }
}

export function createShareAuthenticator(authenticationRecords, authenticationKeyHex) {
  if (!Array.isArray(authenticationRecords)) throw new Error('Share authentication records are required')
  const byIndex = new Map(authenticationRecords.map(item => [item.index, item]))
  return async (share, record) => verifyShareAuthenticationRecord({ ...record, share }, byIndex.get(record.index), authenticationKeyHex)
}

function normalizeMnemonic(mnemonic) {
  if (typeof mnemonic !== 'string') throw new Error('A BIP-39 recovery phrase must be a string')
  const normalized = mnemonic.trim().normalize('NFKD').replace(/\s+/g, ' ')
  if (!validateMnemonic(normalized)) throw new Error('A valid BIP-39 recovery phrase is required')
  return normalized
}

function assertEncryptionPassphrase(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length < 16) {
    throw new Error('A strong recovery encryption passphrase of at least 16 characters is required')
  }
}

function createShareSetId() {
  const crypto = globalThis.crypto
  if (!crypto?.getRandomValues) throw new Error('Secure random generation is unavailable')
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function splitMnemonicToShamirShares(mnemonic, { threshold = 3, shares = 5 } = {}) {
  const normalized = normalizeMnemonic(mnemonic)
  if (!Number.isInteger(threshold) || !Number.isInteger(shares) || threshold < 2 || shares < threshold || shares > 255) {
    throw new Error('Invalid Shamir threshold or share count')
  }
  const shareSetId = createShareSetId()
  const values = await splitMnemonic(normalized, { threshold, shares })
  if (!Array.isArray(values) || values.length !== shares || values.some(value => typeof value !== 'string' || !/^[0-9a-f]+$/i.test(value))) {
    throw new Error('WDK Shamir share generation validation failed')
  }
  return values.map((share, index) => Object.freeze({
    scheme: SCHEME,
    version: VERSION,
    shareSetId,
    index: index + 1,
    threshold,
    totalShares: shares,
    share
  }))
}

export function validateShamirMnemonicShare(share) {
  const value = typeof share === 'string' ? share : share?.share
  return typeof value === 'string' && value.length > 0 && value.length % 2 === 0 && /^[0-9a-f]+$/i.test(value) && !value.toLowerCase().endsWith('00')
}

/**
 * Encrypt each share separately using Tether's current WDK Utils AES-256-GCM /
 * scrypt helper. The passphrase must be supplied by the platform secure store
 * (e.g. iOS Keychain / Android Keystore-backed storage), never stored here.
 * Keep each encrypted share in a different recovery location.
 */
export function encryptShamirShareRecord(record, encryptionPassphrase) {
  assertEncryptionPassphrase(encryptionPassphrase)
  if (!record || record.scheme !== SCHEME || record.version !== VERSION || !record.shareSetId ||
      !Number.isInteger(record.index) || !Number.isInteger(record.threshold) ||
      !Number.isInteger(record.totalShares) || !validateShamirMnemonicShare(record.share)) {
    throw new Error('Invalid WDK Shamir share record')
  }
  const encryptedShare = wdkEncrypt(record.share, encryptionPassphrase)
  return Object.freeze({
    scheme: record.scheme,
    version: record.version,
    shareSetId: record.shareSetId,
    index: record.index,
    threshold: record.threshold,
    totalShares: record.totalShares,
    encryptedShare
  })
}

export function decryptShamirShareRecord(record, encryptionPassphrase) {
  assertEncryptionPassphrase(encryptionPassphrase)
  if (!record || record.scheme !== SCHEME || record.version !== VERSION || !record.shareSetId ||
      !Number.isInteger(record.index) || !Number.isInteger(record.threshold) ||
      !Number.isInteger(record.totalShares) || !record.encryptedShare) {
    throw new Error('Invalid encrypted WDK Shamir share record')
  }
  const share = wdkDecrypt(record.encryptedShare, encryptionPassphrase)
  if (!validateShamirMnemonicShare(share)) throw new Error('Decrypted WDK Shamir share is invalid')
  return Object.freeze({
    scheme: record.scheme,
    version: record.version,
    shareSetId: record.shareSetId,
    index: record.index,
    threshold: record.threshold,
    totalShares: record.totalShares,
    share
  })
}

export async function combineShamirMnemonicShares(shares, { verifyShare } = {}) {
  if (!Array.isArray(shares) || shares.length < 2 || shares.some(item => !item || typeof item !== 'object')) {
    throw new Error('At least two authenticated WDK Shamir share records are required')
  }
  const records = shares
  if (records.some(item => !validateShamirMnemonicShare(item))) throw new Error('Invalid WDK Shamir share encoding')
  const first = records[0]
  if (first.scheme !== SCHEME || first.version !== VERSION || !first.shareSetId ||
      records.some(item => item.scheme !== SCHEME || item.version !== VERSION || item.shareSetId !== first.shareSetId ||
        item.threshold !== first.threshold || item.totalShares !== first.totalShares)) {
    throw new Error('Shares do not belong to the same NovaX recovery set')
  }
  if (records.length < first.threshold) throw new Error('Not enough shares to meet the recovery threshold')
  if (records.some(item => !Number.isInteger(item.index) || item.index < 1 || item.index > first.totalShares) ||
      new Set(records.map(item => item.index)).size !== records.length) {
    throw new Error('Invalid or duplicate share indexes')
  }
  if (typeof verifyShare !== 'function') throw new Error('An authenticated share verifier is required')
  const authenticated = await Promise.all(records.map(item => verifyShare(item.share, item)))
  if (!authenticated.every(result => result === true)) throw new Error('Recovery share authentication failed')
  const phrase = await combineMnemonic(records.map(item => item.share))
  return normalizeMnemonic(phrase)
}

export function validateRecoveredBip39Phrase(mnemonic) {
  return typeof mnemonic === 'string' && validateMnemonic(mnemonic.trim().normalize('NFKD'))
}


/**
 * Generate native NXMS-1 shares using WDK Shamir without changing its
 * underlying split algorithm. The encoded phrase is a reversible transport
 * representation of the complete opaque WDK share bytes.
 */
export async function splitMnemonicToNxmsShamirShares(mnemonic, { threshold = 3, shares = 5 } = {}) {
  if (!((threshold === 2 && shares === 3) || (threshold === 3 && shares === 5))) {
    throw new Error('NXMS-1 supports only the 2-of-3 and 3-of-5 recovery profiles')
  }
  const rawRecords = await splitMnemonicToShamirShares(mnemonic, { threshold, shares })
  return rawRecords.map((record) => {
    const encoded = encodeWdkShareToNxms(record.share)
    return Object.freeze({
      scheme: NXMS_SCHEME,
      version: NXMS_VERSION,
      shareSetId: record.shareSetId,
      index: record.index,
      threshold: record.threshold,
      totalShares: record.totalShares,
      share: encoded.phrase,
      shareMetadata: Object.freeze({
        scheme: NXMS_SCHEME,
        version: NXMS_VERSION,
        byteLength: encoded.byteLength,
        wordCount: encoded.wordCount,
        wordlistId: NXMS_1_WORDLIST_ID
      })
    })
  })
}

function canonicalNxmsShareRecord(record) {
  return JSON.stringify([
    record.scheme, record.version, record.shareSetId, record.index,
    record.threshold, record.totalShares, record.share, record.shareMetadata
  ])
}

/** HMAC authenticates both the complete phrase and its decoding metadata. */
export function createNxmsShareAuthenticationRecord(record, authenticationKeyHex) {
  if (!record || record.scheme !== NXMS_SCHEME || record.version !== NXMS_VERSION ||
      typeof record.shareSetId !== 'string' || !record.shareSetId ||
      !Number.isInteger(record.index) || !Number.isInteger(record.threshold) ||
      !Number.isInteger(record.totalShares) || record.index < 1 ||
      record.threshold < 2 || record.totalShares < record.threshold ||
      record.index > record.totalShares || typeof record.share !== 'string' ||
      !record.shareMetadata || record.shareMetadata.scheme !== NXMS_SCHEME ||
      record.shareMetadata.version !== NXMS_VERSION ||
      record.shareMetadata.wordlistId !== NXMS_1_WORDLIST_ID) {
    throw new Error('Invalid NXMS-1 share record for authentication')
  }
  // Decode before authenticating to reject malformed vocabulary, checksum,
  // word count, and payload metadata at the record boundary.
  decodeNxmsToWdkShare(record.share, record.shareMetadata)
  const key = parseAuthenticationKey(authenticationKeyHex)
  try {
    const tag = hmac(sha256, key, new TextEncoder().encode(canonicalNxmsShareRecord(record)))
    return Object.freeze({
      scheme: NXMS_SCHEME, version: NXMS_VERSION,
      shareSetId: record.shareSetId, index: record.index, tag: bytesToHex(tag)
    })
  } finally { key.fill(0) }
}

export function verifyNxmsShareAuthenticationRecord(record, authenticationRecord, authenticationKeyHex) {
  if (!authenticationRecord || authenticationRecord.scheme !== NXMS_SCHEME ||
      authenticationRecord.version !== NXMS_VERSION ||
      authenticationRecord.shareSetId !== record?.shareSetId ||
      authenticationRecord.index !== record?.index ||
      typeof authenticationRecord.tag !== 'string' ||
      !/^[0-9a-f]{64}$/i.test(authenticationRecord.tag)) return false
  try {
    const expected = createNxmsShareAuthenticationRecord(record, authenticationKeyHex)
    return equalHexConstantTime(expected.tag, authenticationRecord.tag)
  } catch { return false }
}

const NXMS_IDENTITY_CHAINS = Object.freeze(['bitcoin', 'ethereum', 'bnb', 'tron', 'solana'])

function canonicalNxmsVaultIdentity(record) {
  return JSON.stringify([
    'NOVAX-NXMS-1-IDENTITY', 1, record.shareSetId, record.threshold,
    record.totalShares,
    NXMS_IDENTITY_CHAINS.map(chain => [chain, record.expectedAddresses[chain]])
  ])
}

export function createNxmsVaultIdentityAuthenticationRecord(record, authenticationKeyHex) {
  if (!record || typeof record.shareSetId !== 'string' || !record.shareSetId ||
      !((record.threshold === 2 && record.totalShares === 3) ||
        (record.threshold === 3 && record.totalShares === 5)) ||
      !record.expectedAddresses ||
      NXMS_IDENTITY_CHAINS.some(chain => typeof record.expectedAddresses[chain] !== 'string' ||
        !record.expectedAddresses[chain].trim())) {
    throw new Error('A complete five-chain NXMS-1 identity manifest is required')
  }
  const key = parseAuthenticationKey(authenticationKeyHex)
  try {
    const tag = hmac(sha256, key, new TextEncoder().encode(canonicalNxmsVaultIdentity(record)))
    return Object.freeze({
      scheme: 'NOVAX-NXMS-1-IDENTITY',
      version: 1,
      shareSetId: record.shareSetId,
      tag: bytesToHex(tag)
    })
  } finally { key.fill(0) }
}

export function verifyNxmsVaultIdentityAuthenticationRecord(record, authenticationRecord, authenticationKeyHex) {
  if (!authenticationRecord || authenticationRecord.scheme !== 'NOVAX-NXMS-1-IDENTITY' ||
      authenticationRecord.version !== 1 || authenticationRecord.shareSetId !== record?.shareSetId ||
      typeof authenticationRecord.tag !== 'string' || !/^[0-9a-f]{64}$/i.test(authenticationRecord.tag)) return false
  try {
    const expected = createNxmsVaultIdentityAuthenticationRecord(record, authenticationKeyHex)
    return equalHexConstantTime(expected.tag, authenticationRecord.tag)
  } catch { return false }
}

/**
 * Verify each share's separate HMAC, decode NXMS-1, then pass the exact
 * original WDK payloads to WDK combineMnemonic. No alternate Shamir math.
 */
export async function combineNxmsShamirMnemonicShares(shares, { verifyShare } = {}) {
  if (!Array.isArray(shares) || shares.length < 2 ||
      shares.some((item) => !item || typeof item !== 'object')) {
    throw new Error('At least two authenticated NXMS-1 shares are required')
  }
  const first = shares[0]
  if (first.scheme !== NXMS_SCHEME || first.version !== NXMS_VERSION ||
      !first.shareSetId || shares.some((item) =>
        item.scheme !== NXMS_SCHEME || item.version !== NXMS_VERSION ||
        item.shareSetId !== first.shareSetId || item.threshold !== first.threshold ||
        item.totalShares !== first.totalShares)) {
    throw new Error('NXMS-1 shares do not belong to the same recovery set')
  }
  if (!Number.isInteger(first.threshold) || !Number.isInteger(first.totalShares) ||
      !((first.threshold === 2 && first.totalShares === 3) || (first.threshold === 3 && first.totalShares === 5)) ||
      shares.length < first.threshold || shares.length > first.totalShares) {
    throw new Error('Not enough shares to meet the recovery threshold')
  }
  if (shares.some((item) => !Number.isInteger(item.index) ||
      item.index < 1 || item.index > first.totalShares) ||
      new Set(shares.map((item) => item.index)).size !== shares.length) {
    throw new Error('Invalid or duplicate NXMS-1 share indexes')
  }
  if (typeof verifyShare !== 'function') {
    throw new Error('An authenticated NXMS-1 share verifier is required')
  }
  const authenticated = await Promise.all(shares.map((item) => verifyShare(item.share, item)))
  if (!authenticated.every((result) => result === true)) {
    throw new Error('NXMS-1 share authentication failed')
  }
  const rawShares = shares.map((item) => decodeNxmsToWdkShare(item.share, item.shareMetadata))
  const phrase = await combineMnemonic(rawShares)
  return normalizeMnemonic(phrase)
}
