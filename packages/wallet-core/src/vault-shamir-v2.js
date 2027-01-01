import { split, combine } from 'shamir-secret-sharing'
import { bytesToHex } from '@noble/hashes/utils.js'
import { createVaultRootCommitmentV2, generateVaultRootV2, clearVaultRootV2, verifyVaultRootCommitmentV2 } from './vault-root-v2.js'
import { assertVaultThreshold, assertVaultRestoreShares } from './vault-universal-policy.js'
import { encodeVaultShareV2, decodeVaultShareV2, NXMS_2_SCHEME, NXMS_2_VERSION, NXMS_2_WORDLIST_ID } from './nxms-2.js'

function randomHex(bytes) {
  const value = new Uint8Array(bytes)
  if (!globalThis.crypto || typeof globalThis.crypto.getRandomValues !== 'function') throw new Error('Secure random source unavailable')
  try { globalThis.crypto.getRandomValues(value); return bytesToHex(value) }
  finally { value.fill(0) }
}
function validateDescriptor(d) {
  if (!d || d.scheme !== NXMS_2_SCHEME || d.version !== NXMS_2_VERSION ||
      d.wordlistId !== NXMS_2_WORDLIST_ID || !/^[a-f0-9]{32}$/.test(d.shareSetId) ||
      !/^[a-f0-9]{64}$/.test(d.rootCommitment) ||
      !Number.isInteger(d.threshold) || !Number.isInteger(d.totalShares) ||
      !Number.isInteger(d.shareIndex) || !Number.isInteger(d.byteLength) ||
      !Number.isInteger(d.wordCount)) throw new Error('Invalid public Vault share descriptor')
  assertVaultThreshold(d.threshold, d.totalShares)
  if (d.shareIndex < 1 || d.shareIndex > d.totalShares || d.byteLength !== 33 ||
      d.wordCount < 8 || d.wordCount > 30) {
    throw new Error('Vault share descriptor index, length or word count is invalid')
  }
}

/** Create a V2 Vault from an independent 256-bit CSPRNG root. */
export async function createVaultShamirV2({ threshold, totalShares }) {
  assertVaultThreshold(threshold, totalShares)
  const root = generateVaultRootV2()
  let rawShares = []
  try {
    const rootCommitment = createVaultRootCommitmentV2(root)
    rawShares = await split(root, totalShares, threshold)
    if (!Array.isArray(rawShares) || rawShares.length !== totalShares) throw new Error('Shamir implementation returned an unexpected share count')
    const shareIndexes = new Set()
    for (const raw of rawShares) {
      if (!(raw instanceof Uint8Array) || raw.length !== 33) throw new Error('Shamir implementation returned an invalid share encoding')
      const x = raw[32]
      if (!Number.isInteger(x) || x < 1 || x > totalShares || shareIndexes.has(x)) {
        throw new Error('Shamir implementation returned a zero, out-of-range or duplicate share coordinate')
      }
      shareIndexes.add(x)
    }
    if (shareIndexes.size !== totalShares) throw new Error('Shamir implementation returned an incomplete share coordinate set')
    const shareSetId = randomHex(16)
    return Object.freeze(rawShares.map(raw => {
      const encoded = encodeVaultShareV2(raw)
      const descriptor = Object.freeze({
        scheme: NXMS_2_SCHEME, version: NXMS_2_VERSION, wordlistId: NXMS_2_WORDLIST_ID,
        shareSetId, threshold, totalShares, shareIndex: raw[raw.length - 1],
        byteLength: raw.length, wordCount: encoded.wordCount, rootCommitment
      })
      validateDescriptor(descriptor)
      return Object.freeze({ descriptor, phrase: encoded.phrase })
    }))
  } finally {
    clearVaultRootV2(root)
    for (const share of rawShares) share.fill(0)
  }
}

/** Restore only from original NXMS-2 phrases belonging to one original share-set. */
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
  assertVaultRestoreShares(descriptors.map(d => ({
    shareSetId:d.shareSetId, threshold:d.threshold, totalShares:d.totalShares,
    shareIndex:d.shareIndex, scheme:d.scheme, version:d.version
  })))
  const rawShares = []
  let root
  try {
    for (let i=0;i<items.length;i++) {
      const raw=decodeVaultShareV2(items[i].phrase,descriptors[i])
      if (!(raw instanceof Uint8Array) || raw.length !== 33) {
        if (raw instanceof Uint8Array) raw.fill(0)
        throw new Error('Decoded Shamir share has an invalid encoding')
      }
      const x = raw[32]
      if (!Number.isInteger(x) || x < 1 || x > first.totalShares || x !== descriptors[i].shareIndex) {
        raw.fill(0)
        throw new Error('Shamir share coordinate is zero, out of range, or does not match its public descriptor')
      }
      if (rawShares.some(existing => existing[32] === x)) {
        raw.fill(0)
        throw new Error('Duplicate Shamir share coordinate is forbidden')
      }
      rawShares.push(raw)
    }
    if (rawShares.length < first.threshold) throw new Error('Insufficient original Shamir shares')
    root=await combine(rawShares)
    if(!(root instanceof Uint8Array)||root.byteLength!==32||!verifyVaultRootCommitmentV2(root,first.rootCommitment)){
      throw new Error('Vault root integrity check failed; shares may be corrupted or mismatched')
    }
    return root
  } catch(error) {
    if(root instanceof Uint8Array)root.fill(0)
    throw error
  } finally {
    for(const share of rawShares)share.fill(0)
  }
}
export function getVaultShareSetPublicMetadata(share) {
  validateDescriptor(share?.descriptor)
  return Object.freeze({ ...share.descriptor })
}
