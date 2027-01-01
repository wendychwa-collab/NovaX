/**
 * JavaScript must never receive a Vault root or construct a signer.
 * All root handling, derivation and signing are native-only. This compatibility
 * boundary deliberately fails closed until the Rust engine is linked and
 * independently accepted on Android and iOS.
 */
export const NOVAX_VAULT_SIGNING_RELEASE_ENABLED = false
export const NOVAX_VAULT_CHAINS = Object.freeze(['ethereum', 'bnb', 'tron', 'bitcoin', 'solana'])

export function assertVaultSigningBoundaryInput() {
  throw new Error('Vault roots and signer adapters are native-only; JavaScript signing is prohibited')
}

export async function createVaultSigningRuntime() {
  throw new Error('NovaX Vault signing is release-disabled pending the reviewed native Rust engine')
}

export function assertBip39WalletCannotOpenVault() {
  throw new Error('Ordinary BIP-39 wallet runtime cannot create, unlock, attach, or sign for a NovaX Vault')
}
