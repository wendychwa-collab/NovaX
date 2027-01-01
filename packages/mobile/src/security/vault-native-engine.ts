import {requireNativeModule} from 'expo-modules-core'
import {assertVaultNetworkIdentity,assertVaultPayloadNetwork} from './vault-network-identity'
import type {NativeVaultKeyEngine,VaultChain,VaultNetwork,VaultNetworkId,VaultPublicDescriptor,NativeVaultShareView,VaultTransactionRequest,VaultSignedArtifact} from './vault-native-key-engine.contract'

type NativeModuleShape=NativeVaultKeyEngine&Readonly<{isAvailable?:boolean}>
function nativeModule():NativeModuleShape{
 try{
  const module=requireNativeModule<NativeModuleShape>('NovaXVaultKeyEngine')
  if (!module || module.isAvailable !== true)throw new Error('unavailable')
  return module
 }catch{
  throw new Error('NovaX native Vault key engine is unavailable; Vault remains disabled')
 }
}
function assertSessionId(value:string):void{
 if(typeof value!=='string'||value.length<16||value.length>256)throw new Error('Invalid native Vault session identifier')
}
function assertDescriptor(d:VaultPublicDescriptor):void{
 if(!d||d.scheme!=='NOVAX-NXMS-2'||d.version!==2||d.wordlistId!=='novax-nxms2-en-2048-v2'||
  !/^[a-f0-9]{32}$/.test(d.shareSetId)||!/^[a-f0-9]{64}$/.test(d.rootCommitment)||
  !Number.isSafeInteger(d.threshold)||!Number.isSafeInteger(d.totalShares)||d.threshold<2||
  d.totalShares<d.threshold||d.totalShares>255||!Number.isSafeInteger(d.shareIndex)||
  d.shareIndex<1||d.shareIndex>255||d.byteLength!==33||
  !Number.isSafeInteger(d.wordCount)||d.wordCount<8||d.wordCount>41){
  throw new Error('Native Vault returned an invalid public share descriptor')
 }
}
function assertConfirmedShareCoordinates(totalShares:number,coordinates:readonly number[]):number[]{
 if(!Number.isSafeInteger(totalShares)||totalShares<2||totalShares>255||
  !Array.isArray(coordinates)||coordinates.length!==totalShares||
  coordinates.some(x=>!Number.isSafeInteger(x)||x<1||x>255)||
  new Set(coordinates).size!==totalShares){
  throw new Error('Every original Vault share coordinate must be independently confirmed exactly once')
 }
 return [...coordinates].sort((a,b)=>a-b)
}
/** Native-only boundary. Secret phrases, roots, keys and authorization never cross this JS bridge. */
export const vaultNativeEngine=Object.freeze({
 async beginCreateShares(input:Readonly<{threshold:number;totalShares:number}>){
  if(!Number.isSafeInteger(input.threshold)||!Number.isSafeInteger(input.totalShares)||input.threshold<2||input.totalShares<input.threshold||input.totalShares>255)throw new Error('Invalid original Vault k-of-n profile')
  const result=await nativeModule().beginCreateShares(input)
  assertSessionId(result.sessionId)
  if(!/^[a-f0-9]{32}$/.test(result.shareSetId))throw new Error('Native Vault returned an invalid share-set identifier')
  return result
 },
 async getNextShare(sessionId:string):Promise<NativeVaultShareView|null>{
  assertSessionId(sessionId)
  const view=await nativeModule().getNextShare({sessionId})
  if(view){if(view.completed!==true)throw new Error('Native share ceremony did not complete its three-stage acknowledgement');assertDescriptor(view.descriptor)}
  return view
 },
 async finalizeCreateShares(sessionId:string,totalShares:number,confirmedShareIndexes:readonly number[]){
  assertSessionId(sessionId)
  const coordinates=assertConfirmedShareCoordinates(totalShares,confirmedShareIndexes)
  return nativeModule().finalizeCreateShares({sessionId,totalShares,confirmedShareIndexes:coordinates})
 },
 async beginRestoreFromOriginalShares(){
  const result=await nativeModule().beginRestoreFromOriginalShares()
  assertSessionId(result.sessionId)
  return result
 },
 async deriveAddress(input:Readonly<{sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;accountIndex:number}>){
  assertSessionId(input.sessionId)
  if(!Number.isSafeInteger(input.accountIndex)||input.accountIndex<0||input.accountIndex>2147483647)throw new Error('Invalid Vault account index')
  assertVaultNetworkIdentity(input)
  const address=await nativeModule().deriveAddress(input)
  if(typeof address!=='string'||!address.trim()||address.length>128)throw new Error('Native Vault returned an invalid public address')
  return address
 },
 async authorizeAndSignTransaction(input:VaultTransactionRequest):Promise<VaultSignedArtifact>{
  assertSessionId(input.sessionId)
  if(!Number.isSafeInteger(input.accountIndex)||input.accountIndex<0||input.accountIndex>2147483647)throw new Error('Invalid Vault account index')
  if(typeof input.unsignedPayloadBase64!=='string'||input.unsignedPayloadBase64.length<4||input.unsignedPayloadBase64.length>2_000_000||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.unsignedPayloadBase64))throw new Error('Invalid unsigned transaction payload encoding')
  if(typeof input.shieldReceiptBase64!=='string'||input.shieldReceiptBase64.length<4||input.shieldReceiptBase64.length>65536||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.shieldReceiptBase64)||!/^[a-f0-9]{64}$/i.test(input.shieldTransactionDigest))throw new Error('A signed one-transaction Shield receipt and canonical transaction digest are required')
  assertVaultPayloadNetwork(input)
  const artifact=await nativeModule().authorizeAndSignTransaction(input)
  if(artifact.chain!==input.chain||artifact.network!==input.network||artifact.networkId!==input.networkId||
   typeof artifact.address!=='string'||!artifact.address.trim()||!/^[a-f0-9]{64}$/i.test(artifact.transactionDigest)||! /^[a-f0-9]{64}$/i.test(artifact.shieldReceiptHash)||artifact.transactionDigest.toLowerCase()!==input.shieldTransactionDigest.toLowerCase()||
   typeof artifact.signedTransactionBase64!=='string'||artifact.signedTransactionBase64.length<4||
   !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(artifact.signedTransactionBase64)){
   throw new Error('NovaX Vault: native signed artifact does not match the reviewed chain/network request')
  }
  return artifact
 },
 async dispose(sessionId:string){assertSessionId(sessionId);return nativeModule().dispose({sessionId})}
})
