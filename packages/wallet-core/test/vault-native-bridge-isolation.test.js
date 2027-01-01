import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const root = new URL('../../mobile/', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')

test('Vault bridge contract exposes only ceremony metadata and public transaction data', async () => {
  const contract = await read('src/security/vault-native-key-engine.contract.ts')
  const api = contract.slice(contract.indexOf('export interface NativeVaultKeyEngine'), contract.indexOf('/** Versioned chain profiles'))
  for (const method of ['beginCreateShares(', 'getNextShare(', 'beginRestoreFromOriginalShares(', 'deriveAddress(', 'authorizeAndSignTransaction(', 'dispose(']) assert.ok(api.includes(method), `missing public native method ${method}`)
  assert.doesNotMatch(api, /mnemonic|phrase|shareWords|rootKey|privateKey|seed|password|secret|Uint8Array/i)
  const transaction = contract.slice(contract.indexOf('type VaultTransactionRequestBase'), contract.indexOf('export type VaultSignedArtifact'))
  assert.ok(transaction.includes('unsignedPayloadBase64:string'))
  assert.ok(transaction.includes('shieldReceiptBase64:string'))
  assert.doesNotMatch(transaction, /mnemonic|phrase|shareWords|rootKey|privateKey|seed|password|secret|Uint8Array/i)
})

test('Android and iOS native bridge implementations remain fail-closed and have no secret ingress', async () => {
  const [kotlin, swift] = await Promise.all([
    read('modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt'),
    read('modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift')
  ])
  for (const source of [kotlin, swift]) {
    assert.ok(source.includes('isAvailable'))
    assert.match(source, /isAvailable[" ]*(?::|to)\s*false/)
    for (const method of ['beginCreateShares', 'beginRestoreFromOriginalShares', 'deriveAddress', 'authorizeAndSignTransaction', 'dispose', 'unavailable']) assert.ok(source.includes(method))
    assert.doesNotMatch(source, /BIP39|Mnemonic|Shamir|Keychain|EncryptedSharedPreferences|SharedPreferences|UserDefaults|AsyncStorage/)
  }
  assert.ok(kotlin.includes('throw unavailable()'))
  assert.ok(swift.includes('throw self.unavailable()'))
})

test('Vault JS wrapper refuses any native module that does not explicitly advertise availability', async () => {
  const wrapper = await read('src/security/vault-native-engine.ts')
  assert.ok(wrapper.includes('module.isAvailable !== true'))
  assert.ok(wrapper.includes('native Vault key engine is unavailable; Vault remains disabled'))
  assert.doesNotMatch(wrapper, /createVaultSigningRuntime|generateRecoveryPhrase|derivePrivateKey/)
})

test('Rust shared-core ABI remains fail-closed and uses integer-validated FFI chain IDs', async () => {
  const [rust, header, wrapper] = await Promise.all([
    readFile(new URL('../../../native/novax-crypto-core/src/lib.rs', import.meta.url), 'utf8'),
    readFile(new URL('../../../native/novax-crypto-core/include/novax_crypto_core.h', import.meta.url), 'utf8'),
    read('src/security/vault-native-engine.ts')
  ])
  assert.ok(rust.includes('#![deny(unsafe_op_in_unsafe_fn)]'))
  assert.ok(rust.includes('nx_core_is_available()'))
  assert.doesNotMatch(rust, /WalletBip39/)
  assert.match(rust, /nx_vault_create_shamir_v2/)
  assert.match(rust, /nx_vault_restore_original_nxms_v2/)
  assert.ok(rust.includes('NxStatus::NotImplemented'))
  assert.ok(rust.includes('chain: u32'))
  assert.ok(rust.includes('impl TryFrom<u32> for NxChain'))
  assert.ok(rust.includes('InvalidArgument'))
  assert.ok(header.includes('uint32_t chain'))
  assert.ok(!header.includes('nx_chain chain'))
  assert.doesNotMatch(header, /NX_ROOT_DOMAIN_WALLET_BIP39|NX_ROOT_DOMAIN_VAULT_NXMS_V2/)
  assert.ok(header.includes('nx_vault_restore_original_nxms_v2'))
  assert.ok(header.includes('nx_sign_authorized_transaction'))
  assert.ok(wrapper.includes('d.shareIndex>255'))
  assert.ok(wrapper.includes('coordinates.some(x=>!Number.isSafeInteger(x)||x<1||x>255)'))
  assert.ok(wrapper.includes('new Set(coordinates).size!==totalShares'))
})
