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
  status: 'wdk-bip39-shamir-encrypted-share-and-five-chain-validation-pending',
  requiredSecret: 'bip39-mnemonic',
  reason: 'WDK Shamir and WDK Utils AES-256-GCM/scrypt share encryption are integrated; platform-backed share authentication and five-network restore identity checks remain pending.'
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
    throw new Error('Shared Vault backup and restore remain disabled pending authenticated encrypted WDK BIP-39 recovery and five-chain identity validation')
  }
  return true
}
