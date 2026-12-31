import { entropyToMnemonic } from 'bip39'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  splitMnemonicToShamirShares,
  combineShamirMnemonicShares,
  validateShamirMnemonicShare,
  encryptShamirShareRecord,
  decryptShamirShareRecord,
  generateShareAuthenticationKey,
  createShareAuthenticationRecord,
  createShareAuthenticator,
  verifyShareAuthenticationRecord,
  splitMnemonicToNxmsShamirShares,
  combineNxmsShamirMnemonicShares,
  createNxmsShareAuthenticationRecord,
  verifyNxmsShareAuthenticationRecord,
  createNxmsAuthenticationKeyCapsule,
  restoreNxmsAuthenticationKeyFromCapsule,
  createNxmsVaultIdentityAuthenticationRecord,
  verifyNxmsVaultIdentityAuthenticationRecord
} from '../src/shared-vault-crypto.js'

const bip39_12 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const bip39_24 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art'
function makeAuthenticator(shares) {
  const key = generateShareAuthenticationKey()
  const records = shares.map(share => createShareAuthenticationRecord(share, key))
  return { key, records, verifyShare: createShareAuthenticator(records, key) }
}
const passphrase = 'NovaX-test-recovery-passphrase-2026'

test('WDK Shamir splits and restores the original 12-word BIP-39 phrase', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 3, shares: 5 })
  assert.equal(shares.length, 5)
  assert.ok(shares.every(share => share.scheme === 'WDK-SHAMIR-BIP39' && validateShamirMnemonicShare(share)))
  const auth = makeAuthenticator(shares)
  assert.equal(await combineShamirMnemonicShares([shares[0], shares[2], shares[4]], { verifyShare: auth.verifyShare }), bip39_12)
  assert.equal(await combineShamirMnemonicShares([shares[1], shares[2], shares[4]], { verifyShare: auth.verifyShare }), bip39_12)
})

test('WDK Shamir supports 24-word BIP-39 recovery', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_24, { threshold: 2, shares: 3 })
  const auth = makeAuthenticator(shares)
  assert.equal(await combineShamirMnemonicShares(shares.slice(0, 2), { verifyShare: auth.verifyShare }), bip39_24)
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
  const auth = makeAuthenticator(shares)
  await assert.rejects(combineShamirMnemonicShares(shares.slice(0, 2), { verifyShare: auth.verifyShare }), /threshold/)
  await assert.rejects(combineShamirMnemonicShares([shares[0], shares[0], shares[1]], { verifyShare: auth.verifyShare }), /duplicate/i)
  assert.equal(validateShamirMnemonicShare('not-hex'), false)
  const damaged = { ...shares[0], share: (shares[0].share[0] === '0' ? '1' : '0') + shares[0].share.slice(1) }
  await assert.rejects(combineShamirMnemonicShares([damaged, shares[1], shares[2]], { verifyShare: auth.verifyShare }), /authentication failed/)
})

test('WDK Shamir refuses recovery without authenticated share verification', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  await assert.rejects(combineShamirMnemonicShares(shares.slice(0, 2)), /authenticated share verifier/)
  await assert.rejects(combineShamirMnemonicShares(shares.slice(0, 2), { verifyShare: async () => false }), /authentication failed/)
})

test('WDK Shamir rejects shares from different generated sets', async () => {
  const first = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  const second = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  const auth = makeAuthenticator(first)
  await assert.rejects(combineShamirMnemonicShares([first[0], second[1]], { verifyShare: auth.verifyShare }), /same NovaX recovery set/)
})

test('WDK Shamir requires string mnemonics and strong encryption passphrases', async () => {
  await assert.rejects(splitMnemonicToShamirShares(12345), /must be a string/)
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  assert.throws(() => encryptShamirShareRecord(shares[0], 'short'), /16 characters/)
})


test('each exact share and its metadata require a separate HMAC authentication record', async () => {
  const shares = await splitMnemonicToShamirShares(bip39_12, { threshold: 2, shares: 3 })
  const auth = makeAuthenticator(shares)
  assert.equal(verifyShareAuthenticationRecord(shares[0], auth.records[0], auth.key), true)
  assert.equal(verifyShareAuthenticationRecord({ ...shares[0], share: shares[0].share.slice(0, -2) + '00' }, auth.records[0], auth.key), false)
  assert.equal(verifyShareAuthenticationRecord(shares[0], { ...auth.records[0], index: 2 }, auth.key), false)
  assert.equal(verifyShareAuthenticationRecord(shares[0], auth.records[0], generateShareAuthenticationKey()), false)
})


function combinations(items, count) {
  if (count === 0) return [[]]
  if (items.length < count) return []
  return [
    ...combinations(items.slice(1), count - 1).map((tail) => [items[0], ...tail]),
    ...combinations(items.slice(1), count)
  ]
}

test('NXMS-1 uses the pinned WDK Shamir output and restores every valid threshold subset', async () => {
  for (const [mnemonic, threshold, total] of [[bip39_12, 2, 3], [bip39_24, 3, 5]]) {
    const shares = await splitMnemonicToNxmsShamirShares(mnemonic, { threshold, shares: total })
    assert.equal(shares.length, total)
    assert.ok(shares.every((share) => share.scheme === 'NOVAX-NXMS-1'))
    assert.ok(shares.every((share) => share.shareMetadata.wordCount >= 8 && share.shareMetadata.wordCount <= 30))
    const key = generateShareAuthenticationKey()
    const authRecords = shares.map((share) => createNxmsShareAuthenticationRecord(share, key))
    const verifyShare = async (_phrase, record) => verifyNxmsShareAuthenticationRecord(
      record, authRecords.find((auth) => auth.index === record.index), key
    )
    for (const subset of combinations(shares, threshold)) {
      assert.equal(await combineNxmsShamirMnemonicShares(subset, { verifyShare }), mnemonic)
    }
  }
})

test('NXMS-1 authenticates the exact words and decoding metadata before WDK recovery', async () => {
  const shares = await splitMnemonicToNxmsShamirShares(bip39_12, { threshold: 2, shares: 3 })
  const key = generateShareAuthenticationKey()
  const authRecords = shares.map((share) => createNxmsShareAuthenticationRecord(share, key))
  const verifyShare = async (_phrase, record) => verifyNxmsShareAuthenticationRecord(
    record, authRecords.find((auth) => auth.index === record.index), key
  )
  const damaged = { ...shares[0], share: shares[0].share.split(' ').reverse().join(' ') }
  await assert.rejects(combineNxmsShamirMnemonicShares([damaged, shares[1]], { verifyShare }), /authentication|checksum|word count/i)
  const wrongSet = { ...shares[1], shareSetId: 'another-set' }
  await assert.rejects(combineNxmsShamirMnemonicShares([shares[0], wrongSet], { verifyShare }), /same recovery set/)
  await assert.rejects(combineNxmsShamirMnemonicShares([shares[0]], { verifyShare }), /at least two|threshold/i)
})


test('NXMS-1 enforces 8–30 words for every supported BIP-39 entropy size', async () => {
  const fixtures = [
    entropyToMnemonic('00'.repeat(16)),
    entropyToMnemonic('11'.repeat(20)),
    entropyToMnemonic('22'.repeat(24)),
    entropyToMnemonic('33'.repeat(28)),
    entropyToMnemonic('44'.repeat(32))
  ]
  for (const mnemonic of fixtures) {
    const shares = await splitMnemonicToNxmsShamirShares(mnemonic, { threshold: 3, shares: 5 })
    assert.ok(shares.every((share) => share.shareMetadata.wordCount >= 8 && share.shareMetadata.wordCount <= 30))
  }
  await assert.rejects(
    splitMnemonicToNxmsShamirShares(bip39_12, { threshold: 2, shares: 5 }),
    /only the 2-of-3 and 3-of-5/
  )
})


test('NXMS authentication key is portable only inside a separately encrypted capsule', () => {
  const key = generateShareAuthenticationKey()
  const capsule = createNxmsAuthenticationKeyCapsule(key, passphrase)
  assert.equal(capsule.scheme, 'NOVAX-NXMS-1-AUTH-KEY')
  assert.equal(capsule.cipher, 'WDK-AES-256-GCM-SCRYPT')
  assert.equal(JSON.stringify(capsule).includes(key), false)
  assert.equal(restoreNxmsAuthenticationKeyFromCapsule(capsule, passphrase), key)
  assert.throws(() => restoreNxmsAuthenticationKeyFromCapsule(capsule, 'incorrect-password-123'), /decrypt|authentication|tag/i)
  assert.throws(() => restoreNxmsAuthenticationKeyFromCapsule({ ...capsule, scheme: 'wrong' }, passphrase), /capsule/)
})


test('NXMS five-chain identity manifest is HMAC-bound and rejects altered addresses', () => {
  const key = generateShareAuthenticationKey()
  const record = {
    shareSetId: '0123456789abcdef0123456789abcdef',
    threshold: 3,
    totalShares: 5,
    expectedAddresses: {
      bitcoin: 'tb1qexamplebitcoinaddress000000000000000',
      ethereum: '0x1111111111111111111111111111111111111111',
      bnb: '0x2222222222222222222222222222222222222222',
      tron: 'TExampleTronAddress1234567890123456',
      solana: '11111111111111111111111111111111'
    }
  }
  const auth = createNxmsVaultIdentityAuthenticationRecord(record, key)
  assert.equal(verifyNxmsVaultIdentityAuthenticationRecord(record, auth, key), true)
  assert.equal(verifyNxmsVaultIdentityAuthenticationRecord({
    ...record,
    expectedAddresses: { ...record.expectedAddresses, bitcoin: record.expectedAddresses.bitcoin + 'x' }
  }, auth, key), false)
  assert.throws(() => createNxmsVaultIdentityAuthenticationRecord({
    ...record, expectedAddresses: { ethereum: record.expectedAddresses.ethereum }
  }, key), /five-chain/)
})


test('simulated second-device restore combines threshold shares using only portable encrypted auth capsule', async () => {
  const shares = await splitMnemonicToNxmsShamirShares(bip39_12, { threshold: 3, shares: 5 })
  const originalDeviceKey = generateShareAuthenticationKey()
  const shareAuthRecords = shares.map(share => createNxmsShareAuthenticationRecord(share, originalDeviceKey))
  const expectedAddresses = {
    bitcoin: 'tb1qnovaxoriginaldeviceaddress0000000000000',
    ethereum: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    bnb: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    tron: 'TOriginalDeviceTronAddress123456789012',
    solana: 'OriginalDeviceSolanaAddress111111111111'
  }
  const manifest = {
    shareSetId: shares[0].shareSetId,
    threshold: 3,
    totalShares: 5,
    expectedAddresses
  }
  const identityAuth = createNxmsVaultIdentityAuthenticationRecord(manifest, originalDeviceKey)
  const capsule = createNxmsAuthenticationKeyCapsule(originalDeviceKey, passphrase)

  // Simulate a fresh device: it has no local SecureStore key and imports only
  // the separately encrypted capsule plus three independently collected shares.
  const secondDeviceKey = restoreNxmsAuthenticationKeyFromCapsule(capsule, passphrase)
  assert.equal(secondDeviceKey, originalDeviceKey)
  assert.equal(verifyNxmsVaultIdentityAuthenticationRecord(manifest, identityAuth, secondDeviceKey), true)
  const verifyShare = async (_phrase, record) => verifyNxmsShareAuthenticationRecord(
    record, shareAuthRecords.find(item => item.index === record.index), secondDeviceKey
  )
  const recovered = await combineNxmsShamirMnemonicShares(shares.slice(0, 3), { verifyShare })
  assert.equal(recovered, bip39_12)
  assert.equal(verifyNxmsVaultIdentityAuthenticationRecord({
    ...manifest,
    expectedAddresses: { ...expectedAddresses, tron: expectedAddresses.tron + 'tampered' }
  }, identityAuth, secondDeviceKey), false)
})
