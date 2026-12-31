import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SHARED_VAULT_CRYPTO_STATUS,
  getSharedVaultCryptoStatus,
  assertSharedVaultCryptoReady
} from '../src/shared-vault-release-gate.js'

test('Shared Vault remains disabled until authenticated WDK recovery and five-chain identity checks pass', () => {
  assert.equal(SHARED_VAULT_CRYPTO_STATUS.enabled, false)
  assert.equal(SHARED_VAULT_CRYPTO_STATUS.requiredSecret, 'vault-root-secret')
  assert.equal(SHARED_VAULT_CRYPTO_STATUS.status, 'universal-vault-root-isolation-and-k-of-n-qa-pending')
  assert.deepEqual(getSharedVaultCryptoStatus().approvedImplementations, [])
})

test('legacy third-party SLIP-0039 entropy shares cannot pass the production release gate', () => {
  assert.throws(
    () => assertSharedVaultCryptoReady({ implementationId: 'legacy-bip39-entropy-slip39', secretType: 'bip39-mnemonic' }),
    /disabled pending isolated Vault-root recovery, universal k-of-n enforcement, BIP-39 isolation, and secret-export lock validation/
  )
})

test('an arbitrary runtime implementation cannot bypass the source allowlist', () => {
  assert.throws(
    () => assertSharedVaultCryptoReady({ implementationId: '@tetherto/wdk-utils@1.0.0-beta.19', secretType: 'bip39-mnemonic' }),
    /disabled pending authenticated encrypted WDK BIP-39 recovery and five-chain identity validation/
  )
})
