import test from 'node:test'
import assert from 'node:assert/strict'
import { NOVAX_CHAINS, selectDashboardChain, evaluateShieldDemo } from '../src/security/dashboardModel.js'

test('dashboard exposes exactly the five approved networks and their test environments', () => {
  assert.deepEqual(NOVAX_CHAINS.map(chain => chain.id), ['ethereum', 'bnb', 'tron', 'bitcoin', 'solana'])
  assert.deepEqual(NOVAX_CHAINS.map(chain => chain.network), ['Sepolia Testnet', 'BSC Testnet', 'Shasta Testnet', 'Bitcoin Testnet', 'Devnet'])
})

test('dashboard chain selection accepts each supported chain and rejects unknown networks', () => {
  for (const chain of NOVAX_CHAINS) assert.equal(selectDashboardChain(chain.id), chain.id)
  assert.throws(() => selectDashboardChain('mainnet-unknown'), /Unsupported NovaX chain/)
})

test('Shield demo returns advisory-only results for all five chain samples', () => {
  for (const chain of NOVAX_CHAINS) {
    const result = evaluateShieldDemo(chain.id)
    assert.equal(result.decision, 'warn')
    assert.equal(result.blocking, false)
  }
})

test('Shield demo rejects unknown chains instead of fabricating a scan', () => {
  assert.throws(() => evaluateShieldDemo('unknown'), /Unsupported NovaX chain/)
})
