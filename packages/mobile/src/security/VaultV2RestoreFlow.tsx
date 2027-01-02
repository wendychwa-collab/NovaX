import React,{useEffect,useRef,useState} from 'react'
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,View} from 'react-native'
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
   await onRecovered(session.sessionId)
   await upsertWalletVault(walletScopeId,{
    scheme:'SLIP-0039',vaultId:publicMetadata.vaultId,memberThreshold:publicMetadata.memberThreshold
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
 error:{color:'#f0a3a3',fontSize:12,marginTop:12},
 cancel:{padding:14,alignItems:'center',marginTop:8},cancelText:{color:'#9aacc0',fontSize:12}
})
