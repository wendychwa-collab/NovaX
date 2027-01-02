import React,{useEffect,useRef,useState} from 'react'
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,TextInput,View} from 'react-native'
import {assertVaultThreshold} from '@novax/wallet-core/vault-universal-policy'
import {vaultNativeEngine} from './vault-native-engine'
import {upsertWalletVault} from './vault-index-store'

type Props=Readonly<{
 walletScopeId:string
 onAuthorize:()=>Promise<boolean>
 /** Receives only a native session ID; reconstructed root never crosses the bridge. */
 onRecovered:(sessionId:string)=>Promise<void>
 onCancel:()=>void
}>
/** Native-only cross-device restore. Secret share phrases are entered and combined inside native UI. */
export function VaultV2RestoreFlow({walletScopeId,onAuthorize,onRecovered,onCancel}:Props){
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [issuedTotalSharesInput,setIssuedTotalSharesInput]=useState('')
 const [expectedVaultIdInput,setExpectedVaultIdInput]=useState('')
 const [expectedBackupIdentifierInput,setExpectedBackupIdentifierInput]=useState('')
 const activeRef=useRef(AppState.currentState==='active')
 const sessionRef=useRef<string|undefined>(undefined)
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   activeRef.current=state==='active'
   if(state!=='active'){const id=sessionRef.current;sessionRef.current=undefined;if(id)void vaultNativeEngine.dispose(id).catch(()=>{});setBusy(false);setError('App 進入背景，原生恢復工作階段已清除。')}
  })
  return()=>{sub.remove();const id=sessionRef.current;sessionRef.current=undefined;if(id)void vaultNativeEngine.dispose(id).catch(()=>{})}
 },[])
 const restore=async()=>{
  if(busy||!activeRef.current)return
  setBusy(true);setError('')
  try{
   if(!(await onAuthorize()))return
   if(!activeRef.current)throw new Error('App is not active')
   const session=await vaultNativeEngine.beginRestoreFromOriginalShares()
   sessionRef.current=session.sessionId
   if(!activeRef.current)throw new Error('App entered background; native restore was discarded')
   const publicMetadata=await vaultNativeEngine.getVaultPublicMetadata(session.sessionId)
   const expectedVaultId=expectedVaultIdInput.trim().toLowerCase()
   if(expectedVaultId&&(!/^[0-9a-f]{32}$/.test(expectedVaultId)||expectedVaultId!==publicMetadata.vaultId.toLowerCase()))throw new Error('The saved backup note Vault ID does not match the recovered Vault')
   const expectedBackupIdentifierRaw=expectedBackupIdentifierInput.trim()
   if(expectedBackupIdentifierRaw){
    if(!/^\d{1,5}$/.test(expectedBackupIdentifierRaw))throw new Error('SLIP-0039 backup identifier must be a decimal value from 0 to 32767')
    const expectedBackupIdentifier=Number(expectedBackupIdentifierRaw)
    if(expectedBackupIdentifier>32767||expectedBackupIdentifier!==publicMetadata.backupIdentifier)throw new Error('The saved backup note identifier does not match the recovered SLIP-0039 shares')
   }
   const rawTotalShares=issuedTotalSharesInput.trim()
   let issuedTotalShares:number|undefined
   if(rawTotalShares){
    if(!/^[1-8]$/.test(rawTotalShares))throw new Error('Original total share count N must be one digit from 1 to 8')
    issuedTotalShares=Number(rawTotalShares)
    assertVaultThreshold(publicMetadata.memberThreshold,issuedTotalShares)
   }
   await onRecovered(session.sessionId)
   await upsertWalletVault(walletScopeId,{
    scheme:'SLIP-0039',vaultId:publicMetadata.vaultId,memberThreshold:publicMetadata.memberThreshold,
    ...(issuedTotalShares===undefined?{}:{issuedTotalShares})
   })

   sessionRef.current=undefined
  }catch(cause){
   const id=sessionRef.current;sessionRef.current=undefined
   if(id)await vaultNativeEngine.dispose(id).catch(()=>{})
   setError(cause instanceof Error?cause.message:'Native Vault restore failed')
  }finally{setBusy(false)}
 }
 const cancel=async()=>{
  const id=sessionRef.current;sessionRef.current=undefined
  if(id)await vaultNativeEngine.dispose(id).catch(()=>{})
  onCancel()
 }
 return <View style={styles.page}>
  <Text style={styles.kicker}>NOVAX VAULT · SLIP-0039 NATIVE RESTORE</Text>
  <Text style={styles.title}>使用原始分片恢復</Text>
  <Text style={styles.body}>恢復必須使用同一 Vault 原始 share-set 的 SLIP-0039 分片助記詞；每個 Group 必須選擇恰好 k 份有效、不同 Member index 的分片。若持有多於 k 份，可從原始份額中任選 k 份提交。分片輸入、驗證與根密鑰重建都必須在原生安全介面及原生記憶體內完成。普通 BIP-39、密碼、雲端備份或裝置密鑰均不能代替。</Text>
  <Text style={styles.fieldLabel}>原始備份說明頁中的 N（選填）</Text>
  <Text style={styles.fieldHint}>SLIP-0039 助記詞包含恢復門檻 k，但不包含建立時的總份數 N。若你保存了獨立的 k-of-n 說明頁，可在此輸入 N；這只用於恢復原始備份標籤，不影響以 k 份分片完成密鑰恢復。沒有說明頁時可留空。</Text>
  <TextInput value={issuedTotalSharesInput} onChangeText={value=>setIssuedTotalSharesInput(value.replace(/[^1-8]/g,'').slice(0,1))} keyboardType="number-pad" maxLength={1} placeholder="N，例如 3" placeholderTextColor="#71869d" style={styles.input} />
  <Text style={styles.fieldLabel}>備份說明頁中的 Vault ID（選填）</Text>
  <TextInput value={expectedVaultIdInput} onChangeText={setExpectedVaultIdInput} autoCapitalize="none" autoCorrect={false} maxLength={32} placeholder="32 位公开 Vault ID" placeholderTextColor="#71869d" style={styles.input} />
  <Text style={styles.fieldLabel}>SLIP-0039 backup identifier（选填）</Text>
  <TextInput value={expectedBackupIdentifierInput} onChangeText={value=>setExpectedBackupIdentifierInput(value.replace(/[^0-9]/g,'').slice(0,5))} keyboardType="number-pad" maxLength={5} placeholder="0–32767" placeholderTextColor="#71869d" style={styles.input} />
  {error?<Text style={styles.error}>{error}</Text>:null}
  <Pressable style={styles.primary} disabled={busy} onPress={()=>{void restore()}}>
   {busy?<ActivityIndicator color="#0c1724"/>:<Text style={styles.primaryText}>開啟原生分片恢復</Text>}
  </Pressable>
  <Pressable style={styles.cancel} disabled={busy} onPress={()=>{void cancel()}}><Text style={styles.cancelText}>取消並清除原生工作階段</Text></Pressable>
 </View>
}
const styles=StyleSheet.create({
 page:{flex:1,justifyContent:'center',backgroundColor:'#080d16',padding:24},
 kicker:{color:'#91abc6',fontSize:10,letterSpacing:2,marginBottom:14},
 title:{color:'#f0f5fb',fontSize:25,fontWeight:'800',marginBottom:14},
 body:{color:'#a8b8c9',fontSize:13,lineHeight:22,marginBottom:18},
 primary:{backgroundColor:'#c1d7ec',borderRadius:10,padding:14,alignItems:'center',marginTop:12},
 primaryText:{color:'#0c1724',fontWeight:'800'},
 fieldLabel:{color:'#dce8f4',fontSize:12,fontWeight:'700',marginTop:8},
 fieldHint:{color:'#8fa6bd',fontSize:11,lineHeight:17,marginTop:6,marginBottom:8},
 input:{borderColor:'#34495f',borderWidth:1,borderRadius:9,padding:12,color:'#f0f5fb',marginTop:4},
 error:{color:'#f0a3a3',fontSize:12,marginTop:12},
 cancel:{padding:14,alignItems:'center',marginTop:8},cancelText:{color:'#9aacc0',fontSize:12}
})
