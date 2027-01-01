import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const vaultRuntimeSource = await readFile(new URL('../src/vault-runtime.js', import.meta.url), 'utf8')

test('Vault signing boundary has no direct BIP39, ordinary runtime, or network imports', () => {
  assert.doesNotMatch(vaultRuntimeSource, /from\s+['"][^'"]*(?:bip39|runtime\.js|axios|fetch|http)['"]/i)
  assert.doesNotMatch(vaultRuntimeSource, /\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/)
  assert.doesNotMatch(vaultRuntimeSource, /\bconsole\.(?:log|info|warn|error)\s*\(/)
})

test('Vault signing boundary is explicitly disabled pending audited signer integration', () => {
  assert.match(vaultRuntimeSource, /NOVAX_VAULT_SIGNING_RELEASE_ENABLED\s*=\s*false/)
  assert.match(vaultRuntimeSource, /release-disabled/)
})
