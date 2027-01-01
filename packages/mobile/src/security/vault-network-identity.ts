import type { VaultChain, VaultNetwork, VaultNetworkId, VaultTransactionPayloadKind } from './vault-native-key-engine.contract'

type SupportedTestNetwork = Readonly<{
  network: VaultNetwork
  networkId: VaultNetworkId
  payloadKind: VaultTransactionPayloadKind
}>

/**
 * Frozen NovaX test-network identities. These are deliberately more specific
 * than the generic testnet/devnet label and must be checked again natively
 * before derivation, review, signing and broadcast.
 */
export const NOVAX_VAULT_TEST_NETWORKS: Readonly<Record<VaultChain, SupportedTestNetwork>> = Object.freeze({
  ethereum: Object.freeze({ network: 'testnet', networkId: 'eip155:11155111', payloadKind: 'evm-transaction' }),
  bnb: Object.freeze({ network: 'testnet', networkId: 'eip155:97', payloadKind: 'evm-transaction' }),
  tron: Object.freeze({ network: 'testnet', networkId: 'tron:shasta', payloadKind: 'tron-transaction' }),
  bitcoin: Object.freeze({ network: 'testnet', networkId: 'bip122:000000000933ea01ad0ee984209779ba', payloadKind: 'bitcoin-psbt' }),
  solana: Object.freeze({ network: 'devnet', networkId: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', payloadKind: 'solana-transaction' })
})

export function assertVaultNetworkIdentity(input: Readonly<{ chain: VaultChain; network: VaultNetwork; networkId: VaultNetworkId }>): void {
  const expected = NOVAX_VAULT_TEST_NETWORKS[input.chain]
  if (input.network !== expected.network || input.networkId !== expected.networkId) {
    throw new Error('NovaX Vault: chain/network identity mismatch; signing is refused')
  }
}

export function assertVaultPayloadNetwork(input: Readonly<{
  chain: VaultChain
  network: VaultNetwork
  networkId: VaultNetworkId
  payloadKind: VaultTransactionPayloadKind
}>): void {
  assertVaultNetworkIdentity(input)
  if (input.payloadKind !== NOVAX_VAULT_TEST_NETWORKS[input.chain].payloadKind) {
    throw new Error('NovaX Vault: transaction payload type does not match the selected chain')
  }
}
