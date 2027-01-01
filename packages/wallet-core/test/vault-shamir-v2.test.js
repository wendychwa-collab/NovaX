import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createVaultShamirV2, restoreVaultShamirV2, getVaultShareSetPublicMetadata } from '../src/vault-shamir-v2.js'

test('JavaScript Shamir implementation is not an allowed Vault fallback', async () => {
  await assert.rejects(createVaultShamirV2({ threshold: 2, totalShares: 3 }), /reviewed native Rust engine is not implemented/)
  await assert.rejects(restoreVaultShamirV2([]), /reviewed native Rust engine is not implemented/)
  assert.throws(() => getVaultShareSetPublicMetadata({}), /reviewed native Rust engine is not implemented/)
  const source = await readFile(new URL('../src/vault-shamir-v2.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /shamir-secret-sharing|from\s+['"]@tetherto\/wdk/)
})
