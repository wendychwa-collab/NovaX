import { requireNativeModule } from 'expo-modules-core'
import { assertVaultNetworkIdentity, assertVaultPayloadNetwork } from './vault-network-identity'
import type { NativeVaultKeyEngine, VaultChain, VaultNetwork, VaultNetworkId, VaultPublicDescriptor, NativeVaultShareView, VaultTransactionRequest, VaultSignedArtifact } from './vault-native-key-engine.contract'

type NativeModuleShape=NativeVaultKeyEngine&Readonly<{isAvailable?:boolean}>
function nativeModule():NativeModuleShape{
 try{const module=requireNativeModule<NativeModuleShape>('NovaXVaultKeyEngine');if (!module || module.isAvailable !== true)throw new Error('unavailable');return module}
 catch{throw new Error('NovaX native Vault key engine is unavailable; Vault remains disabled')}
}
/** Native-only boundary. Share phrases and recovery inputs never cross this JS bridge. */
export const vaultNativeEngine=Object.freeze({
 async beginCreateShares(input:Readonly<{threshold:number;totalShares:number}>){return nativeModule().beginCreateShares(input)},
 async getNextShare(sessionId:string):Promise<NativeVaultShareView|null>{return nativeModule().getNextShare({sessionId})},
 async finalizeCreateShares(sessionId:string,confirmedShareIndexes:readonly number[]){return nativeModule().finalizeCreateShares({sessionId,confirmedShareIndexes})},
 async beginRestoreFromOriginalShares(){return nativeModule().beginRestoreFromOriginalShares()},
 async deriveAddress(input:Readonly<{sessionId:string;chain:VaultChain;network:VaultNetwork;networkId:VaultNetworkId;accountIndex:number}>){assertVaultNetworkIdentity(input);return nativeModule().deriveAddress(input)},
 async authorizeAndSignTransaction(input:VaultTransactionRequest):Promise<VaultSignedArtifact>{
  assertVaultPayloadNetwork(input)
  const artifact=await nativeModule().authorizeAndSignTransaction(input)
  if(artifact.chain!==input.chain||artifact.network!==input.network||artifact.networkId!==input.networkId||!artifact.transactionDigest||!artifact.signedTransactionBase64)throw new Error('NovaX Vault: native signed artifact does not match the reviewed chain/network request')
  return artifact
 },
 async dispose(sessionId:string){return nativeModule().dispose({sessionId})}
})
