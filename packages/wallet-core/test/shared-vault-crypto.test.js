import test from 'node:test'
import assert from 'node:assert/strict'
import {splitVaultSecret,combineVaultShares,sealVaultShare,openVaultShare} from '../src/shared-vault-crypto.js'

test('splits a wallet secret into Shamir shares and reconstructs at the threshold',()=>{
 const secret=Uint8Array.from({length:32},(_,i)=>(i*7+19)&255)
 const shares=splitVaultSecret(secret,{threshold:3,shares:5})
 assert.equal(shares.length,5)
 assert.deepEqual(combineVaultShares([shares[0],shares[2],shares[4]]),secret)
 assert.deepEqual(combineVaultShares([shares[1],shares[3],shares[4]]),secret)
 assert.throws(()=>combineVaultShares([shares[0],shares[1]]),/Insufficient shares/)
})

test('rejects duplicate, incompatible and malformed shares',()=>{
 const secret=new Uint8Array(32).fill(7),shares=splitVaultSecret(secret,{threshold:2,shares:3})
 assert.throws(()=>combineVaultShares([shares[0],shares[0]]),/Duplicate/)
 assert.throws(()=>combineVaultShares([shares[0],{...shares[1],threshold:3}]),/Incompatible/)
 assert.throws(()=>splitVaultSecret(secret,{threshold:4,shares:3}),/Invalid Shamir/)
 assert.throws(()=>splitVaultSecret(new Uint8Array(8),{threshold:2,shares:3}),/16–128/)
})

test('encrypts each share for device-local custody and authenticates decryption',async()=>{
 const secret=new Uint8Array(32).fill(0x5a),shares=splitVaultSecret(secret,{threshold:2,shares:3})
 const wrappingKey=new Uint8Array(32).fill(0x31)
 const envelope=await sealVaultShare(shares[0],wrappingKey)
 assert.equal(envelope.cipher,'AES-256-GCM')
 const opened=await openVaultShare(envelope,wrappingKey)
 assert.deepEqual(opened,shares[0])
 const wrongKey=new Uint8Array(32).fill(0x32)
 await assert.rejects(openVaultShare(envelope,wrongKey),/unlock failed/)
})
