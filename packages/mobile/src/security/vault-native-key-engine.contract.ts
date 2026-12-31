/**
 * Native-only NovaX Vault key-engine contract.
 *
 * The native implementation must retain the root and all derived key material
 * in native memory. This TypeScript file defines the bridge shape only; it is
 * not an implementation and must not be used to enable Vault.
 */
export type VaultChain = 'ethereum' | 'bnb' | 'tron' | 'bitcoin' | 'solana'
export type VaultNetwork = 'mainnet' | 'testnet' | 'devnet'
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
  chainDomain: string
}>
export type VaultSignedArtifact = Readonly<{
  chain: VaultChain
  address: string
  signedTransactionBase64: string
}>

/**
 * Contract requirements:
 * - beginCreateShares() creates root + Shamir shares entirely natively and exposes
 *   only one phrase page at a time; it never returns root/share byte buffers.
 * - restoreFromShares() receives only original X-share phrases/descriptors,
 *   reconstructs and retains the root natively.
 * - deriveAddress()/sign*() never return private keys, seeds, mnemonics or
 *   derivation intermediates across the React Native bridge.
 * - dispose() wipes native allocations and invalidates the session.
 * - Native code must reject ordinary BIP-39 and all alternate credentials.
 */
export interface NativeVaultKeyEngine {
  beginCreateShares(input: Readonly<{ threshold: number; totalShares: number }>): Promise<Readonly<{ sessionId: string; shareSetId: string }>>
  getNextShare(input: Readonly<{ sessionId: string }>): Promise<NativeVaultShareView | null>
  finalizeCreateShares(input: Readonly<{ sessionId: string; confirmedShareIndexes: readonly number[] }>): Promise<void>
  restoreFromShares(input: readonly Readonly<{ phrase: string; descriptor: VaultPublicDescriptor }>[]): Promise<Readonly<{ sessionId: string }>>
  deriveAddress(input: Readonly<{ sessionId: string; chain: VaultChain; network: VaultNetwork; accountIndex: number }>): Promise<string>
  signEvmTransaction(input: Readonly<{ sessionId: string; chain: 'ethereum' | 'bnb'; network: VaultNetwork; accountIndex: number; transactionBase64: string }>): Promise<string>
  signTronTransaction(input: Readonly<{ sessionId: string; network: VaultNetwork; accountIndex: number; transactionBase64: string }>): Promise<string>
  signBitcoinPsbt(input: Readonly<{ sessionId: string; network: VaultNetwork; accountIndex: number; psbtBase64: string }>): Promise<string>
  signSolanaTransaction(input: Readonly<{ sessionId: string; network: VaultNetwork; accountIndex: number; transaction: Uint8Array }>): Promise<Uint8Array>
  dispose(input: Readonly<{ sessionId: string }>): Promise<void>
}

/** Stable profile IDs; exact derivation paths are versioned and must be fixed by test vectors. */
export const NOVAX_VAULT_DERIVATION_PROFILES = Object.freeze({
  ethereum: Object.freeze({ curve: 'secp256k1', purpose: 44, coinType: 60, addressType: 'evm' }),
  bnb: Object.freeze({ curve: 'secp256k1', purpose: 44, coinType: 60, addressType: 'evm', independentDomain: 'novax-vault/bnb/v1' }),
  tron: Object.freeze({ curve: 'secp256k1', purpose: 44, coinType: 195, addressType: 'tron' }),
  bitcoin: Object.freeze({ curve: 'secp256k1', purpose: 84, coinTypeByNetwork: Object.freeze({ mainnet: 0, testnet: 1 }), addressType: 'p2wpkh' }),
  solana: Object.freeze({ curve: 'ed25519', purpose: 44, coinType: 501, addressType: 'solana' })
})
