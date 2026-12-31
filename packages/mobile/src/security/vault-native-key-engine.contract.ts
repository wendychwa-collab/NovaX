/**
 * Native-only NovaX Vault key-engine contract.
 *
 * This file defines the React Native boundary only. It is not a native
 * implementation and must never be used to enable Vault by itself.
 *
 * Root material, shares, derived keys, password input and transaction signing
 * authorization remain inside native memory/UI. The bridge exposes public
 * descriptors, addresses and the signed artifact only.
 */
export type VaultChain = 'ethereum' | 'bnb' | 'tron' | 'bitcoin' | 'solana'
export type VaultNetwork = 'mainnet' | 'testnet' | 'devnet'
/** Exact chain/network identity. A generic "testnet" label is never sufficient for signing authorization. */
export type VaultNetworkId =
  | 'eip155:11155111'
  | 'eip155:97'
  | 'tron:shasta'
  | 'bip122:000000000933ea01ad0ee984209779ba'
  | 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export type VaultPublicDescriptor = Readonly<{
  scheme: 'NOVAX-NXMS-2'
  version: 2
  wordlistId: 'novax-nxms2-en-2048-v2'
  shareSetId: string
  threshold: number
  totalShares: number
  shareIndex: number
  byteLength: number
  wordCount: number
  rootCommitment: string
}>
export type NativeVaultShareView = Readonly<{
  descriptor: VaultPublicDescriptor
  phrase: string
}>
export type VaultDerivationProfile = Readonly<{
  version: 1
  kdf: 'HKDF-SHA-512'
  curve: 'secp256k1' | 'ed25519'
  path: string
  network: VaultNetwork
  networkId: VaultNetworkId
  chainDomain: string
}>
export type VaultTransactionPayloadKind =
  | 'evm-transaction'
  | 'tron-transaction'
  | 'bitcoin-psbt'
  | 'solana-transaction'

export type VaultTransactionRequest = Readonly<{
  sessionId: string
  chain: VaultChain
  network: VaultNetwork
  networkId: VaultNetworkId
  accountIndex: number
  payloadKind: VaultTransactionPayloadKind
  /** Canonical unsigned transaction or PSBT bytes, base64 encoded. */
  unsignedPayloadBase64: string
}>

export type VaultSignedArtifact = Readonly<{
  chain: VaultChain
  network: VaultNetwork
  networkId: VaultNetworkId
  address: string
  /** Digest of the exact canonical unsigned transaction reviewed natively. */
  transactionDigest: string
  signedTransactionBase64: string
}>

/**
 * Contract requirements:
 * - beginCreateShares() creates root + Shamir shares entirely natively.
 * - getNextShare() exposes one phrase at a time; the mobile flow must never
 *   persist, log, copy or upload it and must clear it after acknowledgement.
 * - restoreFromShares() receives only original phrases/descriptors and retains
 *   the reconstructed root natively; ordinary BIP-39 is rejected.
 * - deriveAddress() never returns private keys, seeds, mnemonics or derivation
 *   intermediates across the React Native bridge.
 * - There are deliberately NO public per-chain raw sign methods. The sole
 *   signing entry point below must enforce the payment password natively.
 * - authorizeAndSignTransaction() must parse and canonicalize the payload
 *   natively, compute its digest, display a native transaction review, collect
 *   three secure password segments in native UI, concatenate in displayed
 *   order, enforce >=8 combined characters, verify natively, and authorize
 *   only that exact digest + chain + network + account with a short expiry.
 * - The password and any reusable authorization token must never cross the
 *   React Native bridge. A material transaction mutation requires a fresh
 *   native review and password confirmation. No password reset/recovery exists.
 * - Native signing returns only the signed transaction artifact. Broadcasting
 *   remains a separate user-authorized network action.
 * - Clear password and authorization state on success, failure, cancel,
 *   timeout, app background or transaction mutation.
 * - dispose() wipes native allocations and invalidates the session.
 */
export interface NativeVaultKeyEngine {
  beginCreateShares(input: Readonly<{ threshold: number; totalShares: number }>): Promise<Readonly<{ sessionId: string; shareSetId: string }>>
  getNextShare(input: Readonly<{ sessionId: string }>): Promise<NativeVaultShareView | null>
  finalizeCreateShares(input: Readonly<{ sessionId: string; confirmedShareIndexes: readonly number[] }>): Promise<void>
  restoreFromShares(input: readonly Readonly<{ phrase: string; descriptor: VaultPublicDescriptor }>[]): Promise<Readonly<{ sessionId: string }>>
  deriveAddress(input: Readonly<{ sessionId: string; chain: VaultChain; network: VaultNetwork; networkId: VaultNetworkId; accountIndex: number }>): Promise<string>
  authorizeAndSignTransaction(input: VaultTransactionRequest): Promise<VaultSignedArtifact>
  dispose(input: Readonly<{ sessionId: string }>): Promise<void>
}

/** Stable profile IDs; exact derivation paths must be frozen with test vectors before release. */
export const NOVAX_VAULT_DERIVATION_PROFILES = Object.freeze({
  ethereum: Object.freeze({ curve: 'secp256k1', purpose: 44, coinType: 60, addressType: 'evm' }),
  bnb: Object.freeze({ curve: 'secp256k1', purpose: 44, coinType: 60, addressType: 'evm', independentDomain: 'novax-vault/bnb/v1' }),
  tron: Object.freeze({ curve: 'secp256k1', purpose: 44, coinType: 195, addressType: 'tron' }),
  bitcoin: Object.freeze({ curve: 'secp256k1', purpose: 84, coinTypeByNetwork: Object.freeze({ mainnet: 0, testnet: 1 }), addressType: 'p2wpkh' }),
  solana: Object.freeze({ curve: 'ed25519', purpose: 44, coinType: 501, addressType: 'solana' })
})
