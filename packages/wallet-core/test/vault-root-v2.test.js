import test from 'node:test'
import assert from 'node:assert/strict'
import {
  generateVaultRootV2,
  createVaultRootCommitmentV2,
  verifyVaultRootCommitmentV2,
  clearVaultRootV2,
  exportVaultRootV2
} from '../src/vault-root-v2.js'

test('JavaScript cannot generate, inspect, clear or export the Vault root', () => {
  for (const operation of [
    () => generateVaultRootV2(),
    () => createVaultRootCommitmentV2(new Uint8Array(32)),
    () => verifyVaultRootCommitmentV2(new Uint8Array(32), '0'.repeat(64)),
    () => clearVaultRootV2(new Uint8Array(32)),
    () => exportVaultRootV2()
  ]) {
    assert.throws(operation, /unavailable outside the native Rust engine/)
  }
})
