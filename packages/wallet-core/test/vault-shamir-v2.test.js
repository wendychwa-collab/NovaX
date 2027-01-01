import test from 'node:test'
import assert from 'node:assert/strict'
import { createVaultShamirV2, restoreVaultShamirV2 } from '../src/vault-shamir-v2.js'
import { validateMnemonic } from 'bip39'
import { NXMS_2_MAX_WORDS, NXMS_2_MIN_WORDS, encodeVaultShareV2 } from '../src/nxms-2.js'

test('V2 creates 2-of-3 shares and restores from original threshold', async () => {
  const shares = await createVaultShamirV2({ threshold: 2, totalShares: 3 })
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
    const shares = await createVaultShamirV2({ threshold, totalShares })
    const root = await restoreVaultShamirV2(shares.slice(0, threshold))
    assert.equal(root.length, 32)
    root.fill(0)
  }
})

test('V2 rejects insufficient, mixed-set, duplicate, altered-threshold and corrupted shares', async () => {
  const a = await createVaultShamirV2({ threshold: 3, totalShares: 5 })
  const b = await createVaultShamirV2({ threshold: 3, totalShares: 5 })
  await assert.rejects(() => restoreVaultShamirV2(a.slice(0,2)))
  await assert.rejects(() => restoreVaultShamirV2([a[0], a[1], b[2]]))
  await assert.rejects(() => restoreVaultShamirV2([a[0], a[0], a[2]]))
  const altered = { ...a[1], descriptor: { ...a[1].descriptor, threshold: 2 } }
  await assert.rejects(() => restoreVaultShamirV2([a[0], altered, a[2]]))
  const corrupted = { ...a[0], phrase: a[0].phrase.replace(/^\S+/, 'zzzzzzz') }
  await assert.rejects(() => restoreVaultShamirV2([corrupted, a[1], a[2]]))
})

test('V2 descriptors are public and cannot restore without original share phrases', async () => {
  const shares = await createVaultShamirV2({ threshold: 2, totalShares: 3 })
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
      const shares = await createVaultShamirV2({ threshold, totalShares })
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

test('V2 rejects a descriptor whose share index exceeds its original total', async () => {
  const shares = await createVaultShamirV2({ threshold: 2, totalShares: 3 })
  const invalid = { ...shares[1], descriptor: { ...shares[1].descriptor, shareIndex: 4 } }
  await assert.rejects(() => restoreVaultShamirV2([shares[0], invalid]), /descriptor index/)
})


test('V2 rejects a Shamir x-coordinate of zero before calling combine', async () => {
  const shares = await createVaultShamirV2({ threshold: 2, totalShares: 3 })
  // Re-encode a deliberately malformed share whose final Shamir index byte is zero.
  // Keep the public descriptor index nonzero so this specifically tests phrase/index binding.
  const malformedRaw = new Uint8Array(33)
  malformedRaw.fill(0x5a)
  malformedRaw[32] = 0
  const malformed = encodeVaultShareV2(malformedRaw)
  malformedRaw.fill(0)
  const zeroIndexPhrase = {
    ...shares[0],
    phrase: malformed.phrase
  }
  await assert.rejects(
    () => restoreVaultShamirV2([zeroIndexPhrase, shares[1]]),
    /Shamir share coordinate is zero, out of range, or does not match/
  )
  const zeroDescriptor = {
    ...shares[0],
    descriptor: { ...shares[0].descriptor, shareIndex: 0 }
  }
  await assert.rejects(
    () => restoreVaultShamirV2([zeroDescriptor, shares[1]]),
    /descriptor index/
  )
})


test('BIP39 and NXMS V2 phrases are mutually non-interchangeable',async()=>{
 const standardBip39='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
 assert.equal(validateMnemonic(standardBip39),true)
 const shares=await createVaultShamirV2({threshold:2,totalShares:3})
 assert.equal(validateMnemonic(shares[0].phrase),false)
 await assert.rejects(()=>restoreVaultShamirV2([
  {...shares[0],phrase:standardBip39},
  shares[1]
 ]))
 const recovered=await restoreVaultShamirV2([shares[0],shares[1]])
 assert.equal(recovered.length,32)
 recovered.fill(0)
})
