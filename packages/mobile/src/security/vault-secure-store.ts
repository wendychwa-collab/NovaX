import * as SecureStore from 'expo-secure-store'
import type {VaultPublicDescriptor} from './vault-native-key-engine.contract'

/** Legacy compatibility surface only; never accepts or stores Vault secrets. */
export type NxmsVaultBackupPackage=Readonly<{
 shares:readonly Readonly<{descriptor:VaultPublicDescriptor}>[]
 shareSetId:string
 threshold:number
 totalShares:number
}>
export async function createNxmsVaultBackup(
 _ordinaryWalletMnemonic:string,
 _unusedLegacyPassphrase:string,
 _profile:{threshold:number;totalShares:number}
):Promise<NxmsVaultBackupPackage>{
 throw new Error('Vault creation is disabled: legacy BIP-39 splitting and HMAC recovery have been removed')
}
export async function restoreNxmsVaultBackup(_input:unknown):Promise<never>{
 throw new Error('Vault restore is disabled: only original V2 Vault k-of-n share mnemonics may restore an isolated Vault root')
}
export async function deleteNxmsAuthenticationKey(shareSetId:string):Promise<void>{
 if(!/^[a-f0-9]{32}$/i.test(shareSetId))throw new Error('Invalid legacy Vault share-set ID')
 await SecureStore.deleteItemAsync('novax.nxms1.authkey.v1.'+shareSetId)
}
