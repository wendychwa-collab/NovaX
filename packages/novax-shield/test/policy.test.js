import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateTransaction, ShieldDecision } from '../src/index.js'

test('blocks null, incomplete and unknown transaction intents', () => {
  assert.equal(evaluateTransaction(null).decision, ShieldDecision.BLOCK)
  assert.equal(evaluateTransaction({ chain: 'ethereum' }).decision, ShieldDecision.BLOCK)
  assert.equal(evaluateTransaction({ chain: 'mystery', operation: 'token_transfer', to: 'x' }).decision, ShieldDecision.BLOCK)
})

test('blocks unknown calldata and unlimited approvals', () => {
  assert.equal(evaluateTransaction({
    chain: 'ethereum', operation: 'ethereum_transfer', to: '0xabc', data: '0xdeadbeef'
  }).reason, 'unparsed_contract_calldata')
  assert.equal(evaluateTransaction({
    chain: 'ethereum', operation: 'approval', to: '0xspender', assetContract: '0xtoken',
    amount: 'unlimited'
  }).reason, 'unlimited_approval_blocked')
})

test('parsed intent still requires explicit user confirmation', () => {
  assert.equal(evaluateTransaction({
    chain: 'ethereum', operation: 'ethereum_transfer', to: '0xrecipient', decoded: true
  }).decision, ShieldDecision.WARN)
})
