/**
 * NovaX Vault cryptographic release gate.
 *
 * The previous BIP-39-backed WDK Shamir prototype is retired and removed
 * from the mobile backup/restore service. V2 is not approved until an
 * independent random Vault root is integrated with a reviewed Shamir engine,
 * original-share-only recovery is complete, and local-custody QA passes.
 */
export const SHARED_VAULT_CRYPTO_STATUS = Object.freeze({
  enabled: false,
  status: 'v2-isolated-root-shamir-and-local-custody-qa-pending',
  requiredSecret: 'vault-root-secret',
  reason: 'Vault recovery must use an isolated Vault root secret reconstructed only from original k-of-n NXMS share mnemonics. The former BIP-39-backed Shamir and HMAC-capsule implementation has been removed. Ordinary BIP-39, passwords, cloud state, device keys, identity manifests and alternate credentials are prohibited as recovery substitutes. Physical Android/iOS cross-device drills, egress/log/backup/memory tests and independent security review remain mandatory.'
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
    throw new Error('Vault remains disabled pending isolated Vault-root recovery, universal k-of-n enforcement, BIP-39 isolation, local-only custody, and secret-export lock validation')
  }
  return true
}
