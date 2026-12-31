import test from 'node:test'
import assert from 'node:assert/strict'
import Slip39 from 'slip39'
import { entropyToMnemonic } from 'bip39'
import {
  splitMnemonicToSlip39Shares,
  combineSlip39MnemonicShares,
  validateSlip39MnemonicShare
} from '../src/shared-vault-crypto.js'

// Official SLIP-0039 reference vector: 2-of-3, 128-bit secret.
const vectorShares=[
  'shadow pistol academic always adequate wildlife fancy gross oasis cylinder mustang wrist rescue view short owner flip making coding armed',
  'shadow pistol academic acid actress prayer class unknown daughter sweater depict flip twice unkind craft early superior advocate guest smoking'
]

const bip39_12='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const bip39_24='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art'

test('SLIP-0039 shares use standard 20-word mnemonics and reconstruct original 12-word BIP-39 phrase',()=>{
  const shares=splitMnemonicToSlip39Shares(bip39_12,{threshold:3,shares:5})
  assert.equal(shares.length,5)
  for(const share of shares){
    assert.equal(share.scheme,'SLIP-0039')
    assert.equal(share.threshold,3)
    assert.equal(share.totalShares,5)
    assert.equal(share.mnemonic.split(/\s+/).length,20)
    assert.equal(validateSlip39MnemonicShare(share.mnemonic),true)
  }
  assert.equal(combineSlip39MnemonicShares([shares[0],shares[2],shares[4]]),bip39_12)
  assert.equal(combineSlip39MnemonicShares([shares[1],shares[3],shares[4]]),bip39_12)
})

test('SLIP-0039 supports 256-bit BIP-39 entropy and 33-word shares',()=>{
  const shares=splitMnemonicToSlip39Shares(bip39_24,{threshold:3,shares:5})
  assert.equal(shares.length,5)
  assert.ok(shares.every(share=>share.mnemonic.split(/\s+/).length===33))
  assert.equal(combineSlip39MnemonicShares([shares[0],shares[2],shares[4]]),bip39_24)
})

test('SLIP-0039 rejects insufficient, duplicate and invalid-checksum shares',()=>{
  const shares=splitMnemonicToSlip39Shares(bip39_12,{threshold:3,shares:5})
  assert.throws(()=>combineSlip39MnemonicShares(shares.slice(0,2)))
  assert.throws(()=>combineSlip39MnemonicShares([shares[0],shares[0],shares[1]]))
  const damaged=shares[0].mnemonic.split(' ')
  damaged[19]=damaged[19]==='abandon'?'ability':'abandon'
  assert.equal(validateSlip39MnemonicShare(damaged.join(' ')),false)
  assert.throws(()=>combineSlip39MnemonicShares([damaged.join(' '),shares[1].mnemonic,shares[2].mnemonic]))
})

test('SLIP-0039 implementation recovers the official 2-of-3 reference vector',()=>{
  const recovered=Slip39.recoverSecret(vectorShares,'TREZOR')
  const recoveredHex=Array.from(recovered,byte=>byte.toString(16).padStart(2,'0')).join('')
  assert.equal(recoveredHex,'b43ceb7e57a0ea8766221624d01b0864')
  assert.equal(
    combineSlip39MnemonicShares(vectorShares,{passphrase:'TREZOR'}),
    entropyToMnemonic(recoveredHex)
  )
  assert.ok(vectorShares.every(validateSlip39MnemonicShare))
})
