import type {VaultChain,VaultNetwork,VaultNetworkId,VaultSignedArtifact} from './vault-native-key-engine.contract'
import {assertVaultNetworkIdentity} from './vault-network-identity'

type BuildBase=Readonly<{network:VaultNetwork;networkId:VaultNetworkId;fromAddress:string}>
export type VaultUnsignedTransactionBuildRequest=
 |(BuildBase&Readonly<{chain:'ethereum'|'bnb';toAddress:string;valueAtomicUnits:string;dataHex?:string}>)
 |(BuildBase&Readonly<{chain:'tron';toAddress:string;amountSun:string;memo?:string}>)
 |(BuildBase&Readonly<{chain:'bitcoin';inputs:readonly Readonly<{txid:string;vout:number;valueSats:string;address:string}>[];outputs:readonly Readonly<{address:string;valueSats:string}>[];feeRateSatPerVbyte:string;changeAddress?:string}>)
 |(BuildBase&Readonly<{chain:'solana';toAddress:string;lamports:string;recentBlockhash:string}>)
export type VaultPublicAccount=Readonly<{chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;address:string}>
type VaultUnsignedTransactionBase=Readonly<{network:VaultNetwork;networkId:VaultNetworkId;unsignedPayloadBase64:string}>
export type VaultUnsignedTransaction=
 |(VaultUnsignedTransactionBase&Readonly<{chain:'ethereum'|'bnb';payloadKind:'evm-transaction'}>)
 |(VaultUnsignedTransactionBase&Readonly<{chain:'tron';payloadKind:'tron-transaction'}>)
 |(VaultUnsignedTransactionBase&Readonly<{chain:'bitcoin';payloadKind:'bitcoin-psbt'}>)
 |(VaultUnsignedTransactionBase&Readonly<{chain:'solana';payloadKind:'solana-transaction'}>)
const allowedKeys:Readonly<Record<VaultChain,readonly string[]>>=Object.freeze({
 ethereum:['chain','network','networkId','fromAddress','toAddress','valueAtomicUnits','dataHex'],
 bnb:['chain','network','networkId','fromAddress','toAddress','valueAtomicUnits','dataHex'],
 tron:['chain','network','networkId','fromAddress','toAddress','amountSun','memo'],
 bitcoin:['chain','network','networkId','fromAddress','inputs','outputs','feeRateSatPerVbyte','changeAddress'],
 solana:['chain','network','networkId','fromAddress','toAddress','lamports','recentBlockhash']
})
const forbiddenKey=/(private.?key|secret|seed|mnemonic|share|root|derivation|password|authorization|signer|credential)/i
const DECIMAL=/^[0-9]{1,78}$/
function assertExactKeys(value:object,allowed:readonly string[],label:string):void{
 for(const key of Object.keys(value))if(forbiddenKey.test(key)||!allowed.includes(key))throw new Error(`NovaX Vault: forbidden or unknown ${label} field "${key}"`)
}
function assertDecimal(value:unknown,label:string,maxDigits=78):asserts value is string{
 if(typeof value!=='string'||value.length>maxDigits||!DECIMAL.test(value)||BigInt(value)<=0n)throw new Error(`NovaX Vault: invalid positive atomic-unit value for ${label}`)
}
function assertAddress(chain:VaultChain,address:unknown,label:string):asserts address is string{
 if(typeof address!=='string')throw new Error(`NovaX Vault: missing ${label}`)
 const valid=chain==='ethereum'||chain==='bnb'?/^0x[0-9a-fA-F]{40}$/.test(address):
  chain==='tron'?/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address):
  chain==='bitcoin'?/^(tb1[ac-hj-np-z02-9]{20,}|[mn2][1-9A-HJ-NP-Za-km-z]{25,})$/.test(address):
  /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
 if(!valid)throw new Error(`NovaX Vault: invalid ${label} format for ${chain}`)
}
/** Validate caller-controlled public transaction data before it enters a WDK adapter. */
export function assertVaultWdkPublicBuildRequest(input:VaultUnsignedTransactionBuildRequest):void{
 if(!input||typeof input!=='object'||!Object.prototype.hasOwnProperty.call(allowedKeys,input.chain))throw new Error('NovaX Vault: unsupported chain in public transaction request')
 assertVaultNetworkIdentity(input)
 assertExactKeys(input,allowedKeys[input.chain],'transaction')
 assertAddress(input.chain,input.fromAddress,'sender address')
 if(input.chain==='ethereum'||input.chain==='bnb'){
  assertAddress(input.chain,input.toAddress,'recipient address')
  assertDecimal(input.valueAtomicUnits,'EVM value')
  if(input.dataHex!==undefined&&(typeof input.dataHex!=='string'||!/^0x(?:[0-9a-fA-F]{2})*$/.test(input.dataHex)))throw new Error('NovaX Vault: EVM calldata must be even-length hexadecimal')
  return
 }
 if(input.chain==='tron'){
  assertAddress('tron',input.toAddress,'recipient address')
  assertDecimal(input.amountSun,'TRON amount')
  if(input.memo!==undefined&&(typeof input.memo!=='string'||input.memo.length>256))throw new Error('NovaX Vault: TRON memo is invalid or too long')
  return
 }
 if(input.chain==='solana'){
  assertAddress('solana',input.toAddress,'recipient address')
  assertDecimal(input.lamports,'Solana lamports')
  if(typeof input.recentBlockhash!=='string'||!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(input.recentBlockhash))throw new Error('NovaX Vault: invalid Solana recent blockhash')
  return
 }
 if(!('inputs' in input)||!('outputs' in input)||!('feeRateSatPerVbyte' in input))throw new Error('NovaX Vault: Bitcoin PSBT inputs and outputs are required')
 const bitcoin=input
 if(!Array.isArray(bitcoin.inputs)||bitcoin.inputs.length<1||bitcoin.inputs.length>200||!Array.isArray(bitcoin.outputs)||bitcoin.outputs.length<1||bitcoin.outputs.length>100)throw new Error('NovaX Vault: Bitcoin PSBT inputs and outputs are invalid')
 let totalIn=0n,totalOut=0n
 const seen=new Set<string>()
 for(const item of bitcoin.inputs){
  if(!item||typeof item!=='object')throw new Error('NovaX Vault: invalid Bitcoin input')
  assertExactKeys(item,['txid','vout','valueSats','address'],'Bitcoin input')
  if(typeof item.txid!=='string'||!/^[a-f0-9]{64}$/i.test(item.txid)||!Number.isSafeInteger(item.vout)||item.vout<0)throw new Error('NovaX Vault: invalid Bitcoin outpoint')
  const outpoint=item.txid.toLowerCase()+':'+item.vout
  if(seen.has(outpoint))throw new Error('NovaX Vault: duplicate Bitcoin input')
  seen.add(outpoint)
  assertDecimal(item.valueSats,'Bitcoin input value',20)
  assertAddress('bitcoin',item.address,'Bitcoin input address')
  totalIn+=BigInt(item.valueSats)
 }
 for(const item of bitcoin.outputs){
  if(!item||typeof item!=='object')throw new Error('NovaX Vault: invalid Bitcoin output')
  assertExactKeys(item,['address','valueSats'],'Bitcoin output')
  assertAddress('bitcoin',item.address,'Bitcoin output address')
  assertDecimal(item.valueSats,'Bitcoin output value',20)
  totalOut+=BigInt(item.valueSats)
 }
 assertDecimal(bitcoin.feeRateSatPerVbyte,'Bitcoin fee rate',12)
 if(totalOut>=totalIn)throw new Error('NovaX Vault: Bitcoin outputs must leave a positive fee')
 if(bitcoin.changeAddress!==undefined)assertAddress('bitcoin',bitcoin.changeAddress,'Bitcoin change address')
}

const signedArtifactKeys=['chain','network','networkId','address','transactionDigest','shieldReceiptHash','signedTransactionBase64'] as const
/** Enforce the public-only signed-artifact envelope before any WDK broadcast adapter. */
export function assertVaultSignedArtifactForBroadcast(artifact:VaultSignedArtifact):void{
 if(!artifact||typeof artifact!=='object')throw new Error('NovaX Vault: signed transaction artifact is required')
 assertExactKeys(artifact,signedArtifactKeys,'signed artifact')
 assertVaultNetworkIdentity(artifact)
 assertAddress(artifact.chain,artifact.address,'signed sender address')
 if(!/^[a-f0-9]{64}$/i.test(artifact.transactionDigest))throw new Error('NovaX Vault: signed artifact is missing its transaction digest')
 if(artifact.shieldReceiptHash!==undefined&&!/^[a-f0-9]{64}$/i.test(artifact.shieldReceiptHash))throw new Error('NovaX Vault: optional Shield receipt hash is malformed')
 if(typeof artifact.signedTransactionBase64!=='string'||artifact.signedTransactionBase64.length<4||artifact.signedTransactionBase64.length>2_000_000||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(artifact.signedTransactionBase64))throw new Error('NovaX Vault: signed transaction artifact encoding is invalid')
}

export interface VaultPublicChainGateway{
 getBalance(account:VaultPublicAccount):Promise<Readonly<{atomicUnits:string;assetSymbol:string}>>
 estimateFee(transaction:VaultUnsignedTransaction):Promise<Readonly<{feeAtomicUnits:string;assetSymbol:string}>>
 buildUnsignedTransaction(input:VaultUnsignedTransactionBuildRequest):Promise<VaultUnsignedTransaction>
 /** Must call assertVaultSignedArtifactForBroadcast; broadcast only the native-signed public artifact; Shield metadata is optional. */
 broadcastSignedTransaction(artifact:VaultSignedArtifact):Promise<Readonly<{transactionId:string}>>
}
export const NOVAX_VAULT_WDK_PUBLIC_DATA_ONLY=Object.freeze({
 allowed:Object.freeze(['public-address','public-balance-query','fee-estimate-request','unsigned-transaction-public-fields','user-authorized-signed-transaction-artifact']),
 forbidden:Object.freeze(['vault-root','share-mnemonic','share-bytes','seed','private-key','derivation-intermediate','transaction-password','signing-authorization-token','raw-private-key-signer','seed-based-signer'])
})

/**
 * Single post-signing broadcast entry point. The gateway must be backed by the
 * selected chain's WDK adapter; it receives only the native-signed public
 * artifact. Shield receipt metadata is optional and never gates broadcast.
 */
export async function broadcastVaultSignedArtifact(
 gateway:VaultPublicChainGateway,
 artifact:VaultSignedArtifact
):Promise<Readonly<{chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;transactionId:string}>>{
 if(!gateway||typeof gateway.broadcastSignedTransaction!=='function')throw new Error('NovaX Vault: public-chain broadcast adapter is unavailable')
 assertVaultSignedArtifactForBroadcast(artifact)
 const result=await gateway.broadcastSignedTransaction(artifact)
 if(!result||typeof result.transactionId!=='string'||result.transactionId.trim().length===0||result.transactionId.length>256)throw new Error('NovaX Vault: broadcast adapter returned an invalid transaction identifier')
 return Object.freeze({chain:artifact.chain,network:artifact.network,networkId:artifact.networkId,transactionId:result.transactionId})
}
