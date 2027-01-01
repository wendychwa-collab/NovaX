import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NOVAX_VAULT_SIGNING_RELEASE_ENABLED,
  NOVAX_VAULT_CHAINS,
  assertVaultSigningBoundaryInput,
  createVaultSigningRuntime,
  assertBip39WalletCannotOpenVault
} from '../src/vault-runtime.js'

test('JavaScript signing is disabled and the five supported chains are explicit', async () => {
  assert.equal(NOVAX_VAULT_SIGNING_RELEASE_ENABLED, false)
  assert.deepEqual(NOVAX_VAULT_CHAINS, ['ethereum', 'bnb', 'tron', 'bitcoin', 'solana'])
  assert.throws(() => assertVaultSigningBoundaryInput({ root: new Uint8Array(32) }), /native-only/)
  await assert.rejects(createVaultSigningRuntime({ root: new Uint8Array(32) }), /release-disabled/)
})

test('ordinary BIP-39 wallet runtime cannot open a Vault', () => {
  assert.throws(() => assertBip39WalletCannotOpenVault(), /cannot create, unlock, attach, or sign/)
})
