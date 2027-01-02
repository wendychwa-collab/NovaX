import {requireNativeModule} from 'expo-modules-core'
import {assertVaultNetworkIdentity,assertVaultPayloadNetwork} from './vault-network-identity'
import type {NativeVaultKeyEngine,VaultChain,VaultNetwork,VaultNetworkId,VaultPublicDescriptor,NativeVaultShareView,VaultTransactionRequest,VaultSignedArtifact} from './vault-native-key-engine.contract'

type NativeModuleShape=NativeVaultKeyEngine&Readonly<{isAvailable?:boolean}>
const APPROVED_VAULT_PROFILES=new Set(['1/1','2/2','2/3','3/3','3/5','5/5','5/8','8/8'])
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
 const valid=d&&d.scheme==='SLIP-0039'&&d.version===1&&/^[a-f0-9]{32}$/.test(d.vaultId)&&
  Number.isSafeInteger(d.backupIdentifier)&&d.backupIdentifier>=0&&d.backupIdentifier<32768&&
  typeof d.extendable==='boolean'&&Number.isSafeInteger(d.iterationExponent)&&d.iterationExponent>=0&&d.iterationExponent<=15&&
  Number.isSafeInteger(d.groupIndex)&&Number.isSafeInteger(d.groupThreshold)&&Number.isSafeInteger(d.groupCount)&&
  d.groupCount>=1&&d.groupCount<=16&&d.groupThreshold>=1&&d.groupThreshold<=d.groupCount&&d.groupIndex>=0&&d.groupIndex<d.groupCount&&
  Number.isSafeInteger(d.memberIndex)&&d.memberIndex>=0&&d.memberIndex<16&&
  Number.isSafeInteger(d.memberThreshold)&&d.memberThreshold>=1&&d.memberThreshold<=16&&
  Number.isSafeInteger(d.shareIndex)&&d.shareIndex===d.memberIndex+1&&d.shareIndex<=16&&d.wordCount===33&&
  (d.issuedTotalShares===undefined||(Number.isSafeInteger(d.issuedTotalShares)&&d.issuedTotalShares>=d.memberThreshold&&d.issuedTotalShares<=16&&d.shareIndex<=d.issuedTotalShares))
 if(!valid)throw new Error('Native Vault returned invalid standard SLIP-0039 share metadata')
}
function assertConfirmedShareCoordinates(totalShares:number,coordinates:readonly number[]):number[]{
 if(!Number.isSafeInteger(totalShares)||totalShares<1||totalShares>8||
  !Array.isArray(coordinates)||coordinates.length!==totalShares||
  coordinates.some(x=>!Number.isSafeInteger(x)||x<1||x>totalShares)||
  new Set(coordinates).size!==totalShares){
  throw new Error('Every original Vault share coordinate must be independently confirmed exactly once')
 }
 return [...coordinates].sort((a,b)=>a-b)
}
/** Native-only boundary. Secret phrases, roots, keys and authorization never cross this JS bridge. */
export const vaultNativeEngine=Object.freeze({
 async beginCreateShares(input:Readonly<{threshold:number;totalShares:number}>){
  if(!Number.isSafeInteger(input.threshold)||!Number.isSafeInteger(input.totalShares)||!APPROVED_VAULT_PROFILES.has(input.threshold+'/'+input.totalShares))throw new Error('Unsupported NovaX SLIP-0039 Vault member threshold profile')
  const result=await nativeModule().beginCreateShares(input)
  assertSessionId(result.sessionId)
  if(!/^[a-f0-9]{32}$/.test(result.vaultId))throw new Error('Native Vault returned an invalid public Vault ID')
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
 async getVaultPublicMetadata(sessionId:string):Promise<Readonly<{vaultId:string;memberThreshold:number}>>{
  assertSessionId(sessionId)
  const metadata=await nativeModule().getVaultPublicMetadata({sessionId})
  if(!metadata||!/^[a-f0-9]{32}$/.test(metadata.vaultId)||
   !Number.isSafeInteger(metadata.memberThreshold)||metadata.memberThreshold<1||metadata.memberThreshold>16){
   throw new Error('Native Vault returned invalid public recovery metadata')
  }
  return metadata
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
  assertVaultPayloadNetwork(input)
  const artifact=await nativeModule().authorizeAndSignTransaction(input)
  if(artifact.chain!==input.chain||artifact.network!==input.network||artifact.networkId!==input.networkId||
   typeof artifact.address!=='string'||!artifact.address.trim()||!/^[a-f0-9]{64}$/i.test(artifact.transactionDigest)||
   typeof artifact.signedTransactionBase64!=='string'||artifact.signedTransactionBase64.length<4||
   !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(artifact.signedTransactionBase64)){
   throw new Error('NovaX Vault: native signed artifact does not match the reviewed chain/network request')
  }
  return artifact
 },
 async dispose(sessionId:string){assertSessionId(sessionId);return nativeModule().dispose({sessionId})}
})
