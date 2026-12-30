import test from 'node:test'
import assert from 'node:assert/strict'
import { createVault, unlockVault } from '../src/vault.js'

const TEST_MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const PASSWORD = 'test-only-password-123'

test('vault encrypts a phrase and supports recovery after unlock', async () => {
  const vault = await createVault(TEST_MNEMONIC, PASSWORD)
  assert.equal(JSON.stringify(vault).includes(TEST_MNEMONIC), false)
  assert.equal(await unlockVault(vault, PASSWORD), TEST_MNEMONIC)
})

test('vault rejects a wrong password', async () => {
  const vault = await createVault(TEST_MNEMONIC, PASSWORD)
  await assert.rejects(unlockVault(vault, 'wrong-password-123'), /wrong password or damaged data/)
})

test('vault rejects modified ciphertext', async () => {
  const vault = await createVault(TEST_MNEMONIC, PASSWORD)
  const damaged = { ...vault, ciphertext: `${vault.ciphertext.slice(0, -2)}00` }
  await assert.rejects(unlockVault(damaged, PASSWORD), /wrong password or damaged data/)
})

test('vault rejects weak passwords', async () => {
  await assert.rejects(createVault(TEST_MNEMONIC, 'short'), /at least 10 characters/)
})
