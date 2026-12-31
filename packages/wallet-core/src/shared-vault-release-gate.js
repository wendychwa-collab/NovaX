/**
 * Shared Vault cryptographic release gate.
 *
 * The experimental third-party SLIP-0039 entropy bridge is retired. NovaX now
 * uses Tether WDK Utils' native BIP-39 Shamir implementation, but backup and
 * restore remain disabled until authenticated share records and full
 * five-network wallet-identity recovery checks are integrated and validated.
 */
export const SHARED_VAULT_CRYPTO_STATUS = Object.freeze({
  enabled: false,
  status: 'universal-vault-root-isolation-and-k-of-n-qa-pending',
  requiredSecret: 'vault-root-secret',
  reason: 'Vault recovery must use an isolated Vault root secret reconstructed only from original k-of-n NXMS share mnemonics. The current BIP-39-backed prototype is not compliant; ordinary BIP-39 import, HMAC-key capsules, alternate recovery credentials and post-backup secret export are prohibited. Physical-device QA and independent security review remain mandatory.'
})

const APPROVED_IMPLEMENTATIONS = new Set()

export function getSharedVaultCryptoStatus() {
  return Object.freeze({
    ...SHARED_VAULT_CRYPTO_STATUS,
    approvedImplementations: Object.freeze([...APPROVED_IMPLEMENTATIONS])
  })
}

export function assertSharedVaultCryptoReady({ implementationId, secretType } = {}) {
  if (
    SHARED_VAULT_CRYPTO_STATUS.enabled !== true ||
    secretType !== SHARED_VAULT_CRYPTO_STATUS.requiredSecret ||
    typeof implementationId !== 'string' ||
    !APPROVED_IMPLEMENTATIONS.has(implementationId)
  ) {
    throw new Error('Shared Vault remains disabled pending isolated Vault-root recovery, universal k-of-n enforcement, BIP-39 isolation, and secret-export lock validation')
  }
  return true
}
