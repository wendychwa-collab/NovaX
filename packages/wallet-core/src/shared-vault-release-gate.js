/**
 * Shared Vault cryptographic release gate.
 *
 * The current entropy-based SLIP-0039 bridge is experimental and is NOT a
 * compliant backup of a BIP-32 master seed. No production implementation has
 * yet passed the NovaX review and recovery-vector requirements, so this gate
 * intentionally fails closed. Policy/quorum code may be used independently.
 */
export const SHARED_VAULT_CRYPTO_STATUS = Object.freeze({
  enabled: false,
  status: 'not-approved',
  requiredSecret: 'bip32-master-seed',
  reason: 'No audited, React-Native-compatible BIP-32 master-seed share implementation is approved.'
})

const APPROVED_IMPLEMENTATIONS = new Set()

export function getSharedVaultCryptoStatus() {
  return Object.freeze({
    ...SHARED_VAULT_CRYPTO_STATUS,
    approvedImplementations: Object.freeze([...APPROVED_IMPLEMENTATIONS])
  })
}

/**
 * Must be called before any key-share backup or restore is offered to a user.
 * There is deliberately no configuration override: an implementation must be
 * reviewed and added to the source-controlled allowlist before this can pass.
 */
export function assertSharedVaultCryptoReady({ implementationId, secretType } = {}) {
  if (
    SHARED_VAULT_CRYPTO_STATUS.enabled !== true ||
    secretType !== SHARED_VAULT_CRYPTO_STATUS.requiredSecret ||
    typeof implementationId !== 'string' ||
    !APPROVED_IMPLEMENTATIONS.has(implementationId)
  ) {
    throw new Error('Shared Vault key-share backup and restore are disabled pending audited BIP-32 master-seed support')
  }
  return true
}
