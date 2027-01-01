import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NOVAX_VAULT_SIGNING_RELEASE_ENABLED,
  NOVAX_VAULT_CHAINS,
  assertVaultSigningBoundaryInput,
  createVaultSigningRuntime,
  assertBip39WalletCannotOpenVault
} from '../src/vault-runtime.js'

const adapters = Object.fromEntries(NOVAX_VAULT_CHAINS.map(chain => [
  chain,
  { getAddress: async () => chain + '-address', signTransaction: async () => new Uint8Array([1]), signPsbt: async () => 'signed-psbt', dispose: () => {} }
]))

test('Vault signer boundary is distinct and remains release-disabled', async () => {
  assert.equal(NOVAX_VAULT_SIGNING_RELEASE_ENABLED, false)
  const root = new Uint8Array(32).fill(7)
  assert.equal(assertVaultSigningBoundaryInput({ root, signerAdapters: adapters }), true)
  await assert.rejects(createVaultSigningRuntime({ root, signerAdapters: adapters }), /release-disabled/)
  root.fill(0)
})

test('Vault signer boundary rejects ordinary BIP-39 phrases', () => {
  const phrase = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
  assert.throws(() => assertVaultSigningBoundaryInput({ root: phrase, signerAdapters: adapters }), /rejects mnemonic strings/)
})

test('Vault signer boundary requires all five dedicated chain adapters', () => {
  const root = new Uint8Array(32)
  const incomplete = { ...adapters }
  delete incomplete.solana
  assert.throws(() => assertVaultSigningBoundaryInput({ root, signerAdapters: incomplete }), /solana/)
  assert.throws(() => assertVaultSigningBoundaryInput({ root: new Uint8Array(16), signerAdapters: adapters }), /32-byte/)
  const exportable = { ...adapters, ethereum: { ...adapters.ethereum, keyPair: { privateKey: new Uint8Array(32) } } }
  assert.throws(() => assertVaultSigningBoundaryInput({ root, signerAdapters: exportable }), /exposes forbidden key material/)
})

test('ordinary BIP-39 wallet runtime cannot open a Vault', () => {
  assert.throws(() => assertBip39WalletCannotOpenVault(), /cannot create, unlock, attach, or sign/)
})
