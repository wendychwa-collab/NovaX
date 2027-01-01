import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { generateRecoveryPhrase, isValidRecoveryPhrase, createVault, unlockVault } from '../src/vault.js'
import { assertOrdinaryBip39CannotRestoreVault, assertVaultRestoreShares, assertVaultRecoveryCredential } from '../src/vault-universal-policy.js'
import { encodeVaultShareV2, decodeVaultShareV2 } from '../src/nxms-2.js'
import { createVaultSigningRuntime, NOVAX_VAULT_SIGNING_RELEASE_ENABLED } from '../src/vault-runtime.js'

const ordinaryBip39 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

test('ordinary wallet remains standard BIP-39 while Vault entry points reject BIP-39 recovery', async () => {
  assert.equal(isValidRecoveryPhrase(ordinaryBip39), true)
  const generated = generateRecoveryPhrase()
  assert.equal(isValidRecoveryPhrase(generated), true)
  await assert.rejects(createVault(ordinaryBip39), /Legacy BIP-39 Vault creation is prohibited/)
  await assert.rejects(unlockVault(ordinaryBip39), /Legacy BIP-39 Vault restoration is prohibited/)
  assert.throws(assertOrdinaryBip39CannotRestoreVault, /ordinary BIP-39 recovery cannot restore/)
})

test('NXMS V2 shares require their own descriptor and reject ordinary BIP-39 phrase input', () => {
  const encoded = encodeVaultShareV2(new Uint8Array(33).fill(0x5a))
  const descriptor = {
    scheme: 'NOVAX-NXMS-2',
    version: 2,
    wordlistId: 'novax-nxms2-en-2048-v2',
    byteLength: 33,
    wordCount: encoded.wordCount
  }
  assert.throws(() => decodeVaultShareV2(ordinaryBip39, descriptor), /NXMS-2 phrase length or descriptor mismatch/)
  const decoded = decodeVaultShareV2(encoded.phrase, descriptor)
  assert.deepEqual(decoded, new Uint8Array(33).fill(0x5a))
  decoded.fill(0)
})

test('Vault recovery accepts only original same-set shares at the original threshold', () => {
  const base = { scheme: 'NOVAX-NXMS-2', version: 2, shareSetId: 'a'.repeat(32), threshold: 2, totalShares: 3 }
  const original = [1, 2].map(shareIndex => ({ ...base, shareIndex }))
  assert.equal(assertVaultRestoreShares(original), true)
  assert.equal(assertVaultRecoveryCredential('original-vault-share-mnemonics'), true)
  assert.throws(() => assertVaultRecoveryCredential('ordinary-bip39'), /only the original Vault/)
  assert.throws(() => assertVaultRestoreShares([original[0]]), /Insufficient/)
  assert.throws(() => assertVaultRestoreShares([original[0], { ...original[1], shareSetId: 'b'.repeat(32) }]), /same original Vault/)
  assert.throws(() => assertVaultRestoreShares([original[0], { ...original[1], shareIndex: 1 }]), /unique/)
  assert.throws(() => assertVaultRestoreShares([original[0], { ...original[1], threshold: 3 }]), /same original Vault/)
})

test('Vault runtime is isolated from ordinary BIP-39/WDK imports and remains disabled', async () => {
  const source = await readFile(new URL('../src/vault-runtime.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /from\s+['"]bip39['"]/)
  assert.doesNotMatch(source, /from\s+['"]\.\/runtime\.js['"]/)
  assert.equal(NOVAX_VAULT_SIGNING_RELEASE_ENABLED, false)
  const root = new Uint8Array(32).fill(1)
  await assert.rejects(createVaultSigningRuntime({ root, signerAdapters: {} }), /Missing dedicated Vault signer adapter/)
  root.fill(0)
})
