import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SHARED_VAULT_CRYPTO_STATUS,
  getSharedVaultCryptoStatus,
  assertSharedVaultCryptoReady
} from '../src/shared-vault-release-gate.js'

test('Shared Vault key-share cryptography remains disabled until an implementation is approved', () => {
  assert.equal(SHARED_VAULT_CRYPTO_STATUS.enabled, false)
  assert.equal(SHARED_VAULT_CRYPTO_STATUS.requiredSecret, 'bip32-master-seed')
  assert.deepEqual(getSharedVaultCryptoStatus().approvedImplementations, [])
})

test('legacy entropy shares cannot pass the production release gate', () => {
  assert.throws(
    () => assertSharedVaultCryptoReady({ implementationId: 'legacy-bip39-entropy-slip39', secretType: 'bip39-entropy' }),
    /disabled pending audited BIP-32 master-seed support/
  )
})

test('an arbitrary runtime implementation cannot bypass the source allowlist', () => {
  assert.throws(
    () => assertSharedVaultCryptoReady({ implementationId: 'unreviewed', secretType: 'bip32-master-seed' }),
    /disabled pending audited BIP-32 master-seed support/
  )
})
