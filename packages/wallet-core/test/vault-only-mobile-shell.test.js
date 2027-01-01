import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(path, import.meta.url), 'utf8')

test('mobile entry point is Vault-only and has no ordinary wallet creation or recovery', async () => {
  const home = await read('../../mobile/app/index.tsx')
  const layout = await read('../../mobile/app/_layout.tsx')
  const webEntry = await read('../../wallet-ui/src/app.js')
  const corePackage = JSON.parse(await read('../package.json'))
  assert.match(home, /from '\.\/vault'/)
  assert.doesNotMatch(home.replace(/\/\*[\s\S]*?\*\//g, ''), /useWalletManager|useWdkApp|generateMnemonic|restoreWallet|mnemonicToSeed|BIP.?39/i)
  assert.doesNotMatch(layout.replace(/\/\*[\s\S]*?\*\//g, ''), /WdkAppProvider|wdkConfigs|wdkBundle|WalletManager/i)
  assert.doesNotMatch(webEntry, /generateRecoveryPhrase|BIP.?39|mnemonic|restoreVault|createVault/i)
  assert.equal(corePackage.exports['./runtime'], undefined)
  assert.equal(corePackage.exports['./bip39-wallet-runtime'], undefined)
  assert.equal(corePackage.dependencies.bip39, undefined)
  assert.equal(corePackage.dependencies['shamir-secret-sharing'], undefined)
})

test('native Vault bridge stays fail-closed on both platforms', async () => {
  const [kotlin, swift, rust, jsShamir] = await Promise.all([
    read('../../mobile/modules/novax-vault-key-engine/android/src/main/java/expo/modules/novaxvaultkeyengine/NovaXVaultKeyEngineModule.kt'),
    read('../../mobile/modules/novax-vault-key-engine/ios/NovaXVaultKeyEngineModule.swift'),
    read('../../../native/novax-crypto-core/src/lib.rs'),
    read('../src/vault-shamir-v2.js')
  ])
  assert.match(kotlin, /Constants\("isAvailable" to false\)/)
  assert.match(swift, /"isAvailable": false/)
  assert.match(rust, /fn nx_core_is_available\(\) -> u8\s*\{\s*0\s*\}/)
  assert.match(rust, /ABI_VERSION: u32 = 3/)
  assert.doesNotMatch(rust, /WalletBip39|nx_wallet_import_bip39/)
  assert.match(rust, /NxStatus::NotImplemented/)
  assert.doesNotMatch(jsShamir, /shamir-secret-sharing/)
  assert.match(jsShamir, /reviewed native Rust engine is not implemented/)
})
