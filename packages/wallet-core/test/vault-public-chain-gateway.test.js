import test from 'node:test'
import assert from 'node:assert/strict'
import { assertVaultWdkPublicBuildRequest, assertVaultSignedArtifactForBroadcast, broadcastVaultSignedArtifact } from '../../mobile/src/security/vault-public-chain-gateway.ts'

const base = { network: 'testnet' }
const requests = [
  { ...base, chain: 'ethereum', networkId: 'eip155:11155111', fromAddress: '0x0000000000000000000000000000000000000001', toAddress: '0x0000000000000000000000000000000000000002', valueAtomicUnits: '1' },
  { ...base, chain: 'bnb', networkId: 'eip155:97', fromAddress: '0x0000000000000000000000000000000000000001', toAddress: '0x0000000000000000000000000000000000000002', valueAtomicUnits: '1' },
  { ...base, chain: 'tron', networkId: 'tron:shasta', fromAddress: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8', toAddress: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8', amountSun: '1' },
  { ...base, chain: 'bitcoin', networkId: 'bip122:000000000933ea01ad0ee984209779ba', fromAddress: 'tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', inputs: [{ txid: 'a'.repeat(64), vout: 0, valueSats: '1000', address: 'tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' }], outputs: [{ address: 'tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', valueSats: '900' }], feeRateSatPerVbyte: '1' },
  { ...base, chain: 'solana', networkId: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', fromAddress: '11111111111111111111111111111111', toAddress: '11111111111111111111111111111112', lamports: '1', recentBlockhash: '11111111111111111111111111111111' }
]

test('public WDK transaction request contract validates all five testnet chains', () => {
  for (const request of requests) assert.doesNotThrow(() => assertVaultWdkPublicBuildRequest(request))
})

test('public WDK request rejects secret-bearing or unknown fields', () => {
  assert.throws(() => assertVaultWdkPublicBuildRequest({ ...requests[0], privateKey: 'not-allowed' }), /forbidden or unknown/)
  assert.throws(() => assertVaultWdkPublicBuildRequest({ ...requests[0], mnemonic: 'not-allowed' }), /forbidden or unknown/)
})

test('broadcast accepts only the native-signed public artifact', async () => {
  const artifact = {
    chain: 'ethereum', network: 'testnet', networkId: 'eip155:11155111',
    address: '0x0000000000000000000000000000000000000001',
    transactionDigest: 'a'.repeat(64), shieldReceiptHash: 'b'.repeat(64),
    signedTransactionBase64: 'AQIDBA=='
  }
  assert.doesNotThrow(() => assertVaultSignedArtifactForBroadcast(artifact))
  let received
  const result = await broadcastVaultSignedArtifact({
    async broadcastSignedTransaction(value) { received = value; return { transactionId: '0x' + 'c'.repeat(64) } }
  }, artifact)
  assert.equal(received, artifact)
  assert.deepEqual(result, { chain: 'ethereum', network: 'testnet', networkId: 'eip155:11155111', transactionId: '0x' + 'c'.repeat(64) })
  assert.throws(() => assertVaultSignedArtifactForBroadcast({ ...artifact, seed: 'forbidden' }), /forbidden or unknown/)
})
