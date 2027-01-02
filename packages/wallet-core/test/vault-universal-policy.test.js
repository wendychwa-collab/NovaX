import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NOVAX_VAULT_POLICY,
  assertVaultThreshold,
  assertVaultRestoreShares,
  assertVaultRecoveryAddressesMatch,
  assertOrdinaryBip39CannotRestoreVault,
  assertVaultSecretExportAllowed,
  assertVaultRecoveryCredential,
  createVaultBackupInstructionSheet
} from '../src/vault-universal-policy.js'

const shares = (k, count=k, identifier=1234) => Array.from({length:count},(_,i)=>({
  scheme:'SLIP-0039',version:1,backupIdentifier:identifier,extendable:false,iterationExponent:1,
  groupIndex:0,groupThreshold:1,groupCount:1,memberIndex:i,memberThreshold:k,shareIndex:i+1,wordCount:33
}))
const fiveAddresses = suffix => ({
  ethereum:`0x${'1'.repeat(38)}${suffix}`,
  bnb:`0x${'2'.repeat(38)}${suffix}`,
  tron:`T${'A'.repeat(33)}${suffix}`,
  bitcoin:`bc1q${'a'.repeat(35)}${suffix}`,
  solana:`So${'1'.repeat(42)}${suffix}`
})

test('new Vault policy is standard SLIP-0039 and excludes legacy formats',()=>{
  assert.equal(NOVAX_VAULT_POLICY.mnemonicScheme,'SLIP-0039')
  assert.equal(NOVAX_VAULT_POLICY.shareWordCount,33)
  assert.equal(NOVAX_VAULT_POLICY.legacyFormatsAcceptedForNewVault,false)
  assert.equal(NOVAX_VAULT_POLICY.ordinaryBip39MayRestoreVault,false)
})

test('approved member profiles include 1/1 and 2/2 without changing group threshold',()=>{
  for(const [k,n] of [[1,1],[2,2],[2,3],[3,3],[3,5],[5,5],[5,8],[8,8]]) {
    assert.deepEqual(assertVaultThreshold(k,n),{threshold:k,totalShares:n})
  }
  for(const [k,n] of [[1,2],[2,4],[4,5],[0,1],[9,9]]) {
    assert.throws(()=>assertVaultThreshold(k,n),/Unsupported/)
  }
  assert.equal(NOVAX_VAULT_POLICY.groupThreshold,1)
  assert.equal(NOVAX_VAULT_POLICY.groupCount,1)
})

test('restore submits exactly k original shares; any valid k-member subset may be selected',()=>{
  assert.equal(assertVaultRestoreShares(shares(2)),true)
  assert.throws(()=>assertVaultRestoreShares(shares(3,2)),/Insufficient/)
  assert.throws(()=>assertVaultRestoreShares(shares(2,3)),/exactly/)
})

test('restore rejects mixed backups, duplicate member indexes and invalid standard group metadata',()=>{
  const mixed=shares(2); mixed[1]={...mixed[1],backupIdentifier:5678}
  assert.throws(()=>assertVaultRestoreShares(mixed),/same original backup/)
  const duplicate=shares(2); duplicate[1]={...duplicate[1],memberIndex:0}
  assert.throws(()=>assertVaultRestoreShares(duplicate),/unique/)
  const invalid=shares(2); invalid[1]={...invalid[1],groupThreshold:2}
  assert.throws(()=>assertVaultRestoreShares(invalid),/same original backup/)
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

test('restore accepts only NovaX-approved Member thresholds and one-group metadata',()=>{
  const unsupported=shares(4); 
  assert.throws(()=>assertVaultRestoreShares(unsupported),/single-group share metadata/)
  const grouped=shares(2); grouped[0]={...grouped[0],groupCount:2}
  assert.throws(()=>assertVaultRestoreShares(grouped),/single-group share metadata/)
  const secondGroup=shares(2); secondGroup[0]={...secondGroup[0],groupIndex:1}
  assert.throws(()=>assertVaultRestoreShares(secondGroup),/single-group share metadata/)
})

test('only the original SLIP-0039 recovery credential is accepted',()=>{
  assert.equal(assertVaultRecoveryCredential('original-slip39-share-mnemonics'),true)
  assert.throws(()=>assertVaultRecoveryCredential('original-vault-share-mnemonics'),/only the original/)
})

test('restore rejects duplicate/out-of-range GF(256) member coordinates',()=>{
  const invalid=shares(2); invalid[1]={...invalid[1],memberIndex:8}
  assert.throws(()=>assertVaultRestoreShares(invalid),/valid and unique/)
})


test('backup instructions preserve the original k-of-n label without changing SLIP-0039',()=>{
  const profiles=[[1,1],[2,2],[2,3],[3,3],[3,5],[5,5],[5,8],[8,8]]
  for(const [k,n] of profiles){
    const sheet=createVaultBackupInstructionSheet(k,n)
    assert.equal(sheet.scheme,'SLIP-0039')
    assert.equal(sheet.label,`${k}-of-${n}`)
    assert.equal(sheet.threshold,k)
    assert.equal(sheet.totalShares,n)
    const identified=createVaultBackupInstructionSheet(k,n,{vaultId:'0123456789abcdef0123456789abcdef',backupIdentifier:1234})
    assert.equal(identified.vaultId,'0123456789abcdef0123456789abcdef')
    assert.equal(identified.backupIdentifier,1234)
    assert.match(identified.plainText,/Vault ID: 0123456789abcdef0123456789abcdef/)
    assert.match(identified.plainText,/SLIP-0039 backup identifier: 1234/)
    assert.equal(sheet.shareWordCount,33)
    assert.equal(sheet.shareLabels.length,n)
    assert.equal(sheet.mnemonicEncodesOriginalN,false)
    assert.equal(sheet.isRecoveryCredential,false)
    assert.match(sheet.plainText,new RegExp(`Recovery configuration: ${k}-of-${n}`))
    assert.match(sheet.plainText,/does not encode the original total number of shares n/)
    assert.match(sheet.plainText,/public metadata, not a mnemonic/)
    assert.ok(sheet.plainText.includes('\n'))
    assert.equal(sheet.plainText.includes('\\n'),false)
    assert.equal(Object.isFrozen(sheet),true)
    assert.equal(Object.isFrozen(sheet.shareLabels),true)
  }
})

test('backup instructions validate optional public Vault identity metadata',()=>{
  assert.throws(()=>createVaultBackupInstructionSheet(2,3,{vaultId:'invalid'}),/Vault ID/)
  assert.throws(()=>createVaultBackupInstructionSheet(2,3,{backupIdentifier:32768}),/backup identifier/)
})

test('backup instructions reject unsupported k-of-n profiles',()=>{
  for(const [k,n] of [[1,2],[2,4],[4,5],[0,1],[9,9]]){
    assert.throws(()=>createVaultBackupInstructionSheet(k,n),/Unsupported/)
  }
})
