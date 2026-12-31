import test from 'node:test'
import assert from 'node:assert/strict'
import { deriveFiveChainAddresses, verifyRecoveredWalletAddresses } from '../src/runtime.js'

const mnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const rpc = {
  ethereum: 'https://ethereum-sepolia-rpc.publicnode.com',
  bnb: 'https://bsc-testnet-rpc.publicnode.com',
  tron: 'https://api.shasta.trongrid.io',
  bitcoin: 'https://bitcoin-testnet.blockstream.info',
  solana: 'https://api.devnet.solana.com'
}

test('WDK deterministically derives the five public addresses from one recovered phrase', async () => {
  const first = await deriveFiveChainAddresses({ mnemonic, rpc, verifyNetworks: false })
  const second = await deriveFiveChainAddresses({ mnemonic, rpc, verifyNetworks: false })
  assert.deepEqual(Object.keys(first).sort(), ['bitcoin', 'bnb', 'ethereum', 'solana', 'tron'])
  for (const chain of Object.keys(first)) {
    assert.equal(typeof first[chain], 'string')
    assert.ok(first[chain].length > 10)
    assert.equal(second[chain], first[chain])
  }
})

test('five-chain recovery verifier requires all original addresses and rejects a mismatch', async () => {
  const expectedAddresses = await deriveFiveChainAddresses({ mnemonic, rpc, verifyNetworks: false })
  const recovered = await verifyRecoveredWalletAddresses({
    mnemonic, rpc, expectedAddresses, verifyNetworks: false
  })
  assert.deepEqual(recovered, expectedAddresses)
  await assert.rejects(verifyRecoveredWalletAddresses({
    mnemonic,
    rpc,
    expectedAddresses: { ...expectedAddresses, bitcoin: expectedAddresses.bitcoin + 'x' },
    verifyNetworks: false
  }), /does not match/)
  await assert.rejects(verifyRecoveredWalletAddresses({
    mnemonic, rpc, expectedAddresses: { ethereum: expectedAddresses.ethereum }, verifyNetworks: false
  }), /All five/)
})
