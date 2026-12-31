import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { createVaultShamirV2, restoreVaultShamirV2 } from '../src/vault-shamir-v2.js'
import { NXMS_2_MAX_WORDS, NXMS_2_MIN_WORDS } from '../src/nxms-2.js'

test('V2 creates 2-of-3 shares and restores from original threshold', async () => {
  const shares = await createVaultShamirV2({ threshold: 2, totalShares: 3, randomSource: webcrypto })
  assert.equal(shares.length, 3)
  for (const share of shares) {
    const count = share.phrase.split(' ').length
    assert.ok(count >= NXMS_2_MIN_WORDS && count <= NXMS_2_MAX_WORDS)
    assert.equal(share.descriptor.byteLength, 33)
  }
  const root = await restoreVaultShamirV2([shares[0], shares[2]])
  assert.equal(root.length, 32)
  root.fill(0)
})

test('V2 supports multiple original k-of-n profiles', async () => {
  for (const [threshold, totalShares] of [[2,3],[3,5],[4,7],[5,9]]) {
    const shares = await createVaultShamirV2({ threshold, totalShares, randomSource: webcrypto })
    const root = await restoreVaultShamirV2(shares.slice(0, threshold))
    assert.equal(root.length, 32)
    root.fill(0)
  }
})

test('V2 rejects insufficient, mixed-set, duplicate, altered-threshold and corrupted shares', async () => {
  const a = await createVaultShamirV2({ threshold: 3, totalShares: 5, randomSource: webcrypto })
  const b = await createVaultShamirV2({ threshold: 3, totalShares: 5, randomSource: webcrypto })
  await assert.rejects(() => restoreVaultShamirV2(a.slice(0,2)))
  await assert.rejects(() => restoreVaultShamirV2([a[0], a[1], b[2]]))
  await assert.rejects(() => restoreVaultShamirV2([a[0], a[0], a[2]]))
  const altered = { ...a[1], descriptor: { ...a[1].descriptor, threshold: 2 } }
  await assert.rejects(() => restoreVaultShamirV2([a[0], altered, a[2]]))
  const corrupted = { ...a[0], phrase: a[0].phrase.replace(/^\\S+/, 'zzzzzzz') }
  await assert.rejects(() => restoreVaultShamirV2([corrupted, a[1], a[2]]))
})

test('V2 descriptors are public and cannot restore without original share phrases', async () => {
  const shares = await createVaultShamirV2({ threshold: 2, totalShares: 3, randomSource: webcrypto })
  const descriptors = shares.slice(0,2).map(s => ({ descriptor: s.descriptor }))
  await assert.rejects(() => restoreVaultShamirV2(descriptors))
})

function combinations(values, size, start = 0, prefix = []) {
  if (prefix.length === size) return [prefix]
  const out = []
  for (let i = start; i <= values.length - (size - prefix.length); i++) {
    out.push(...combinations(values, size, i + 1, [...prefix, values[i]]))
  }
  return out
}

test('every threshold subset restores and every below-threshold subset is rejected for bounded profiles', async () => {
  for (let totalShares = 2; totalShares <= 7; totalShares++) {
    for (let threshold = 2; threshold <= totalShares; threshold++) {
      const shares = await createVaultShamirV2({ threshold, totalShares, randomSource: webcrypto })
      for (const subset of combinations(shares, threshold)) {
        const root = await restoreVaultShamirV2(subset)
        assert.equal(root.length, 32)
        root.fill(0)
      }
      if (threshold > 2) {
        for (const subset of combinations(shares, threshold - 1)) {
          await assert.rejects(() => restoreVaultShamirV2(subset))
        }
      }
    }
  }
})
