import test from 'node:test'
import assert from 'node:assert/strict'
import {
  splitMnemonicToShamirShares,
  combineShamirMnemonicShares,
  validateShamirMnemonicShare,
  encryptShamirShareRecord,
  decryptShamirShareRecord
} from '../src/shared-vault-crypto.js'

const bip39_12 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const bip39_24 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art'
const authenticated = async () => true
const passphrase = 'NovaX-test-recovery-passphrase-2026'

test('WDK Shamir splits and restores the original 12-word BIP-39 phrase', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 3, shares: 5 })
  assert.equal(shares.length, 5)
  assert.ok(shares.every(share => share.scheme === 'WDK-SHAMIR-BIP39' && validateShamirMnemonicShare(share)))
  assert.equal(await combineShamirMnemonicShares([shares[0], shares[2], shares[4]], { verifyShare: authenticated }), bip39_12)
  assert.equal(await combineShamirMnemonicShares([shares[1], shares[2], shares[4]], { verifyShare: authenticated }), bip39_12)
})

test('WDK Shamir supports 24-word BIP-39 recovery', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_24, { threshold: 2, shares: 3 })
  assert.equal(await combineShamirMnemonicShares(shares.slice(0, 2), { verifyShare: authenticated }), bip39_24)
})

test('WDK Utils encrypts each Shamir share at rest and decrypts it without changing the share', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  const encrypted = encryptShamirShareRecord(shares[0], passphrase)
  assert.equal('share' in encrypted, false)
  assert.equal(JSON.stringify(encrypted).includes(shares[0].share), false)
  const restored = decryptShamirShareRecord(encrypted, passphrase)
  assert.equal(restored.share, shares[0].share)
  assert.equal(restored.shareSetId, shares[0].shareSetId)
  assert.throws(() => decryptShamirShareRecord(encrypted, 'incorrect-recovery-passphrase'), /decrypt|authentication|tag/i)
})

test('WDK Shamir rejects insufficient, duplicate, malformed and corrupted shares', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 3, shares: 5 })
  await assert.rejects(combineShamirMnemonicShares(shares.slice(0, 2), { verifyShare: authenticated }), /threshold/)
  await assert.rejects(combineShamirMnemonicShares([shares[0], shares[0], shares[1]], { verifyShare: authenticated }), /duplicate/i)
  assert.equal(validateShamirMnemonicShare('not-hex'), false)
  const damaged = { ...shares[0], share: (shares[0].share[0] === '0' ? '1' : '0') + shares[0].share.slice(1) }
  await assert.rejects(combineShamirMnemonicShares([damaged, shares[1], shares[2]], { verifyShare: authenticated }))
})

test('WDK Shamir refuses recovery without authenticated share verification', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  await assert.rejects(combineShamirMnemonicShares(shares.slice(0, 2)), /authenticated share verifier/)
  await assert.rejects(combineShamirMnemonicShares(shares.slice(0, 2), { verifyShare: async () => false }), /authentication failed/)
})

test('WDK Shamir rejects shares from different generated sets', async () => {
  const first = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  const second = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  await assert.rejects(combineShamirMnemonicShares([first[0], second[1]], { verifyShare: authenticated }), /same NovaX recovery set/)
})

test('WDK Shamir requires string mnemonics and strong encryption passphrases', async () => {
  await assert.rejects(splitMnemonicToShamirShares(12345), /must be a string/)
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  assert.throws(() => encryptShamirShareRecord(shares[0], 'short'), /16 characters/)
})
