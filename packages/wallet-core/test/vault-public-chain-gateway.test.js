import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../../mobile/src/security/vault-public-chain-gateway.ts', import.meta.url), 'utf8')

test('public WDK transaction contract enumerates all five chain-specific payloads', () => {
  for (const token of [
    "chain:'ethereum'|'bnb'",
    "chain:'tron'",
    "chain:'bitcoin'",
    "chain:'solana'",
    'assertVaultWdkPublicBuildRequest',
    'assertVaultSignedArtifactForBroadcast',
    'broadcastVaultSignedArtifact'
  ]) assert.ok(source.includes(token), token)
})

test('public WDK boundary explicitly rejects secret-bearing request keys', () => {
  assert.match(source, /private\.?key\|secret\|seed\|mnemonic\|share\|root\|derivation\|password\|authorization\|signer\|credential/i)
  assert.match(source, /forbidden or unknown/)
  assert.match(source, /public-chain broadcast adapter is unavailable/)
})

test('WDK broadcast is restricted to the native-signed artifact and returns public receipt metadata', () => {
  const broadcast = source.slice(source.indexOf('export async function broadcastVaultSignedArtifact'))
  assert.match(broadcast, /assertVaultSignedArtifactForBroadcast\(artifact\)/)
  assert.match(broadcast, /gateway\.broadcastSignedTransaction\(artifact\)/)
  assert.doesNotMatch(broadcast, /mnemonic|privateKey|rootKey|seed/)
})
