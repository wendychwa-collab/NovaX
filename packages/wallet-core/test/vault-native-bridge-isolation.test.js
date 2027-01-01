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
  assert.match(transaction, /unsignedPayloadBase64:string/)
  assert.match(transaction, /shieldReceiptBase64:string/)
  assert.doesNotMatch(transaction, /mnemonic|phrase|shareWords|rootKey|privateKey|seed|password|secret|Uint8Array/i)
})

test('Android and iOS native bridge implementations remain fail-closed and have no secret ingress', async () => {
  const [kotlin, swift] = await Promise.all([
    read('modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt'),
    read('modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift')
  ])
  for (const source of [kotlin, swift]) {
    assert.match(source, /isAvailable[" ]*(?::|to)\\s*false/)
    assert.match(source, /beginCreateShares/)
    assert.match(source, /beginRestoreFromOriginalShares/)
    assert.match(source, /deriveAddress/)
    assert.match(source, /authorizeAndSignTransaction/)
    assert.match(source, /dispose/)
    assert.match(source, /unavailable/)
    assert.doesNotMatch(source, /BIP39|Mnemonic|Shamir|Keychain|EncryptedSharedPreferences|SharedPreferences|UserDefaults|AsyncStorage/)
  }
  assert.match(kotlin, /throw unavailable\\(\\)/)
  assert.match(swift, /throw self\\.unavailable\\(\\)/)
})

test('Vault JS wrapper refuses any native module that does not explicitly advertise availability', async () => {
  const wrapper = await read('src/security/vault-native-engine.ts')
  assert.match(wrapper, /module\\.isAvailable !== true/)
  assert.match(wrapper, /native Vault key engine is unavailable; Vault remains disabled/)
  assert.doesNotMatch(wrapper, /createVaultSigningRuntime|generateRecoveryPhrase|derivePrivateKey/)
})

test('Rust shared-core ABI remains fail-closed and uses integer-validated FFI chain IDs', async () => {
  const [rust, header, wrapper] = await Promise.all([
    readFile(new URL('../../../native/novax-crypto-core/src/lib.rs', import.meta.url), 'utf8'),
    readFile(new URL('../../../native/novax-crypto-core/include/novax_crypto_core.h', import.meta.url), 'utf8'),
    read('src/security/vault-native-engine.ts')
  ])
  assert.match(rust, /#!\\[deny\\(unsafe_op_in_unsafe_fn\\)\\]/)
  assert.match(rust, /nx_core_is_available\\(\\)[\\s\\S]*?\\{\\s*0\\s*\\}/)
  assert.match(rust, /NxRootDomain::WalletBip39/)
  assert.match(rust, /NxRootDomain::VaultNxmsV2/)
  assert.match(rust, /NxStatus::NotImplemented/)
  assert.match(rust, /_chain: u32/)
  assert.match(rust, /impl TryFrom<u32> for NxChain/)
  assert.match(rust, /InvalidArgument/)
  assert.match(header, /uint32_t chain/)
  assert.doesNotMatch(header, /nx_chain chain/)
  assert.match(header, /NX_ROOT_DOMAIN_WALLET_BIP39/)
  assert.match(header, /NX_ROOT_DOMAIN_VAULT_NXMS_V2/)
  assert.match(header, /nx_vault_restore_original_nxms_v2/)
  assert.match(header, /nx_sign_authorized_transaction/)
  assert.match(wrapper, /shareIndex<1\\|\\|d\\.shareIndex>255/)
  assert.match(wrapper, /confirmedShareIndexes\\.some\\(i=>!Number\\.isSafeInteger\\(i\\)\\|\\|i<1\\|\\|i>255\\)/)
  assert.match(wrapper, /new Set\\(confirmedShareIndexes\\)\\.size!==totalShares/)
})

