import { splitMnemonic, combineMnemonic } from '@tetherto/wdk-utils'
import { validateMnemonic } from 'bip39'

const SCHEME = 'WDK-SHAMIR-BIP39'
const VERSION = 1

function normalizeMnemonic(mnemonic) {
  const normalized = String(mnemonic ?? '').trim().normalize('NFKD').replace(/\s+/g, ' ')
  if (!validateMnemonic(normalized)) throw new Error('A valid BIP-39 recovery phrase is required')
  return normalized
}

function createShareSetId() {
  const crypto = globalThis.crypto
  if (!crypto?.getRandomValues) throw new Error('Secure random generation is unavailable')
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Uses Tether WDK Utils' native BIP-39 Shamir implementation.
 * Shares are hex strings, not SLIP-0039 word mnemonics. The share-set metadata
 * prevents accidental mixing of separately generated sets in this wrapper;
 * it is not an authenticity mechanism. Authenticate each exact share against
 * a separately protected digest/signature before recovery.
 */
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

export async function combineShamirMnemonicShares(shares, { verifyShare } = {}) {
  if (!Array.isArray(shares) || shares.length < 2) throw new Error('At least two WDK Shamir shares are required')
  const records = shares.map(item => typeof item === 'string' ? { share: item } : item)
  if (records.some(item => !validateShamirMnemonicShare(item))) throw new Error('Invalid WDK Shamir share encoding')
  const metadata = records.filter(item => typeof item === 'object')
  if (metadata.length && metadata.length !== records.length) throw new Error('Do not mix raw shares and share records')
  if (metadata.length) {
    const first = metadata[0]
    if (first.scheme !== SCHEME || first.version !== VERSION || !first.shareSetId ||
        metadata.some(item => item.scheme !== SCHEME || item.version !== VERSION || item.shareSetId !== first.shareSetId ||
          item.threshold !== first.threshold || item.totalShares !== first.totalShares)) {
      throw new Error('Shares do not belong to the same NovaX recovery set')
    }
    if (metadata.length < first.threshold) throw new Error('Not enough shares to meet the recovery threshold')
    if (new Set(metadata.map(item => item.index)).size !== metadata.length) throw new Error('Duplicate share indexes are not allowed')
  }
  if (typeof verifyShare !== 'function') throw new Error('An authenticated share verifier is required before recovery')
  const authenticated = await Promise.all(records.map(item => verifyShare(item.share, item)))
  if (!authenticated.every(result => result === true)) throw new Error('Recovery share authentication failed')
  const phrase = await combineMnemonic(records.map(item => item.share))
  return normalizeMnemonic(phrase)
}

export function validateRecoveredBip39Phrase(mnemonic) {
  return typeof mnemonic === 'string' && validateMnemonic(mnemonic.trim().normalize('NFKD'))
}
