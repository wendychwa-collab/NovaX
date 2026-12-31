import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'

if (!globalThis.crypto) globalThis.crypto = webcrypto
import { createVault, unlockVault, generateRecoveryPhrase, isValidRecoveryPhrase } from '../src/vault.js'

const phrase = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const password = 'test-only-password-123'

test('generates a valid 12-word recovery phrase', () => {
  const generated = generateRecoveryPhrase()
  assert.equal(generated.split(' ').length, 12)
  assert.equal(isValidRecoveryPhrase(generated), true)
})

test('encrypts new vaults with WDK Utils and recovers the BIP-39 phrase', async () => {
  const vault = await createVault(phrase, password)
  assert.equal(vault.version, 2)
  assert.equal(vault.kdf, 'scrypt')
  assert.equal(JSON.stringify(vault).includes(phrase), false)
  assert.equal(await unlockVault(vault, password), phrase)
})

test('rejects wrong passwords and tampered WDK ciphertext', async () => {
  const vault = await createVault(phrase, password)
  await assert.rejects(unlockVault(vault, 'wrong-password-123'), /wrong password or damaged data/)
  const bad = { ...vault, payload: { ...vault.payload, ciphertext: vault.payload.ciphertext.slice(0, -2) + '00' } }
  await assert.rejects(unlockVault(bad, password), /wrong password or damaged data/)
})

test('keeps backward compatibility with an existing v1 PBKDF2 vault', async () => {
  const salt = Uint8Array.from({ length: 16 }, (_, index) => index + 1)
  const iv = Uint8Array.from({ length: 12 }, (_, index) => index + 20)
  const material = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  const key = await webcrypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  )
  const ciphertext = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(phrase)))
  const toHex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  const legacy = {
    version: 1,
    kdf: 'PBKDF2-SHA-256',
    iterations: 600000,
    cipher: 'AES-256-GCM',
    salt: toHex(salt),
    iv: toHex(iv),
    ciphertext: toHex(ciphertext)
  }
  assert.equal(await unlockVault(legacy, password), phrase)
})

test('rejects weak passwords and invalid phrases', async () => {
  await assert.rejects(createVault(phrase, 'short'), /at least 10 characters/)
  await assert.rejects(createVault('not a mnemonic', password), /valid BIP-39/)
})
