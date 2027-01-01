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
export type VaultPublicDescriptor=Readonly<{
 scheme:'NOVAX-NXMS-2';version:2;wordlistId:'novax-nxms2-en-2048-v2'
 shareSetId:string;threshold:number;totalShares:number;shareIndex:number
 byteLength:number;wordCount:number;rootCommitment:string
}>
/** Public-only acknowledgement returned after native UI has shown one share. */
export type NativeVaultShareView=Readonly<{descriptor:VaultPublicDescriptor;completed:true}>
export type VaultTransactionPayloadKind='evm-transaction'|'tron-transaction'|'bitcoin-psbt'|'solana-transaction'
export type VaultTransactionRequest=Readonly<{
 sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId
 accountIndex:number;payloadKind:VaultTransactionPayloadKind;unsignedPayloadBase64:string
 /** Signed, one-transaction Shield attestation; native code verifies its signature and exact canonical digest. */
 shieldReceiptBase64:string;shieldTransactionDigest:string
}>
export type VaultSignedArtifact=Readonly<{
 chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;address:string
 transactionDigest:string;shieldReceiptHash:string;signedTransactionBase64:string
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
 * - authorizeAndSignTransaction verifies the signed Shield receipt against the
 *   canonical payload digest natively, parses/reviews the exact payload, and
 *   collects the three password segments in native UI,
 *   concatenates and validates them natively (minimum 8 chars), and signs only
 *   the reviewed digest/chain/network/account with a short-lived authorization.
 * - Passwords, roots, shares and authorization tokens never cross the bridge.
 * - Signed artifact is public transaction data; broadcasting is a separate
 *   user-authorized operation. Background/cancel/timeout clears native state.
 */
export interface NativeVaultKeyEngine {
 beginCreateShares(input:Readonly<{threshold:number;totalShares:number}>):Promise<Readonly<{sessionId:string;shareSetId:string}>>
 getNextShare(input:Readonly<{sessionId:string}>):Promise<NativeVaultShareView|null>
 finalizeCreateShares(input:Readonly<{sessionId:string;totalShares:number;confirmedShareIndexes:readonly number[]}>):Promise<void>
 beginRestoreFromOriginalShares():Promise<Readonly<{sessionId:string}>>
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
 bitcoin:Object.freeze({curve:'secp256k1',derivation:'bip32-secp256k1',path:"m/84'/{coinType}'/{accountIndex}'/0/0",addressEncoding:'p2wpkh-bech32',signing:'bitcoin-bip143-ecdsa'}),
 solana:Object.freeze({curve:'ed25519',derivation:'slip10-ed25519',path:"m/44'/501'/{accountIndex}'/0'",addressEncoding:'solana-base58',signing:'solana-ed25519'})
})
/** Public-only native core request contract. All mnemonic parsing, roots, shares, child private keys,
 * signing passwords and authorization state stay inside the platform-native implementation.
 */
export type NativeCryptoSessionDomain='wallet-bip39'|'vault-nxms-v2'
export type NativeCryptoPublicSession=Readonly<{sessionId:string;domain:NativeCryptoSessionDomain;profileVersion:'novax-derivation-v1'}>
export type NativeCryptoCapabilities=Readonly<{isAvailable:boolean;engineVersion:string;vectorSetId:string}>
export interface NovaXNativeCryptoCore {
 getCapabilities():Promise<NativeCryptoCapabilities>
 beginWalletBip39Session():Promise<NativeCryptoPublicSession>
 beginVaultNxmsV2Session():Promise<NativeCryptoPublicSession>
 deriveAddress(input:Readonly<{sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;accountIndex:number}>):Promise<string>
 signAuthorizedTransaction(input:VaultTransactionRequest):Promise<VaultSignedArtifact>
 disposeSession(input:Readonly<{sessionId:string}>):Promise<void>
}

export const NOVAX_VAULT_DERIVATION_PROFILES=Object.freeze({
 ethereum:Object.freeze({curve:'secp256k1',purpose:44,coinType:60,addressType:'evm'}),
 bnb:Object.freeze({curve:'secp256k1',purpose:44,coinType:60,addressType:'evm',independentDomain:'novax-vault/bnb/v1'}),
 tron:Object.freeze({curve:'secp256k1',purpose:44,coinType:195,addressType:'tron'}),
 bitcoin:Object.freeze({curve:'secp256k1',purpose:84,coinTypeByNetwork:Object.freeze({mainnet:0,testnet:1}),addressType:'p2wpkh'}),
 solana:Object.freeze({curve:'ed25519',purpose:44,coinType:501,addressType:'solana'})
})
