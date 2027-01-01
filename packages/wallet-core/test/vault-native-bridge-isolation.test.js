import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const root = new URL('../../mobile/', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')

test('Vault bridge contract exposes only ceremony metadata and public transaction data', async () => {
  const contract = await read('src/security/vault-native-key-engine.contract.ts')
  const api = contract.slice(contract.indexOf('export interface NativeVaultKeyEngine'))
  assert.match(api, /beginCreateShares\(input:Readonly<\{threshold:number;totalShares:number\}>\)/)
  assert.match(api, /getNextShare\(input:Readonly<\{sessionId:string\}>\)/)
  assert.match(api, /beginRestoreFromOriginalShares\(\)/)
  assert.match(api, /deriveAddress\(input:Readonly<\{sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;accountIndex:number\}>\)/)
  assert.match(api, /authorizeAndSignTransaction\(input:VaultTransactionRequest\)/)
  assert.doesNotMatch(api, /mnemonic|phrase|shareWords|rootKey|privateKey|seed|password|secret/i)
  const transaction = contract.slice(contract.indexOf('export type VaultTransactionRequest'), contract.indexOf('export type VaultSignedArtifact'))
  assert.match(transaction, /unsignedPayloadBase64:string/)
  assert.match(transaction, /shieldReceiptBase64:string/)
  assert.doesNotMatch(transaction, /mnemonic|phrase|shareWords|rootKey|privateKey|seed|password|secret/i)
})

test('Android and iOS native bridge implementations remain fail-closed and have no secret ingress', async () => {
  const [kotlin, swift] = await Promise.all([
    read('modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt'),
    read('modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift')
  ])
  for (const source of [kotlin, swift]) {
    assert.match(source, /isAvailable[" ]*(?::|to)\s*false/)
    assert.match(source, /beginCreateShares/)
    assert.match(source, /beginRestoreFromOriginalShares/)
    assert.match(source, /deriveAddress/)
    assert.match(source, /authorizeAndSignTransaction/)
    assert.match(source, /dispose/)
    assert.match(source, /unavailable/)
    assert.doesNotMatch(source, /BIP39|Mnemonic|Shamir|Keychain|EncryptedSharedPreferences|SharedPreferences|UserDefaults|AsyncStorage/)
  }
  assert.match(kotlin, /throw unavailable\(\)/)
  assert.match(swift, /throw self\.unavailable\(\)/)
})

test('Vault JS wrapper refuses any native module that does not explicitly advertise availability', async () => {
  const wrapper = await read('src/security/vault-native-engine.ts')
  assert.match(wrapper, /module\.isAvailable !== true/)
  assert.match(wrapper, /native Vault key engine is unavailable; Vault remains disabled/)
  assert.doesNotMatch(wrapper, /createVaultSigningRuntime|generateRecoveryPhrase|derivePrivateKey/)
})


test('Rust shared-core ABI remains fail-closed and keeps secret inputs behind native FFI',async()=>{
 const [rust,header]=await Promise.all([
  readFile(new URL('../../../native/novax-crypto-core/src/lib.rs',import.meta.url),'utf8'),
  readFile(new URL('../../../native/novax-crypto-core/include/novax_crypto_core.h',import.meta.url),'utf8')
 ])
 assert.match(rust,/#!\[forbid\(unsafe_code\)\]/)
 assert.match(rust,/nx_core_is_available\(\)[\s\S]*?\{\s*0\s*\}/)
 assert.match(rust,/NxRootDomain::WalletBip39/)
 assert.match(rust,/NxRootDomain::VaultNxmsV2/)
 assert.match(rust,/NxStatus::NotImplemented/)
 assert.match(header,/NX_ROOT_DOMAIN_WALLET_BIP39/)
 assert.match(header,/NX_ROOT_DOMAIN_VAULT_NXMS_V2/)
 assert.match(header,/nx_vault_restore_original_nxms_v2/)
 assert.match(header,/nx_sign_authorized_transaction/)
})
