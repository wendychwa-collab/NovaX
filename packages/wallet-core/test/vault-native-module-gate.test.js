import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const root=new URL('../../mobile/modules/novax-vault-key-engine/',import.meta.url)
const [android,ios,config,wrapper,contract]=await Promise.all([
 readFile(new URL('android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt',root),'utf8'),
 readFile(new URL('ios/NovaXVaultKeyEngineModule.swift',root),'utf8'),
 readFile(new URL('expo-module.config.json',root),'utf8'),
 readFile(new URL('../../mobile/src/security/vault-native-engine.ts',import.meta.url),'utf8'),
 readFile(new URL('../../mobile/src/security/vault-native-key-engine.contract.ts',import.meta.url),'utf8')
])
test('Android and iOS native Vault modules are registered',()=>{
 assert.match(config,/NovaXVaultKeyEngineModule/)
 assert.match(android,/Name\("NovaXVaultKeyEngine"\)/)
 assert.match(ios,/Name\("NovaXVaultKeyEngine"\)/)
})
test('native Vault module stays unavailable and every secret operation fails closed',()=>{
 assert.match(android,/Constants\("isAvailable" to false\)/)
 assert.match(ios,/Constants\(\["isAvailable": false\]\)/)
 for(const method of ['beginCreateShares','getNextShare','finalizeCreateShares','beginRestoreFromOriginalShares','deriveAddress','authorizeAndSignTransaction','dispose']){
  assert.match(android,new RegExp('AsyncFunction\\("' + method + '"\\)'))
  assert.match(ios,new RegExp('AsyncFunction\\("' + method + '"\\)'))
 }
 assert.match(android,/throw unavailable\(\)/)
 assert.match(ios,/throw self\.unavailable\(\)/)
})
test('mobile native boundary has no JavaScript secret fallback or phrase-bearing bridge fields',()=>{
 assert.match(wrapper,/requireNativeModule<NativeModuleShape>\('NovaXVaultKeyEngine'\)/)
 assert.match(wrapper,/module\.isAvailable !== true/)
 assert.doesNotMatch(wrapper,/NativeModules\.|privateKey|mnemonic|bip39|signMessage/i)
 assert.doesNotMatch(contract,/phrase\s*:/)
 assert.doesNotMatch(contract,/root\s*:\s*Uint8Array/)
 assert.match(contract,/beginRestoreFromOriginalShares/)
})
