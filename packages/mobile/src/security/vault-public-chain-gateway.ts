import type { VaultChain, VaultNetwork, VaultNetworkId, VaultSignedArtifact } from './vault-native-key-engine.contract'
import { assertVaultNetworkIdentity } from './vault-network-identity'

/**
 * Public-data-only WDK boundary for NovaX Vault.
 *
 * The build request is deliberately a closed discriminated union, not
 * Record<string, string>. Unknown fields are rejected at runtime so a caller
 * cannot smuggle a private key, seed, share, root or derivation value through
 * an otherwise structurally compatible object.
 */
type BuildBase = Readonly<{
  network: VaultNetwork
  networkId: VaultNetworkId
  fromAddress: string
}>

export type VaultUnsignedTransactionBuildRequest =
  | (BuildBase & Readonly<{
      chain: 'ethereum' | 'bnb'
      toAddress: string
      valueAtomicUnits: string
      dataHex?: string
    }>)
  | (BuildBase & Readonly<{
      chain: 'tron'
      toAddress: string
      amountSun: string
      memo?: string
    }>)
  | (BuildBase & Readonly<{
      chain: 'bitcoin'
      inputs: readonly Readonly<{ txid: string; vout: number; valueSats: string; address: string }>[]
      outputs: readonly Readonly<{ address: string; valueSats: string }>[]
      feeRateSatPerVbyte: string
      changeAddress?: string
    }>)
  | (BuildBase & Readonly<{
      chain: 'solana'
      toAddress: string
      lamports: string
      recentBlockhash: string
    }>)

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

const allowedKeys: Readonly<Record<VaultChain, readonly string[]>> = Object.freeze({
  ethereum: ['chain', 'network', 'networkId', 'fromAddress', 'toAddress', 'valueAtomicUnits', 'dataHex'],
  bnb: ['chain', 'network', 'networkId', 'fromAddress', 'toAddress', 'valueAtomicUnits', 'dataHex'],
  tron: ['chain', 'network', 'networkId', 'fromAddress', 'toAddress', 'amountSun', 'memo'],
  bitcoin: ['chain', 'network', 'networkId', 'fromAddress', 'inputs', 'outputs', 'feeRateSatPerVbyte', 'changeAddress'],
  solana: ['chain', 'network', 'networkId', 'fromAddress', 'toAddress', 'lamports', 'recentBlockhash']
})

const forbiddenKey = /(private.?key|secret|seed|mnemonic|share|root|derivation|password|authorization|signer|credential)/i

function assertExactKeys(value: object, allowed: readonly string[], label: string): void {
  for (const key of Object.keys(value)) {
    if (forbiddenKey.test(key) || !allowed.includes(key)) {
      throw new Error(`NovaX Vault: forbidden or unknown ${label} field "${key}"`)
    }
  }
}

/** Validate all caller-controlled data before it can enter a WDK adapter. */
export function assertVaultWdkPublicBuildRequest(input: VaultUnsignedTransactionBuildRequest): void {
  assertVaultNetworkIdentity(input)
  assertExactKeys(input, allowedKeys[input.chain], 'transaction')
  if (!input.fromAddress) throw new Error('NovaX Vault: public sender address is required')

  if (input.chain === 'bitcoin') {
    for (const item of input.inputs) {
      assertExactKeys(item, ['txid', 'vout', 'valueSats', 'address'], 'Bitcoin input')
    }
    for (const item of input.outputs) {
      assertExactKeys(item, ['address', 'valueSats'], 'Bitcoin output')
    }
  }
}

export interface VaultPublicChainGateway {
  getBalance(account: VaultPublicAccount): Promise<Readonly<{ atomicUnits: string; assetSymbol: string }>>
  estimateFee(transaction: VaultUnsignedTransaction): Promise<Readonly<{ feeAtomicUnits: string; assetSymbol: string }>>
  buildUnsignedTransaction(input: VaultUnsignedTransactionBuildRequest): Promise<VaultUnsignedTransaction>
  /** Broadcast only the already-signed artifact returned by the native engine. */
  broadcastSignedTransaction(artifact: VaultSignedArtifact): Promise<Readonly<{ transactionId: string }>>
}

/** Runtime allow-list for values that may be handed to the WDK/public gateway. */
export const NOVAX_VAULT_WDK_PUBLIC_DATA_ONLY = Object.freeze({
  allowed: Object.freeze([
    'public-address',
    'public-balance-query',
    'fee-estimate-request',
    'unsigned-transaction-public-fields',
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
    'signing-authorization-token',
    'raw-private-key-signer',
    'seed-based-signer'
  ])
})
