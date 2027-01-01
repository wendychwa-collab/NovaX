import test from 'node:test'
import assert from 'node:assert/strict'
import { generateRecoveryPhrase, isValidRecoveryPhrase, createVault, unlockVault } from '../src/vault.js'

const ordinaryWalletPhrase = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

test('ordinary wallet BIP-39 phrase generation and validation remain available', () => {
  const generated = generateRecoveryPhrase()
  assert.equal(generated.split(' ').length, 12)
  assert.equal(isValidRecoveryPhrase(generated), true)
  assert.equal(isValidRecoveryPhrase(ordinaryWalletPhrase), true)
  assert.equal(isValidRecoveryPhrase('not a mnemonic'), false)
})

test('ordinary BIP-39 phrases can never create a Vault', async () => {
  await assert.rejects(createVault(ordinaryWalletPhrase, 'any-password-at-all'), /Legacy BIP-39 Vault creation is prohibited/)
  await assert.rejects(createVault('not a mnemonic', 'short'), /Legacy BIP-39 Vault creation is prohibited/)
})

test('ordinary BIP-39 phrases and legacy ciphertext can never restore a Vault', async () => {
  await assert.rejects(unlockVault(ordinaryWalletPhrase, 'any-password-at-all'), /Legacy BIP-39 Vault restoration is prohibited/)
  await assert.rejects(unlockVault({ version: 1, kdf: 'PBKDF2-SHA-256', ciphertext: 'deadbeef' }, 'password'), /Legacy BIP-39 Vault restoration is prohibited/)
})
