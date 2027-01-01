import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NOVAX_VAULT_POLICY,
  assertVaultThreshold,
  assertVaultRestoreShares,
  assertVaultRecoveryAddressesMatch,
  assertOrdinaryBip39CannotRestoreVault,
  assertVaultSecretExportAllowed,
  assertVaultRecoveryCredential
} from '../src/vault-universal-policy.js'

const shares = (k,n,count=k) => Array.from({length:count},(_,i)=>({
  scheme:'NOVAX-NXMS-2',version:2,shareSetId:'a'.repeat(32),
  shareIndex:i+1,threshold:k,totalShares:n
}))
const fiveAddresses = suffix => ({
  ethereum:`0x${'1'.repeat(38)}${suffix}`,
  bnb:`0x${'2'.repeat(38)}${suffix}`,
  tron:`T${'A'.repeat(33)}${suffix}`,
  bitcoin:`bc1q${'a'.repeat(35)}${suffix}`,
  solana:`So${'1'.repeat(42)}${suffix}`
})

test('universal Vault policy prohibits ordinary BIP39 and alternate recovery',()=>{
  assert.equal(NOVAX_VAULT_POLICY.ordinaryBip39MayRestoreVault,false)
  assert.equal(NOVAX_VAULT_POLICY.alternateRecoveryCredentialsAllowed,false)
  assert.throws(()=>assertOrdinaryBip39CannotRestoreVault(),/Forbidden/)
  assert.throws(()=>assertVaultRecoveryCredential('bip39'),/only the original Vault/)
  assert.throws(()=>assertVaultRecoveryCredential('hmac-capsule'),/only the original Vault/)
  assert.equal(assertVaultRecoveryCredential('original-vault-share-mnemonics'),true)
})

test('all k-of-n profiles use their own original threshold',()=>{
  for(const [k,n] of [[2,3],[3,5],[4,7],[5,9]]) {
    assert.deepEqual(assertVaultThreshold(k,n),{threshold:k,totalShares:n})
    assert.equal(assertVaultRestoreShares(shares(k,n)),true)
    assert.throws(()=>assertVaultRestoreShares(shares(k,n,k-1)),/Insufficient/)
  }
})

test('restore rejects mixed sets, duplicate indexes and profile substitution',()=>{
  const mixed=shares(3,5); mixed[2]={...mixed[2],shareSetId:'b'.repeat(32)}
  assert.throws(()=>assertVaultRestoreShares(mixed),/same original Vault/)
  const duplicate=shares(2,3); duplicate[1]={...duplicate[1],shareIndex:1}
  assert.throws(()=>assertVaultRestoreShares(duplicate),/unique/)
  const altered=shares(2,3); altered[1]={...altered[1],threshold:3}
  assert.throws(()=>assertVaultRestoreShares(altered),/same original Vault/)
})

test('recovery requires all five chain addresses to match the original Vault identity',()=>{
  const original=fiveAddresses('0')
  assert.equal(NOVAX_VAULT_POLICY.addressEqualityRequiredForRecovery,true)
  assert.deepEqual(NOVAX_VAULT_POLICY.recoveryAddressChains,['ethereum','bnb','tron','bitcoin','solana'])
  assert.equal(assertVaultRecoveryAddressesMatch(original,{...original}),true)
  for(const chain of NOVAX_VAULT_POLICY.recoveryAddressChains){
    const changed={...original,[chain]:`${original[chain]}x`}
    assert.throws(()=>assertVaultRecoveryAddressesMatch(original,changed),new RegExp(chain))
  }
  const missing={...original}; delete missing.solana
  assert.throws(()=>assertVaultRecoveryAddressesMatch(original,missing),/Missing solana/)
})

test('Vault secret export is blocked after backup and never exposes root secrets',()=>{
  assert.throws(()=>assertVaultSecretExportAllowed({backupComplete:true}),/cannot be exported/)
  assert.throws(()=>assertVaultSecretExportAllowed({backupComplete:false}),/never exportable/)
})

test('restore rejects share coordinates outside GF(256)',()=>{
  const invalid=shares(2,3); invalid[1]={...invalid[1],shareIndex:256}
  assert.throws(()=>assertVaultRestoreShares(invalid),/valid and unique/)
})
