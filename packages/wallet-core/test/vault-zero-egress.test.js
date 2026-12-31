import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const sources = [
  ['Vault runtime', new URL('../src/vault-runtime.js', import.meta.url)],
  ['Shamir adapter', new URL('../src/vault-shamir-v2.js', import.meta.url)],
  ['NXMS codec', new URL('../src/nxms-2.js', import.meta.url)],
  ['Vault root', new URL('../src/vault-root-v2.js', import.meta.url)],
  ['mobile creation flow', new URL('../../mobile/src/security/VaultV2CreateFlow.tsx', import.meta.url)],
  ['mobile restore flow', new URL('../../mobile/src/security/VaultV2RestoreFlow.tsx', import.meta.url)],
  ['mobile share flow', new URL('../../mobile/src/security/VaultShareFlow.tsx', import.meta.url)],
  ['local lock marker', new URL('../../mobile/src/security/vault-mnemonic-lock.ts', import.meta.url)]
]

const loaded = await Promise.all(sources.map(async ([name, url]) => [name, await readFile(url, 'utf8')]))

test('Vault secret-handling modules do not directly log or attach telemetry/crash SDKs', () => {
  for (const [name, source] of loaded) {
    assert.doesNotMatch(source, /\bconsole\.(?:log|info|warn|error|debug)\s*\(/, name + ' must not log secret material')
    assert.doesNotMatch(source, /from\s+['"][^'"]*(?:analytics|telemetry|sentry|crashlytics|bugsnag|datadog)['"]/i, name + ' must not directly import telemetry/crash SDKs')
  }
})

test('Vault network connectivity is not globally disabled by secret-handling modules', () => {
  const policy = loaded.find(([name]) => name === 'Vault runtime')[1]
  assert.doesNotMatch(policy, /globalThis\.fetch\s*=|XMLHttpRequest\s*=|WebSocket\s*=/, 'Vault must not globally disable network APIs')
})

test('Vault implementation does not import ordinary wallet runtime or BIP-39', () => {
  for (const [name, source] of loaded) {
    assert.doesNotMatch(source, /from\s+['"][^'"]*(?:bip39|runtime\.js)['"]/i, name + ' must remain isolated from BIP-39 runtime')
  }
})

test('Vault secure storage module only stores the non-secret local lock marker', () => {
  const lock = loaded.find(([name]) => name === 'local lock marker')[1]
  assert.match(lock, /LOCKED_STATE\s*=\s*'locked'/)
  assert.match(lock, /setItemAsync\(lockKey\(input\.shareSetId\), LOCKED_STATE/)
  assert.doesNotMatch(lock, /setItemAsync\([^,]+,\s*(?:input\.|.*phrase|.*root|.*secret)/i)
})

test('Vault share ceremony enforces three forward-only warning stages', () => {
  const flow = loaded.find(([name]) => name === 'mobile share flow')[1]
  assert.match(flow, /BackHandler\.addEventListener\('hardwareBackPress'/)
  assert.match(flow, /Vault 助記詞不可匯出/)
  assert.match(flow, /第一頁：不可逆安全確認/)
  assert.match(flow, /第二頁：短暫顯示與獨立抄錄/)
  assert.match(flow, /第三頁：最終確認（不可返回）/)
  assert.match(flow, /不可匯出、複製或透過雲端同步/)
})
