import { split, combine } from 'shamir-secret-sharing'
import { bytesToHex } from '@noble/hashes/utils.js'
import { createVaultRootCommitmentV2, generateVaultRootV2, clearVaultRootV2, verifyVaultRootCommitmentV2 } from './vault-root-v2.js'
import { assertVaultThreshold, assertVaultRestoreShares } from './vault-universal-policy.js'
import { encodeVaultShareV2, decodeVaultShareV2, NXMS_2_SCHEME, NXMS_2_VERSION, NXMS_2_WORDLIST_ID } from './nxms-2.js'

function randomHex(bytes, source = globalThis.crypto) {
  const value = new Uint8Array(bytes)
  if (!source || typeof source.getRandomValues !== 'function') throw new Error('Secure random source unavailable')
  source.getRandomValues(value)
  return bytesToHex(value)
}

function validateDescriptor(d) {
  if (!d || d.scheme !== NXMS_2_SCHEME || d.version !== NXMS_2_VERSION ||
      d.wordlistId !== NXMS_2_WORDLIST_ID || !/^[a-f0-9]{32}$/.test(d.shareSetId) ||
      !/^[a-f0-9]{64}$/.test(d.rootCommitment) ||
      !Number.isInteger(d.threshold) || !Number.isInteger(d.totalShares) ||
      !Number.isInteger(d.shareIndex) || !Number.isInteger(d.shareCoordinate) || !Number.isInteger(d.byteLength) ||
      !Number.isInteger(d.wordCount)) throw new Error('Invalid public Vault share descriptor')
  assertVaultThreshold(d.threshold, d.totalShares)
  if (d.shareIndex < 1 || d.shareIndex > d.totalShares || d.shareCoordinate < 1 || d.shareCoordinate > 255 || d.byteLength !== 33) {
    throw new Error('Vault share descriptor index or length is invalid')
  }
}

/**
 * Create a V2 Vault from an independent 256-bit CSPRNG root.
 * Returned descriptors are public metadata; each phrase is a secret.
 * Caller must keep phrases local and clear them from UI state after confirmation.
 */
export async function createVaultShamirV2({ threshold, totalShares, randomSource = globalThis.crypto }) {
  assertVaultThreshold(threshold, totalShares)
  const root = generateVaultRootV2(randomSource)
  let rawShares = []
  try {
    const rootCommitment = createVaultRootCommitmentV2(root)
    rawShares = await split(root, totalShares, threshold)
    const shareSetId = randomHex(16, randomSource)
    return Object.freeze(rawShares.map((raw, index) => {
      const encoded = encodeVaultShareV2(raw)
      const descriptor = Object.freeze({
        scheme: NXMS_2_SCHEME,
        version: NXMS_2_VERSION,
        wordlistId: NXMS_2_WORDLIST_ID,
        shareSetId,
        threshold,
        totalShares,
        shareIndex: index + 1,
        shareCoordinate: raw[raw.length - 1],
        byteLength: raw.length,
        wordCount: encoded.wordCount,
        rootCommitment
      })
      validateDescriptor(descriptor)
      return Object.freeze({ descriptor, phrase: encoded.phrase })
    }))
  } finally {
    clearVaultRootV2(root)
    for (const share of rawShares) share.fill(0)
  }
}

/**
 * Restore only from original NXMS-2 phrases belonging to one original share-set.
 * The public descriptors cannot reconstruct the root and are not credentials.
 */
export async function restoreVaultShamirV2(items) {
  if (!Array.isArray(items) || items.length < 2) throw new Error('At least the original Vault threshold shares are required')
  const descriptors = items.map(item => item?.descriptor)
  descriptors.forEach(validateDescriptor)
  const first = descriptors[0]
  for (const d of descriptors) {
    if (d.shareSetId !== first.shareSetId || d.threshold !== first.threshold ||
        d.totalShares !== first.totalShares || d.rootCommitment !== first.rootCommitment ||
        d.scheme !== first.scheme || d.version !== first.version || d.wordlistId !== first.wordlistId) {
      throw new Error('Mixed Vault share-set or altered original threshold is forbidden')
    }
  }
  const policyShares = descriptors.map(d => ({
    shareSetId: d.shareSetId, threshold: d.threshold, totalShares: d.totalShares,
    shareIndex: d.shareIndex, scheme: d.scheme, version: d.version
  }))
  assertVaultRestoreShares(policyShares)
  const indices = new Set(descriptors.map(d => d.shareIndex))
  if (indices.size !== descriptors.length) throw new Error('Duplicate Vault share index')
  const rawShares = []
  let root
  try {
    for (let i = 0; i < items.length; i++) {
      const raw = decodeVaultShareV2(items[i].phrase, descriptors[i])
      if (raw[raw.length - 1] !== descriptors[i].shareCoordinate) {
        raw.fill(0)
        throw new Error('Phrase share index does not match its public descriptor')
      }
      rawShares.push(raw)
    }
    root = await combine(rawShares)
    if (!verifyVaultRootCommitmentV2(root, first.rootCommitment)) {
      throw new Error('Vault root integrity check failed; shares may be corrupted or mismatched')
    }
    return root
  } catch (error) {
    if (root) root.fill(0)
    throw error
  } finally {
    for (const share of rawShares) share.fill(0)
  }
}

/** Public-only metadata helper; never returns root bytes or share material. */
export function getVaultShareSetPublicMetadata(share) {
  validateDescriptor(share?.descriptor)
  return Object.freeze({ ...share.descriptor })
}
