/**
 * Isolated NovaX Vault signing boundary.
 *
 * This module intentionally does not import BIP-39, the ordinary WDK runtime,
 * wallet seed helpers, or cloud persistence. Vault remains release-disabled
 * until each chain's root-to-signer derivation is implemented with reviewed
 * primitives and passes independent security review.
 */
export const NOVAX_VAULT_SIGNING_RELEASE_ENABLED = false
export const NOVAX_VAULT_CHAINS = Object.freeze([
  'ethereum', 'bnb', 'tron', 'bitcoin', 'solana'
])

const REQUIRED_SIGNER_METHODS = Object.freeze({
  ethereum: ['getAddress', 'signTransaction', 'dispose'],
  bnb: ['getAddress', 'signTransaction', 'dispose'],
  tron: ['getAddress', 'signTransaction', 'dispose'],
  bitcoin: ['getAddress', 'signPsbt', 'dispose'],
  solana: ['getAddress', 'signTransaction', 'dispose']
})

const FORBIDDEN_SIGNER_EXPORTS = Object.freeze([
  'keyPair', 'privateKey', 'secretKey', 'mnemonic', 'seed',
  'exportPrivateKey', 'exportSeed', 'getPrivateKey'
])

/**
 * Validate the isolated Vault boundary without deriving or exposing a key.
 * A 32-byte root is only accepted as an in-memory byte buffer; mnemonic
 * strings, ordinary wallet runtimes and WDK seed constructors are forbidden.
 */
export function assertVaultSigningBoundaryInput({ root, signerAdapters } = {}) {
  if (typeof root === 'string') {
    throw new Error('Vault boundary rejects mnemonic strings and BIP-39 recovery input')
  }
  if (!(root instanceof Uint8Array) || root.byteLength !== 32) {
    throw new Error('Vault boundary requires an independent 32-byte in-memory root')
  }
  if (!signerAdapters || typeof signerAdapters !== 'object') {
    throw new Error('Dedicated local Vault signer adapters are required')
  }
  for (const chain of NOVAX_VAULT_CHAINS) {
    const adapter = signerAdapters[chain]
    if (!adapter || REQUIRED_SIGNER_METHODS[chain].some(method => typeof adapter[method] !== 'function')) {
      throw new Error(`Missing dedicated Vault signer adapter or disposal method for ${chain}`)
    }
    if (FORBIDDEN_SIGNER_EXPORTS.some(property => property in adapter)) {
      throw new Error(`Vault signer adapter for ${chain} exposes forbidden key material`)
    }
  }
  return true
}

/**
 * Fail closed until audited native/local derivation and five-chain signer
 * adapters are integrated. It must never fall back to createBip39WalletRuntime.
 */
export async function createVaultSigningRuntime(input) {
  assertVaultSigningBoundaryInput(input)
  throw new Error(
    'NovaX Vault signing is release-disabled: audited isolated five-chain derivation and signer adapters are not yet approved'
  )
}

/** Explicit guard for any attempted cross-over from the ordinary wallet path. */
export function assertBip39WalletCannotOpenVault() {
  throw new Error('Ordinary BIP-39 wallet runtime cannot create, unlock, attach, or sign for a NovaX Vault')
}
