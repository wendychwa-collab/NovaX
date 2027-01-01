import { generateMnemonic, validateMnemonic } from 'bip39'

function cryptoApi() {
  const crypto = globalThis.crypto
  if (!crypto?.getRandomValues) throw new Error('Secure Web Crypto is unavailable')
  return crypto
}

/** Ordinary wallet BIP-39 phrase generation only. Never use for any Vault. */
export function generateRecoveryPhrase() {
  cryptoApi()
  return generateMnemonic(128)
}

/** Ordinary wallet BIP-39 validation only. Never use for any Vault. */
export function isValidRecoveryPhrase(mnemonic) {
  return typeof mnemonic === 'string' && validateMnemonic(mnemonic.trim().normalize('NFKD'))
}

/**
 * Legacy BIP-39-backed Vault creation is permanently disabled.
 * Vault V2 must use an independent random root and original NXMS share mnemonics.
 */
export async function createVault() {
  throw new Error('Legacy BIP-39 Vault creation is prohibited. Use the isolated NovaX Vault V2 share engine.')
}

/** Legacy BIP-39-backed Vault restoration is permanently disabled. */
export async function unlockVault() {
  throw new Error('Legacy BIP-39 Vault restoration is prohibited. Only original Vault V2 k-of-n share mnemonics may restore a Vault.')
}
