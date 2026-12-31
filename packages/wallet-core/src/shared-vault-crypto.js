/**
 * Legacy Shared Vault crypto compatibility boundary.
 *
 * The former implementation split ordinary BIP-39 phrases with WDK Shamir,
 * encrypted shares with passwords, and used HMAC authentication capsules.
 * All of those paths are prohibited for every NovaX Vault and are removed.
 * V2 creation/restoration lives only in vault-shamir-v2.js.
 */
function forbidden(operation) {
  throw new Error(`Forbidden legacy Vault operation: ${operation}. Only original NXMS V2 Vault k-of-n share mnemonics may restore an isolated Vault root.`)
}

export function createNxmsAuthenticationKeyCapsule() { return forbidden('HMAC authentication-key capsule creation') }
export function restoreNxmsAuthenticationKeyFromCapsule() { return forbidden('HMAC authentication-key capsule restore') }
export function generateShareAuthenticationKey() { return forbidden('alternate share authentication key generation') }
export function createShareAuthenticationRecord() { return forbidden('legacy HMAC share authentication') }
export function verifyShareAuthenticationRecord() { return forbidden('legacy HMAC share verification') }
export function createShareAuthenticator() { return forbidden('legacy share authenticator') }
export function splitMnemonicToShamirShares() { return forbidden('ordinary BIP-39 Shamir splitting') }
export function validateShamirMnemonicShare() { return false }
export function encryptShamirShareRecord() { return forbidden('password-encrypted legacy Shamir share') }
export function decryptShamirShareRecord() { return forbidden('password-decrypted legacy Shamir share') }
export function combineShamirMnemonicShares() { return forbidden('ordinary BIP-39 Shamir reconstruction') }
export function validateRecoveredBip39Phrase() { return forbidden('BIP-39 Vault recovery validation') }
export function splitMnemonicToNxmsShamirShares() { return forbidden('NXMS-1 BIP-39-backed Vault splitting') }
export function createNxmsShareAuthenticationRecord() { return forbidden('NXMS-1 HMAC share authentication') }
export function verifyNxmsShareAuthenticationRecord() { return forbidden('NXMS-1 HMAC share verification') }
export function createNxmsVaultIdentityAuthenticationRecord() { return forbidden('HMAC identity-manifest recovery credential') }
export function verifyNxmsVaultIdentityAuthenticationRecord() { return forbidden('HMAC identity-manifest verification') }
export function combineNxmsShamirMnemonicShares() { return forbidden('NXMS-1 BIP-39-backed Vault reconstruction') }
