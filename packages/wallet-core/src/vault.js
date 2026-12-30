const VAULT_VERSION = 1
const PBKDF2_ITERATIONS = 600000
const encoder = new TextEncoder()
const decoder = new TextDecoder()

function cryptoApi() {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Secure Web Crypto is unavailable in this environment')
  }
  return globalThis.crypto
}

function toHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    throw new Error('Invalid encrypted vault data')
  }
  return Uint8Array.from(hex.match(/.{2}/g), byte => Number.parseInt(byte, 16))
}

async function deriveKey(password, salt, iterations) {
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

/** Encrypts a recovery phrase for local storage. The returned object contains ciphertext only. */
export async function createVault(mnemonic, password) {
  if (typeof mnemonic !== 'string' || !mnemonic.trim()) throw new Error('Recovery phrase is required')
  if (typeof password !== 'string' || password.length < 10) throw new Error('Vault password must be at least 10 characters')
  const crypto = cryptoApi()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS)
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(mnemonic.trim()))
  return Object.freeze({
    version: VAULT_VERSION,
    kdf: 'PBKDF2-SHA-256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: toHex(salt),
    iv: toHex(iv),
    ciphertext: toHex(new Uint8Array(ciphertext))
  })
}

/** Decrypts only in the calling client runtime. Wrong passwords and tampering fail authentication. */
export async function unlockVault(vault, password) {
  if (!vault || vault.version !== VAULT_VERSION || vault.kdf !== 'PBKDF2-SHA-256' || vault.cipher !== 'AES-256-GCM') {
    throw new Error('Unsupported or invalid vault format')
  }
  if (!Number.isInteger(vault.iterations) || vault.iterations < PBKDF2_ITERATIONS || vault.iterations > 2000000) {
    throw new Error('Unsafe vault KDF parameters')
  }
  try {
    const key = await deriveKey(password, fromHex(vault.salt), vault.iterations)
    const plaintext = await cryptoApi().subtle.decrypt(
      { name: 'AES-GCM', iv: fromHex(vault.iv) },
      key,
      fromHex(vault.ciphertext)
    )
    return decoder.decode(plaintext)
  } catch {
    throw new Error('Vault unlock failed: wrong password or damaged data')
  }
}
