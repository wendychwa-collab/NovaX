import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

export const NOVAX_VAULT_ROOT_VERSION = 2
export const NOVAX_VAULT_ROOT_BYTES = 32
const COMMITMENT_DOMAIN = new TextEncoder().encode('NovaX/VaultRoot/V2/commitment\0')

function secureRandomSource() {
  const source = globalThis.crypto
  if (!source || typeof source.getRandomValues !== 'function') {
    throw new Error('A cryptographically secure local random-number generator is required')
  }
  return source
}

/**
 * Generate an independent 256-bit Vault root in memory.
 * This root is not derived from BIP-39, passwords, wallet seeds, or device IDs.
 * The caller must split it immediately with the V2 Shamir adapter and
 * clear this buffer on every exit path. This function never persists or exports it.
 */
export function generateVaultRootV2() {
  const root = new Uint8Array(NOVAX_VAULT_ROOT_BYTES)
  secureRandomSource().getRandomValues(root)
  return root
}

/** Public integrity commitment; it is not a recovery credential or a root backup. */
export function createVaultRootCommitmentV2(root) {
  if (!(root instanceof Uint8Array) || root.byteLength !== NOVAX_VAULT_ROOT_BYTES) {
    throw new Error('A 32-byte V2 Vault root is required')
  }
  const framed = new Uint8Array(COMMITMENT_DOMAIN.length + root.length)
  let digest
  try {
    framed.set(COMMITMENT_DOMAIN)
    framed.set(root, COMMITMENT_DOMAIN.length)
    digest = sha256(framed)
    return bytesToHex(digest)
  } finally {
    digest?.fill(0)
    framed.fill(0)
  }
}

export function verifyVaultRootCommitmentV2(root, expectedCommitment) {
  if (typeof expectedCommitment !== 'string' || !/^[a-f0-9]{64}$/.test(expectedCommitment)) return false
  const actual = createVaultRootCommitmentV2(root)
  let diff = 0
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expectedCommitment.charCodeAt(i)
  return diff === 0
}

/** Best-effort clearing of the caller-owned mutable root buffer. */
export function clearVaultRootV2(root) {
  if (!(root instanceof Uint8Array)) throw new Error('Vault root buffer must be a Uint8Array')
  root.fill(0)
}

/** Root export is forbidden in every Vault configuration. */
export function exportVaultRootV2() {
  throw new Error('Vault root export is prohibited; recovery requires the original Vault k-of-n share mnemonics')
}
