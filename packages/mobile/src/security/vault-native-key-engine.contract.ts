/** Native-only NovaX Vault key-engine contract.
 *
 * Secret share phrases, reconstructed roots, derived keys, password segments,
 * and reusable authorization state MUST remain inside native code and native
 * UI. None of those values may cross the React Native bridge.
 */
export type VaultChain='ethereum'|'bnb'|'tron'|'bitcoin'|'solana'
export type VaultNetwork='mainnet'|'testnet'|'devnet'
export type VaultNetworkId=
 |'eip155:11155111'|'eip155:97'|'tron:shasta'
 |'bip122:000000000933ea01ad0ee984209779ba'
 |'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
/** Standard SLIP-0039 public share metadata. issuedTotalShares is local issuance metadata,
 * not a field encoded into the standard mnemonic and may be absent after recovery.
 */
export type VaultPublicDescriptor=Readonly<{
 scheme:'SLIP-0039';version:1;vaultId:string
 backupIdentifier:number;extendable:boolean;iterationExponent:number
 groupIndex:number;groupThreshold:number;groupCount:number
 memberIndex:number;memberThreshold:number;shareIndex:number
 issuedTotalShares?:number;wordCount:33
}>
/** Public-only acknowledgement returned after native UI has shown one share. */
export type NativeVaultShareView=Readonly<{descriptor:VaultPublicDescriptor;completed:true}>
export type VaultTransactionPayloadKind='evm-transaction'|'tron-transaction'|'bitcoin-psbt'|'solana-transaction'
type VaultTransactionRequestBase=Readonly<{
 sessionId:string;network:VaultNetwork;networkId:VaultNetworkId
 accountIndex:number;unsignedPayloadBase64:string
}>
export type VaultTransactionRequest=
 |(VaultTransactionRequestBase&Readonly<{chain:'ethereum'|'bnb';payloadKind:'evm-transaction'}>)
 |(VaultTransactionRequestBase&Readonly<{chain:'tron';payloadKind:'tron-transaction'}>)
 |(VaultTransactionRequestBase&Readonly<{chain:'bitcoin';payloadKind:'bitcoin-psbt'}>)
 |(VaultTransactionRequestBase&Readonly<{chain:'solana';payloadKind:'solana-transaction'}>)
export type VaultSignedArtifact=Readonly<{
 chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;address:string
 transactionDigest:string;shieldReceiptHash?:string;signedTransactionBase64:string
}>
/**
 * Native API rules:
 * - beginCreateShares creates root + Shamir shares entirely natively.
 * - getNextShare runs one complete three-stage native share ceremony. It resolves
 *   only after user acknowledgement and returns public metadata only; phrase
 *   text never enters JS, React state or bridge.
 * - beginRestoreFromOriginalShares opens native input UI and collects original
 *   share phrases + descriptors natively. It returns only a session identifier.
 * - restoreFromShares is deliberately absent: JS must never submit share words.
 * - deriveAddress returns only a public address.
 * - authorizeAndSignTransaction parses/reviews the exact payload and
 *   collects the three password segments in native UI,
 *   concatenates and validates them natively (minimum 8 chars), and signs only
 *   the reviewed digest/chain/network/account with a short-lived authorization.
 * - Shield risk data is advisory-only and never a signing prerequisite.
 * - Passwords, roots, shares and authorization tokens never cross the bridge.
 * - Signed artifact is public transaction data; broadcasting is a separate
 *   user-authorized operation. Background/cancel/timeout clears native state.
 */
export interface NativeVaultKeyEngine {
 beginCreateShares(input:Readonly<{threshold:number;totalShares:number}>):Promise<Readonly<{sessionId:string;vaultId:string}>>
 getNextShare(input:Readonly<{sessionId:string}>):Promise<NativeVaultShareView|null>
 finalizeCreateShares(input:Readonly<{sessionId:string;totalShares:number;confirmedShareIndexes:readonly number[]}>):Promise<void>
 beginRestoreFromOriginalShares():Promise<Readonly<{sessionId:string}>>
 getVaultPublicMetadata(input:Readonly<{sessionId:string}>):Promise<Readonly<{vaultId:string;memberThreshold:number;backupIdentifier:number}>>
 deriveAddress(input:Readonly<{sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;accountIndex:number}>):Promise<string>
 authorizeAndSignTransaction(input:VaultTransactionRequest):Promise<VaultSignedArtifact>
 dispose(input:Readonly<{sessionId:string}>):Promise<void>
}
/** Versioned chain profiles. Paths are account-index based; address index is fixed at zero for Vault v1. */
export type VaultDerivationProfile=Readonly<{
 curve:'secp256k1'|'ed25519'
 derivation:'bip32-secp256k1'|'slip10-ed25519'
 path:string
 addressEncoding:'eip55'|'tron-base58check'|'p2wpkh-bech32'|'solana-base58'
 signing:'evm-eip1559-ecdsa'|'tron-txid-sha256-ecdsa'|'bitcoin-bip143-ecdsa'|'solana-ed25519'
}>
export const NOVAX_VAULT_DERIVATION_PROFILES:Readonly<Record<VaultChain,VaultDerivationProfile>>=Object.freeze({
 ethereum:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:"m/44'/60'/{accountIndex}'/0/0",addressEncoding:'eip55',signing:'evm-eip1559-ecdsa'}),
 // BNB here means BNB Smart Chain (EVM). It intentionally shares the standard coin-type-60 key path with Ethereum.
 bnb:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:"m/44'/60'/{accountIndex}'/0/0",addressEncoding:'eip55',signing:'evm-eip1559-ecdsa'}),
 tron:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:"m/44'/195'/{accountIndex}'/0/0",addressEncoding:'tron-base58check',signing:'tron-txid-sha256-ecdsa'}),
 // Testnet-only Vault v1 uses BIP-84 coin type 1; mainnet is not enabled.
 bitcoin:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:"m/84'/1'/{accountIndex}'/0/0",addressEncoding:'p2wpkh-bech32',signing:'bitcoin-bip143-ecdsa'}),
 solana:Object.freeze({curve:'ed25519',derivation:'slip10-ed25519',path:"m/44'/501'/{accountIndex}'/0'",addressEncoding:'solana-base58',signing:'solana-ed25519'})
})
/** Public-only native core request contract. All mnemonic parsing, roots, shares, child private keys,
 * signing passwords and authorization state stay inside the platform-native implementation.
 */
export type NativeCryptoPublicSession=Readonly<{sessionId:string;domain:'vault-slip39';profileVersion:'novax-derivation-v1'}>
export type NativeCryptoCapabilities=Readonly<{isAvailable:boolean;engineVersion:string;vectorSetId:string}>
export interface NovaXNativeCryptoCore {
 getCapabilities():Promise<NativeCryptoCapabilities>
 beginVaultSlip39Session():Promise<NativeCryptoPublicSession>
 deriveAddress(input:Readonly<{sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;accountIndex:number}>):Promise<string>
 signAuthorizedTransaction(input:VaultTransactionRequest):Promise<VaultSignedArtifact>
 disposeSession(input:Readonly<{sessionId:string}>):Promise<void>
}

