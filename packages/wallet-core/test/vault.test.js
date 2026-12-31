import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'

if (!globalThis.crypto) globalThis.crypto = webcrypto
import {createVault,unlockVault,generateRecoveryPhrase,isValidRecoveryPhrase} from '../src/vault.js'
const phrase='abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const password='test-only-password-123'
test('generates a valid 12-word recovery phrase',()=>{const p=generateRecoveryPhrase();assert.equal(p.split(' ').length,12);assert.equal(isValidRecoveryPhrase(p),true)})
test('encrypts and recovers a valid phrase',async()=>{const v=await createVault(phrase,password);assert.equal(JSON.stringify(v).includes(phrase),false);assert.equal(await unlockVault(v,password),phrase)})
test('rejects wrong passwords and tampered ciphertext',async()=>{const v=await createVault(phrase,password);await assert.rejects(unlockVault(v,'wrong-password-123'),/wrong password or damaged data/);const bad={...v,ciphertext:v.ciphertext.slice(0,-2)+'00'};await assert.rejects(unlockVault(bad,password),/wrong password or damaged data/)})
test('rejects weak passwords and invalid phrases',async()=>{await assert.rejects(createVault(phrase,'short'),/at least 10 characters/);await assert.rejects(createVault('not a mnemonic',password),/valid BIP-39/)})
