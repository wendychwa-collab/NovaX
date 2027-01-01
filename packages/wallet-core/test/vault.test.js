import test from 'node:test'
import assert from 'node:assert/strict'
import { createVault, unlockVault } from '../src/vault.js'

const ordinaryBip39 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

test('NovaX Vault-only entry points reject ordinary BIP-39 recovery', async () => {
  await assert.rejects(createVault(ordinaryBip39), /Vault creation is disabled/)
  await assert.rejects(unlockVault(ordinaryBip39), /only original NXMS V2 k-of-n shares/)
})

test('legacy ciphertext, passwords and alternate credentials cannot restore Vault', async () => {
  await assert.rejects(unlockVault({ version: 1, kdf: 'PBKDF2-SHA-256', ciphertext: 'deadbeef' }), /only original NXMS V2 k-of-n shares/)
  await assert.rejects(createVault({ mnemonic: ordinaryBip39, password: 'password' }), /Vault creation is disabled/)
})
