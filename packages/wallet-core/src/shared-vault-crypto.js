import { splitMnemonic, combineMnemonic, encrypt as wdkEncrypt, decrypt as wdkDecrypt } from '@tetherto/wdk-utils'
import { validateMnemonic } from 'bip39'

const SCHEME = 'WDK-SHAMIR-BIP39'
const VERSION = 1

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
