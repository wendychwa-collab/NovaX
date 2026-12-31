import test from 'node:test'
import assert from 'node:assert/strict'
import {
  generateVaultRootV2,
  createVaultRootCommitmentV2,
  verifyVaultRootCommitmentV2,
  clearVaultRootV2,
  exportVaultRootV2
} from '../src/vault-root-v2.js'

test('generates independent 256-bit roots from secure randomness', () => {
  const values = [new Uint8Array(32).fill(1), new Uint8Array(32).fill(2)]
  let call = 0
  const source = { getRandomValues(target) { target.set(values[call++]); return target } }
  const a = generateVaultRootV2(source)
  const b = generateVaultRootV2(source)
  assert.equal(a.length, 32)
  assert.equal(b.length, 32)
  assert.notDeepEqual(a, b)
})

test('rejects a missing cryptographic random source', () => {
  assert.throws(() => generateVaultRootV2({}), /cryptographically secure/)
})

test('commitment verifies exact root and rejects altered root', () => {
  const root = new Uint8Array(32).fill(7)
  const commitment = createVaultRootCommitmentV2(root)
  assert.equal(verifyVaultRootCommitmentV2(root, commitment), true)
  root[0] ^= 1
  assert.equal(verifyVaultRootCommitmentV2(root, commitment), false)
})

test('root buffer can be cleared and root export is forbidden', () => {
  const root = new Uint8Array(32).fill(9)
  clearVaultRootV2(root)
  assert.ok(root.every(byte => byte === 0))
  assert.throws(() => exportVaultRootV2(), /export is prohibited/)
})
