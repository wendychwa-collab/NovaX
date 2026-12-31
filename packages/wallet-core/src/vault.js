import { generateMnemonic, validateMnemonic } from 'bip39'
import { encrypt as wdkEncrypt, decrypt as wdkDecrypt } from '@tetherto/wdk-utils'

const VAULT_VERSION = 2
const LEGACY_VAULT_VERSION = 1
const PBKDF2_ITERATIONS = 600000
const encoder = new TextEncoder()

function cryptoApi() {
  const crypto = globalThis.crypto
  if (!crypto?.subtle || !crypto?.getRandomValues) throw new Error('Secure Web Crypto is unavailable')
  return crypto
}

function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

function unhex(value) {
  if (typeof value !== 'string' || value.length % 2 || !/^[0-9a-f]+$/i.test(value)) throw new Error('Invalid encrypted vault data')
  return Uint8Array.from(value.match(/.{2}/g), byte => parseInt(byte, 16))
}

async function deriveLegacyKey(password, salt, iterations) {
  const crypto = cryptoApi()
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

async function unlockLegacyVault(vault, password) {
  if (vault.kdf !== 'PBKDF2-SHA-256' || vault.cipher !== 'AES-256-GCM') throw new Error('Unsupported legacy vault format')
  if (!Number.isInteger(vault.iterations) || vault.iterations < PBKDF2_ITERATIONS || vault.iterations > 2000000) throw new Error('Unsafe legacy vault KDF parameters')
  const key = await deriveLegacyKey(password, unhex(vault.salt), vault.iterations)
  const plain = await cryptoApi().subtle.decrypt({ name: 'AES-GCM', iv: unhex(vault.iv) }, key, unhex(vault.ciphertext))
  const mnemonic = new TextDecoder().decode(plain)
  if (!isValidRecoveryPhrase(mnemonic)) throw new Error('Invalid recovered BIP-39 phrase')
  return mnemonic
}

export function generateRecoveryPhrase() {
  cryptoApi()
  return generateMnemonic(128)
}

export function isValidRecoveryPhrase(mnemonic) {
  return typeof mnemonic === 'string' && validateMnemonic(mnemonic.trim().normalize('NFKD'))
}

/**
 * New vaults use Tether WDK Utils' scrypt + AES-256-GCM authenticated
 * encryption. WDK Utils clears its derived encryption-key buffer internally.
 */
export async function createVault(mnemonic, password) {
  if (!isValidRecoveryPhrase(mnemonic)) throw new Error('A valid BIP-39 recovery phrase is required')
  if (typeof password !== 'string' || password.length < 10) throw new Error('Vault password must be at least 10 characters')
  cryptoApi()
  const payload = wdkEncrypt(mnemonic.trim().normalize('NFKD'), password)
  return Object.freeze({
    version: VAULT_VERSION,
    kdf: 'scrypt',
    cipher: 'AES-256-GCM',
    payload
  })
}

/** Reads both the current WDK encrypted format and existing v1 vaults. */
export async function unlockVault(vault, password) {
  if (typeof password !== 'string') throw new Error('Vault unlock failed: wrong password or damaged data')
  try {
    let mnemonic
    if (vault?.version === VAULT_VERSION && vault.kdf === 'scrypt' && vault.cipher === 'AES-256-GCM' && vault.payload) {
      mnemonic = wdkDecrypt(vault.payload, password)
    } else if (vault?.version === LEGACY_VAULT_VERSION) {
      mnemonic = await unlockLegacyVault(vault, password)
    } else {
      throw new Error('Unsupported vault format')
    }
    if (!isValidRecoveryPhrase(mnemonic)) throw new Error('Invalid recovered BIP-39 phrase')
    return mnemonic
  } catch {
    throw new Error('Vault unlock failed: wrong password or damaged data')
  }
}
