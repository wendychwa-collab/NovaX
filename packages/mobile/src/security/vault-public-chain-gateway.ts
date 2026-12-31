import type { VaultChain, VaultNetwork, VaultNetworkId, VaultSignedArtifact } from './vault-native-key-engine.contract'

/**
 * Public-data-only WDK boundary for NovaX Vault.
 *
 * Implementations may wrap WDK providers and transaction builders, but must
 * never accept root material, mnemonics, shares, private keys, seeds,
 * derivation intermediates, password input or signing authorization tokens.
 * This interface deliberately has no signer/key import method.
 */
export type VaultPublicAccount = Readonly<{
  chain: VaultChain
  network: VaultNetwork
  networkId: VaultNetworkId
  address: string
}>

export type VaultUnsignedTransaction = Readonly<{
  chain: VaultChain
  network: VaultNetwork
  networkId: VaultNetworkId
  payloadKind: 'evm-transaction' | 'tron-transaction' | 'bitcoin-psbt' | 'solana-transaction'
  unsignedPayloadBase64: string
}>

export interface VaultPublicChainGateway {
  getBalance(account: VaultPublicAccount): Promise<Readonly<{ atomicUnits: string; assetSymbol: string }>>
  estimateFee(transaction: VaultUnsignedTransaction): Promise<Readonly<{ feeAtomicUnits: string; assetSymbol: string }>>
  buildUnsignedTransaction(input: Readonly<Record<string, string>> & Readonly<{ chain: VaultChain; network: VaultNetwork; networkId: VaultNetworkId }>): Promise<VaultUnsignedTransaction>
  /** Broadcast only the already-signed artifact returned by native engine. */
  broadcastSignedTransaction(artifact: VaultSignedArtifact): Promise<Readonly<{ transactionId: string }>>
}

/** Runtime allow-list for values that may be handed to the WDK/public gateway. */
export const NOVAX_VAULT_WDK_PUBLIC_DATA_ONLY = Object.freeze({
  allowed: Object.freeze([
    'public-address',
    'public-balance-query',
    'fee-estimate-request',
    'unsigned-transaction-payload',
    'user-authorized-signed-transaction-artifact'
  ]),
  forbidden: Object.freeze([
    'vault-root',
    'share-mnemonic',
    'share-bytes',
    'seed',
    'private-key',
    'derivation-intermediate',
    'transaction-password',
    'signing-authorization-token'
  ])
})
