import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign, verify } from 'node:crypto'
import { canonicalReceiptBytes, issueShieldReceipt } from '../src/server/receipt-issuer.js'

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const assessment = {
  status: 'complete', assessmentId: 'assessment-1', chain: 'ethereum', networkId: 'eip155:11155111', account: '0x0000000000000000000000000000000000000001', transactionDigest: 'a'.repeat(64),
  decision: 'allow', severity: 'low', recipientRisk: 'clear', contractStatus: 'not-applicable',
  simulationStatus: 'success', networkStatus: 'verified', policyVersion: 'test-v1'
}
const transaction = {
  nonce: 'one-time-nonce-1', chain: 'ethereum', networkId: 'eip155:11155111',
  account: '0x0000000000000000000000000000000000000001', transactionDigest: 'a'.repeat(64)
}
function deps() {
  const consumed = new Set()
  return {
    signer: { algorithm: 'Ed25519', sign: async ({ message }) => sign(null, message, privateKey) },
    nonceStore: { consume: async nonce => { if (consumed.has(nonce)) return false; consumed.add(nonce); return true } }
  }
}

test('issuer signs the canonical envelope using injected Ed25519 signer capability', async () => {
  const { signer, nonceStore } = deps()
  const receipt = await issueShieldReceipt({
    assessment, transaction, issuer: 'novax-shield-test', keyId: 'test-key-1',
    signer, nonceStore, clock: () => 1_800_000_000_000
  })
  const { signatureBase64, receiptHash, ...fields } = receipt
  const payload = canonicalReceiptBytes(fields)
  assert.equal(verify(null, payload, publicKey, Buffer.from(signatureBase64, 'base64')), true)
  assert.equal(receiptHash.length, 64)
  assert.equal(receipt.expiresAt - receipt.issuedAt, 60_000)
})

test('issuer rejects replay, digest mismatch, and incomplete assessments', async () => {
  const { signer, nonceStore } = deps()
  const args = { assessment, transaction, issuer: 'novax-shield-test', keyId: 'test-key-1', signer, nonceStore }
  await issueShieldReceipt(args)
  await assert.rejects(issueShieldReceipt(args), /nonce_replayed/)
  await assert.rejects(issueShieldReceipt({ ...args, transaction: { ...transaction, nonce: 'nonce-2', transactionDigest: 'b'.repeat(64) } }), /transaction_digest_mismatch/)
  await assert.rejects(issueShieldReceipt({ ...args, assessment: { ...assessment, networkId: 'eip155:1' }, transaction: { ...transaction, nonce: 'nonce-4' } }), /assessment_not_signable/)
})

test('high-risk and block-labelled findings remain signed advisories, not transfer vetoes', async () => {
  const { signer, nonceStore } = deps()
  const riskyAssessment = {
    ...assessment,
    decision: 'block',
    severity: 'critical',
    recipientRisk: 'flagged',
    contractStatus: 'unknown',
    simulationStatus: 'reverted'
  }
  const receipt = await issueShieldReceipt({
    assessment: riskyAssessment,
    transaction: { ...transaction, nonce: 'risk-advisory-nonce' },
    issuer: 'novax-shield-test',
    keyId: 'test-key-1',
    signer,
    nonceStore,
    clock: () => 1_800_000_000_000
  })
  assert.equal(receipt.decision, 'block')
  assert.equal(receipt.severity, 'critical')
  const { signatureBase64, receiptHash, ...fields } = receipt
  assert.equal(verify(null, canonicalReceiptBytes(fields), publicKey, Buffer.from(signatureBase64, 'base64')), true)
  assert.equal(receiptHash.length, 64)
})

test('issuer refuses absent KMS signer and durable replay store', async () => {
  await assert.rejects(issueShieldReceipt({ assessment, transaction, issuer: 'x', keyId: 'k', signer: null, nonceStore: { consume: async () => true } }), /kms_signer_required/)
  await assert.rejects(issueShieldReceipt({ assessment, transaction, issuer: 'x', keyId: 'k', signer: { algorithm: 'Ed25519', sign: async () => new Uint8Array(64) }, nonceStore: null }), /replay_store_required/)
})
