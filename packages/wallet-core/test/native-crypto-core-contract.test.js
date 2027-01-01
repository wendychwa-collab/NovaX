import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const contract = await readFile(new URL('../../mobile/src/security/vault-native-key-engine.contract.ts', import.meta.url), 'utf8')

test('native shared crypto core defines the five chain-specific derivation and signing profiles',()=>{
 const profiles=contract.slice(contract.indexOf('export const NOVAX_VAULT_DERIVATION_PROFILES'),contract.indexOf('/** Public-only native core request contract'))
 for(const token of [
  "ethereum:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:\"m/44'/60'/{accountIndex}'/0/0\",addressEncoding:'eip55',signing:'evm-eip1559-ecdsa'})",
  "bnb:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:\"m/44'/60'/{accountIndex}'/0/0\",addressEncoding:'eip55',signing:'evm-eip1559-ecdsa'})",
  "tron:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:\"m/44'/195'/{accountIndex}'/0/0\",addressEncoding:'tron-base58check',signing:'tron-txid-sha256-ecdsa'})",
  "bitcoin:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:\"m/84'/{coinType}'/{accountIndex}'/0/0\",addressEncoding:'p2wpkh-bech32',signing:'bitcoin-bip143-ecdsa'})",
  "solana:Object.freeze({curve:'ed25519',derivation:'slip10-ed25519',path:\"m/44'/501'/{accountIndex}'/0'\",addressEncoding:'solana-base58',signing:'solana-ed25519'})"
 ]) assert.ok(profiles.includes(token),token)
 assert.equal((profiles.match(/Object\.freeze\(/g)||[]).length,6)
 assert.doesNotMatch(profiles,/independentDomain/)
})

test('Ethereum and BNB Smart Chain deliberately share the EVM coin-type-60 path',()=>{
 const profiles=contract.slice(contract.indexOf('export const NOVAX_VAULT_DERIVATION_PROFILES'),contract.indexOf('/** Public-only native core request contract'))
 const path="m/44'/60'/{accountIndex}'/0/0"
 assert.equal((profiles.match(new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))||[]).length,2)
})

test('native core exposes opaque sessions and public transaction results only',()=>{
 const api=contract.slice(contract.indexOf('export interface NovaXNativeCryptoCore'))
 assert.match(api,/beginWalletBip39Session\(\)/)
 assert.match(api,/beginVaultNxmsV2Session\(\)/)
 assert.match(api,/deriveAddress\(/)
 assert.match(api,/signAuthorizedTransaction\(/)
 assert.doesNotMatch(api,/mnemonic|phrase|shareWords|rootKey|privateKey|seed|password|secret|Uint8Array/)
})

test('native Vault module bridge never returns share words to JavaScript',async()=>{
 const [bridge,kotlin,swift]=await Promise.all([
  readFile(new URL('../../mobile/src/security/vault-native-key-engine.contract.ts',import.meta.url),'utf8'),
  readFile(new URL('../../mobile/modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt',import.meta.url),'utf8'),
  readFile(new URL('../../mobile/modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift',import.meta.url),'utf8')
 ])
 assert.match(bridge,/Public-only acknowledgement returned after native UI/)
 assert.match(bridge,/phrase text never enters JS/)
 for(const source of [kotlin,swift]){
  assert.match(source,/isAvailable/)
  assert.match(source,/unavailable/)
  assert.doesNotMatch(source,/sharePhrase|mnemonic|privateKey|rootKey|seedPhrase/)
 }
})


test('native signing requests correlate each chain with its own payload parser',async()=>{
 const gateway=await readFile(new URL('../../mobile/src/security/vault-public-chain-gateway.ts',import.meta.url),'utf8')
 const request=contract.slice(contract.indexOf('export type VaultTransactionRequest='),contract.indexOf('export type VaultSignedArtifact'))
 assert.match(request,/chain:'ethereum'\|'bnb';payloadKind:'evm-transaction'/)
 assert.match(request,/chain:'tron';payloadKind:'tron-transaction'/)
 assert.match(request,/chain:'bitcoin';payloadKind:'bitcoin-psbt'/)
 assert.match(request,/chain:'solana';payloadKind:'solana-transaction'/)
 assert.doesNotMatch(request,/chain:VaultChain;[\\s\\S]*payloadKind:VaultTransactionPayloadKind/)
 assert.match(gateway,/chain:'ethereum'\|'bnb';payloadKind:'evm-transaction'/)
 assert.match(gateway,/chain:'bitcoin';payloadKind:'bitcoin-psbt'/)
})
