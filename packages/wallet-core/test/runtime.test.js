import test from 'node:test'
import assert from 'node:assert/strict'
import { createNovaXRuntime, ShieldConfirmationRequiredError } from '../src/runtime.js'

const TEST_MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const RPC = {
  ethereum: 'https://ethereum-sepolia-rpc.publicnode.com',
  bnb: 'https://bsc-testnet-rpc.publicnode.com',
  tron: 'https://api.shasta.trongrid.io',
  bitcoin: 'https://bitcoin-testnet.blockstream.info',
  solana: 'https://api.devnet.solana.com'
}

test('derives and validates an address on all five WDK testnet managers', async () => {
  const runtime = await createNovaXRuntime({
    mnemonic: TEST_MNEMONIC, rpc: RPC, confirmTransaction: async () => false, verifyNetworks: false
  })
  try {
    assert.deepEqual(runtime.configuredChains, ['ethereum', 'bnb', 'tron', 'bitcoin', 'solana'])
    const addresses = {}
    for (const chain of runtime.configuredChains) {
      addresses[chain] = await runtime.getAddress(chain)
      assert.equal(typeof addresses[chain], 'string')
      assert.ok(addresses[chain].length > 20)
    }
    assert.match(addresses.ethereum, /^0x[0-9a-fA-F]{40}$/)
    assert.match(addresses.bnb, /^0x[0-9a-fA-F]{40}$/)
    assert.match(addresses.tron, /^T[1-9A-HJ-NP-Za-km-z]{33}$/)
    assert.match(addresses.bitcoin, /^tb1[ac-hj-np-z02-9]{20,}$/)
    assert.match(addresses.solana, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
    assert.equal(addresses.ethereum, addresses.bnb, 'same EVM derivation path should yield the same address')
  } finally {
    runtime.dispose()
  }
})

test('rejects a mainnet or insecure endpoint configuration', async () => {
  await assert.rejects(createNovaXRuntime({
    mnemonic: TEST_MNEMONIC,
    rpc: { ...RPC, bnb: 'http://insecure.invalid' },
    confirmTransaction: async () => true,
    verifyNetworks: false
  }), /HTTPS testnet RPC/)
  await assert.rejects(createNovaXRuntime({
    mnemonic: TEST_MNEMONIC,
    rpc: { ...RPC, bitcoin: 'https://bitcoin-mainnet.blockstream.info' },
    confirmTransaction: async () => true,
    verifyNetworks: false
  }), /Bitcoin must use testnet Electrum/)
})

test('does not expose signing unless Shield confirmation is explicitly granted', async () => {
  const runtime = await createNovaXRuntime({ mnemonic: TEST_MNEMONIC, rpc: RPC, verifyNetworks: false })
  try {
    const account = await runtime.getAccount('ethereum')
    await assert.rejects(
      account.sendTransaction({ to: '0x0000000000000000000000000000000000000001', value: 1n }),
      error => error instanceof ShieldConfirmationRequiredError && error.reason === 'confirmation_ui_not_connected'
    )
  } finally {
    runtime.dispose()
  }
})
