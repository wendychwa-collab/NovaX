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
  status: 'nxms-authenticated-cross-device-and-five-chain-device-qa-pending',
  requiredSecret: 'bip39-mnemonic',
  reason: 'NXMS-1 authenticated shares, device-local SecureStore custody, a separately encrypted portable authentication-key capsule and signed five-chain address verification are implemented in development flows; physical-device Keychain/Keystore tests, cross-device drills and external security review remain mandatory.'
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
