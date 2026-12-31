/**
 * Unified Vault data-egress classification.
 *
 * This does NOT disable networking. Public metadata and user-authorized
 * transaction artifacts may leave the device; recovery secrets never may.
 */
export const VAULT_DATA_CLASS = Object.freeze({
  ROOT_SECRET: 'vault-root-secret',
  SHARE_MNEMONIC: 'vault-share-mnemonic',
  SHARE_BYTES: 'vault-share-bytes',
  PRIVATE_KEY: 'vault-private-key',
  DERIVATION_MATERIAL: 'vault-derivation-material',
  RECOVERY_INPUT: 'vault-recovery-input',
  PUBLIC_ADDRESS: 'public-address',
  PUBLIC_SHARE_DESCRIPTOR: 'public-share-descriptor',
  TRANSACTION_PAYLOAD: 'transaction-payload',
  TRANSACTION_SIGNATURE: 'transaction-signature'
})

const NEVER_EGRESS = new Set([
  VAULT_DATA_CLASS.ROOT_SECRET,
  VAULT_DATA_CLASS.SHARE_MNEMONIC,
  VAULT_DATA_CLASS.SHARE_BYTES,
  VAULT_DATA_CLASS.PRIVATE_KEY,
  VAULT_DATA_CLASS.DERIVATION_MATERIAL,
  VAULT_DATA_CLASS.RECOVERY_INPUT
])

const NETWORK_EGRESS = new Set([
  VAULT_DATA_CLASS.PUBLIC_ADDRESS,
  VAULT_DATA_CLASS.PUBLIC_SHARE_DESCRIPTOR,
  VAULT_DATA_CLASS.TRANSACTION_PAYLOAD,
  VAULT_DATA_CLASS.TRANSACTION_SIGNATURE
])

/**
 * Call at explicit serialization/export boundaries. This is a policy guard,
 * not a global network interceptor. Transaction artifacts require user intent.
 */
export function assertVaultDataEgressAllowed({ dataClass, destination, userAuthorized = false } = {}) {
  if (destination === 'local') return true
  if (NEVER_EGRESS.has(dataClass)) {
    throw new Error(`Vault secret class is device-local and cannot egress: ${dataClass}`)
  }
  if (destination === 'network' && NETWORK_EGRESS.has(dataClass)) {
    if ((dataClass === VAULT_DATA_CLASS.TRANSACTION_PAYLOAD ||
         dataClass === VAULT_DATA_CLASS.TRANSACTION_SIGNATURE) && userAuthorized !== true) {
      throw new Error('Transaction payloads and signatures require explicit user authorization before broadcast')
    }
    return true
  }
  throw new Error('Unclassified Vault data or destination is denied by default')
}
