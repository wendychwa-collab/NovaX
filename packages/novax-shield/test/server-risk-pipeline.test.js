import test from 'node:test'
import assert from 'node:assert/strict'
import { assessShieldTransaction, sha256CanonicalPayload } from '../src/server/risk-pipeline.js'

const payload = 'AQIDBA=='
const digest = sha256CanonicalPayload(payload)
const input = { chain: 'ethereum', networkId: 'eip155:11155111', account: '0x0000000000000000000000000000000000000001', canonicalPayloadBase64: payload }
function providers(overrides = {}) {
  return {
    verifyNetwork: async () => ({ status: 'verified', networkId: input.networkId }),
    parseTransaction: async context => ({ chain: input.chain, networkId: input.networkId, transactionDigest: context.transactionDigest, decoded: true, operation: 'ethereum_transfer', to: '0x0000000000000000000000000000000000000002' }),
    assessRecipient: async () => ({ status: 'clear' }),
    resolveContract: async () => ({ status: 'not-applicable' }),
    simulateTransaction: async context => ({ status: 'success', transactionDigest: context.transactionDigest, assessmentId: 'assessment-1', decision: 'allow', severity: 'low', policyVersion: 'test-v1' }),
    ...overrides
  }
}

test('server Shield pipeline hashes exact bytes and returns a digest-bound assessment', async () => {
  const result = await assessShieldTransaction(input, providers())
  assert.equal(result.status, 'complete')
  assert.equal(result.transactionDigest, digest)
  assert.equal(result.decision, 'allow')
  assert.equal(result.networkStatus, 'verified')
})

test('missing provider and mismatched network fail closed', async () => {
  assert.equal((await assessShieldTransaction(input, {})).decision, 'block')
  const mismatch = await assessShieldTransaction(input, providers({
    verifyNetwork: async () => ({ status: 'verified', networkId: 'eip155:1' })
  }))
  assert.equal(mismatch.decision, 'block')
})

test('parser digest mismatch and flagged recipient fail closed', async () => {
  const parseMismatch = await assessShieldTransaction(input, providers({
    parseTransaction: async () => ({ chain: input.chain, networkId: input.networkId, transactionDigest: 'f'.repeat(64), decoded: true, operation: 'ethereum_transfer', to: '0x1' })
  }))
  assert.equal(parseMismatch.decision, 'block')
  const flagged = await assessShieldTransaction(input, providers({
    assessRecipient: async () => ({ status: 'flagged' })
  }))
  assert.equal(flagged.decision, 'block')
})

test('unknown contracts and failed simulations fail closed', async () => {
  const contract = await assessShieldTransaction(input, providers({
    parseTransaction: async context => ({ chain: input.chain, networkId: input.networkId, transactionDigest: context.transactionDigest, decoded: true, operation: 'approval', to: '0x2' }),
    resolveContract: async () => ({ status: 'unknown' })
  }))
  assert.equal(contract.decision, 'block')
  const simulation = await assessShieldTransaction(input, providers({
    simulateTransaction: async () => ({ status: 'reverted', transactionDigest: digest })
  }))
  assert.equal(simulation.decision, 'block')
})

test('malformed payload is rejected before any provider is called', async () => {
  let calls = 0
  await assert.rejects(assessShieldTransaction({ ...input, canonicalPayloadBase64: 'bad' }, providers({
    verifyNetwork: async () => { calls++; return { status: 'verified', networkId: input.networkId } }
  })))
  assert.equal(calls, 0)
})
