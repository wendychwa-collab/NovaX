import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  assertBip39WalletCannotOpenVault,
  assertVaultSigningBoundaryInput
} from '../src/vault-runtime.js'

const mobileRoot = new URL('../../mobile/', import.meta.url)
const readMobile = path => readFile(new URL(path, mobileRoot), 'utf8')

test('ordinary wallet and Vault use distinct device-local storage namespaces', async () => {
  const [vaultLock, legacyStore] = await Promise.all([
    readMobile('src/security/vault-mnemonic-lock.ts'),
    readMobile('src/security/vault-secure-store.ts')
  ])
  const vaultPrefix = vaultLock.match(/LOCK_KEY_PREFIX\s*=\s*'([^']+)'/)?.[1]
  const legacyPrefix = legacyStore.match(/novax\.nxms1\.authkey\.v1\./)?.[0]
  assert.equal(vaultPrefix, 'novax.vault.mnemonic-vault.v2.')
  assert.equal(legacyPrefix, 'novax.nxms1.authkey.v1.')
  assert.notEqual(vaultPrefix, legacyPrefix)
  assert.match(vaultLock, /SecureStore\.setItemAsync\(lockKey\(input\.shareSetId\), LOCKED_STATE/)
  assert.match(vaultLock, /const LOCKED_STATE = 'locked'/)
  assert.doesNotMatch(vaultLock, /setItemAsync\([^\n]*(mnemonic|phrase|seed|root|privateKey|shareWords)/i)
  assert.match(legacyStore, /createNxmsVaultBackup[\s\S]*throw new Error/)
  assert.match(legacyStore, /restoreNxmsVaultBackup[\s\S]*throw new Error/)
})

test('ordinary wallet authorization cannot be reused as Vault authorization', () => {
  assert.throws(assertBip39WalletCannotOpenVault, /cannot create, unlock, attach, or sign/)
  const ordinaryPhrase = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
  assert.throws(() => assertVaultSigningBoundaryInput({
    root: ordinaryPhrase,
    signerAdapters: {}
  }), /native-only; JavaScript signing is prohibited/)
  assert.throws(() => assertVaultSigningBoundaryInput({
    root: new Uint8Array(32).fill(7),
    signerAdapters: {}
  }), /native-only; JavaScript signing is prohibited/)
})

test('Vault signing boundary requires independent root bytes and rejects secret-exporting adapters', () => {
  const root = new Uint8Array(32).fill(9)
  const methods = {
    ethereum: ['getAddress', 'signTransaction', 'dispose'],
    bnb: ['getAddress', 'signTransaction', 'dispose'],
    tron: ['getAddress', 'signTransaction', 'dispose'],
    bitcoin: ['getAddress', 'signPsbt', 'dispose'],
    solana: ['getAddress', 'signTransaction', 'dispose']
  }
  const adapters = Object.fromEntries(Object.entries(methods).map(([chain, names]) => [
    chain, Object.fromEntries(names.map(name => [name, () => undefined]))
  ]))
  assert.throws(() => assertVaultSigningBoundaryInput({ root, signerAdapters: adapters }), /native-only; JavaScript signing is prohibited/)
  assert.throws(() => assertVaultSigningBoundaryInput({
    root,
    signerAdapters: { ...adapters, ethereum: { ...adapters.ethereum, privateKey: 'exportable' } }
  }), /native-only; JavaScript signing is prohibited/)
  root.fill(0)
})
