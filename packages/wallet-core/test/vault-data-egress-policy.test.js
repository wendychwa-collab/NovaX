import test from 'node:test'
import assert from 'node:assert/strict'
import { VAULT_DATA_CLASS, assertVaultDataEgressAllowed } from '../src/vault-data-egress-policy.js'

test('Vault recovery secrets never leave the device', () => {
  for (const dataClass of [
    VAULT_DATA_CLASS.ROOT_SECRET,
    VAULT_DATA_CLASS.SHARE_MNEMONIC,
    VAULT_DATA_CLASS.SHARE_BYTES,
    VAULT_DATA_CLASS.PRIVATE_KEY,
    VAULT_DATA_CLASS.DERIVATION_MATERIAL,
    VAULT_DATA_CLASS.RECOVERY_INPUT
  ]) {
    assert.throws(() => assertVaultDataEgressAllowed({ dataClass, destination: 'network' }), /cannot egress/)
    assert.throws(() => assertVaultDataEgressAllowed({ dataClass, destination: 'cloud' }), /cannot egress/)
  }
})

test('Vault normal networking remains permitted for public and authorized transaction data', () => {
  assert.equal(assertVaultDataEgressAllowed({ dataClass: VAULT_DATA_CLASS.PUBLIC_ADDRESS, destination: 'network' }), true)
  assert.equal(assertVaultDataEgressAllowed({ dataClass: VAULT_DATA_CLASS.PUBLIC_SHARE_DESCRIPTOR, destination: 'network' }), true)
  assert.equal(assertVaultDataEgressAllowed({ dataClass: VAULT_DATA_CLASS.TRANSACTION_PAYLOAD, destination: 'network', userAuthorized: true }), true)
  assert.equal(assertVaultDataEgressAllowed({ dataClass: VAULT_DATA_CLASS.TRANSACTION_SIGNATURE, destination: 'network', userAuthorized: true }), true)
  assert.throws(() => assertVaultDataEgressAllowed({ dataClass: VAULT_DATA_CLASS.TRANSACTION_SIGNATURE, destination: 'network' }), /authorization/)
})

test('Unknown data classes fail closed while local-only operations remain possible', () => {
  assert.equal(assertVaultDataEgressAllowed({ dataClass: VAULT_DATA_CLASS.ROOT_SECRET, destination: 'local' }), true)
  assert.throws(() => assertVaultDataEgressAllowed({ dataClass: 'unknown-secret', destination: 'network' }), /Unclassified/)
})
