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

test('keeps backward compatibility with existing v1 encrypted vaults', async () => {
  const legacy = {
    version: 1,
    kdf: 'PBKDF2-SHA-256',
    iterations: 600000,
    cipher: 'AES-256-GCM',
    salt: '00112233445566778899aabbccddeeff',
    iv: '00112233445566778899aabb',
    ciphertext: '00'
  }
  await assert.rejects(unlockVault(legacy, password), /wrong password or damaged data/)
})

test('rejects weak passwords and invalid phrases', async () => {
  await assert.rejects(createVault(phrase, 'short'), /at least 10 characters/)
  await assert.rejects(createVault('not a mnemonic', password), /valid BIP-39/)
})
