import test from 'node:test'
import assert from 'node:assert/strict'
import * as legacy from '../src/shared-vault-crypto.js'

test('all legacy BIP-39 Shamir, password capsule and HMAC recovery entry points fail closed', () => {
  const forbidden = [
    'createNxmsAuthenticationKeyCapsule',
    'restoreNxmsAuthenticationKeyFromCapsule',
    'generateShareAuthenticationKey',
    'createShareAuthenticationRecord',
    'verifyShareAuthenticationRecord',
    'createShareAuthenticator',
    'splitMnemonicToShamirShares',
    'encryptShamirShareRecord',
    'decryptShamirShareRecord',
    'combineShamirMnemonicShares',
    'validateRecoveredBip39Phrase',
    'splitMnemonicToNxmsShamirShares',
    'createNxmsShareAuthenticationRecord',
    'verifyNxmsShareAuthenticationRecord',
    'createNxmsVaultIdentityAuthenticationRecord',
    'verifyNxmsVaultIdentityAuthenticationRecord',
    'combineNxmsShamirMnemonicShares'
  ]
  for (const name of forbidden) {
    assert.throws(() => legacy[name](), /Forbidden legacy Vault operation/)
  }
  assert.equal(legacy.validateShamirMnemonicShare('deadbeef'), false)
})

test('legacy APIs cannot accept ordinary BIP-39 phrases as Vault shares', () => {
  assert.throws(() => legacy.splitMnemonicToShamirShares('abandon '.repeat(11) + 'about'), /ordinary BIP-39/)
  assert.throws(() => legacy.splitMnemonicToNxmsShamirShares('abandon '.repeat(11) + 'about'), /NXMS-1 BIP-39/)
})
