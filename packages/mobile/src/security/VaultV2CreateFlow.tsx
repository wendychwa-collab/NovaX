import React,{useEffect,useRef,useState} from 'react'
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,View} from 'react-native'
import {vaultNativeEngine} from './vault-native-engine'
import type {VaultPublicDescriptor} from './vault-native-key-engine.contract'
import {upsertWalletVault} from './vault-index-store'

type Props=Readonly<{
 walletScopeId:string;threshold:number;totalShares:number;authorize:()=>Promise<boolean>
 onComplete:(publicShareSet:Readonly<Record<string,unknown>>)=>void;onCancel:()=>void
}>
/**
 * Native-only three-stage share ceremony. getNextShare resolves only after the
 * native UI has completed one share's three forward-only pages and acknowledgement.
 * JavaScript receives public descriptors only, never phrase text or root bytes.
 */
export function VaultV2CreateFlow({walletScopeId,threshold,totalShares,authorize,onComplete,onCancel}:Props){
 const [status,setStatus]=useState<'ready'|'creating'|'finalizing'|'error'>('ready')
 const [lastDescriptor,setLastDescriptor]=useState<VaultPublicDescriptor|null>(null)
 const [confirmed,setConfirmed]=useState<number[]>([])
 const confirmedRef=useRef<number[]>([])
 const [error,setError]=useState('')
 const sessionRef=useRef<string|undefined>(undefined)
 const firstRef=useRef<VaultPublicDescriptor|undefined>(undefined)
 const activeRef=useRef(AppState.currentState==='active')
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   activeRef.current=state==='active'
   if(state!=='active'){
    const id=sessionRef.current;sessionRef.current=undefined
    if(id)void vaultNativeEngine.dispose(id).catch(()=>{})
    setStatus('error');setError('App 進入背景，原生 Vault 建立工作階段已中止。')
   }
  })
  return()=>{sub.remove();const id=sessionRef.current;sessionRef.current=undefined;if(id)void vaultNativeEngine.dispose(id).catch(()=>{})}
 },[])
 const runNativeCeremony=async(sessionId:string)=>{
  while(activeRef.current){
   const view=await vaultNativeEngine.getNextShare(sessionId)
   if(!activeRef.current)throw new Error('App is not active; native share ceremony was aborted')
   if(!view){
    if(confirmedRef.current.length!==totalShares||new Set(confirmedRef.current).size!==totalShares||Array.from({length:totalShares},(_,i)=>i+1).some(index=>!confirmedRef.current.includes(index)))throw new Error('Native Vault ended before every original share index 1..n was independently confirmed')
    setStatus('finalizing')
    await vaultNativeEngine.finalizeCreateShares(sessionId,totalShares,confirmedRef.current)
    sessionRef.current=undefined
    const first=firstRef.current
    if(!first)throw new Error('Native Vault returned no public share descriptor')
    await upsertWalletVault(walletScopeId,{
     scheme:'SLIP-0039',vaultId:first.vaultId,memberThreshold:first.memberThreshold,
     issuedTotalShares:first.issuedTotalShares
    })
    onComplete(Object.freeze({scheme:first.scheme,version:first.version,vaultId:first.vaultId,backupIdentifier:first.backupIdentifier,memberThreshold:first.memberThreshold,issuedTotalShares:first.issuedTotalShares,groupThreshold:first.groupThreshold,groupCount:first.groupCount}))
    return
   }
   if(view.completed!==true)throw new Error('Native three-stage share ceremony was not completed')
   const d=view.descriptor
   if(d.memberThreshold!==threshold||d.issuedTotalShares!==totalShares||d.groupThreshold!==1||d.groupCount!==1||d.groupIndex!==0||d.shareIndex<1||d.shareIndex>totalShares)throw new Error('Native Vault share descriptor does not match the originally selected k-of-n profile')
   if(!firstRef.current)firstRef.current=d
   else if(d.vaultId!==firstRef.current.vaultId||d.backupIdentifier!==firstRef.current.backupIdentifier||d.extendable!==firstRef.current.extendable||d.iterationExponent!==firstRef.current.iterationExponent||d.groupIndex!==firstRef.current.groupIndex||d.groupThreshold!==firstRef.current.groupThreshold||d.groupCount!==firstRef.current.groupCount||d.memberThreshold!==firstRef.current.memberThreshold||d.issuedTotalShares!==firstRef.current.issuedTotalShares)throw new Error('Native Vault returned descriptors from mixed share sets')
   if(confirmedRef.current.includes(d.shareIndex))throw new Error('Native Vault returned a duplicate share index')
   if(confirmedRef.current.length>=totalShares)throw new Error('Native Vault returned more shares than configured')
   const nextConfirmed=[...confirmedRef.current,d.shareIndex]
   confirmedRef.current=nextConfirmed;setConfirmed(nextConfirmed);setLastDescriptor(d)
  }
  throw new Error('Native Vault share ceremony stopped because the app is not active')
 }
 const start=async()=>{
  if(status!=='ready'&&status!=='error')return
  setStatus('creating');setError('');confirmedRef.current=[];setConfirmed([]);firstRef.current=undefined;setLastDescriptor(null)
  try{
   if(!(await authorize())){setStatus('ready');return}
   if(!activeRef.current)throw new Error('App is not active')
   const session=await vaultNativeEngine.beginCreateShares({threshold,totalShares})
   sessionRef.current=session.sessionId
   await runNativeCeremony(session.sessionId)
  }catch(cause){
   const id=sessionRef.current;sessionRef.current=undefined
   if(id)await vaultNativeEngine.dispose(id).catch(()=>{})
   setStatus('error');setError(cause instanceof Error?cause.message:'Native Vault creation failed')
  }
 }
 const cancel=async()=>{
  const id=sessionRef.current;sessionRef.current=undefined
  if(id)await vaultNativeEngine.dispose(id).catch(()=>{})
  onCancel()
 }
 return <View style={styles.page}>
  <Text style={styles.kicker}>NOVAX VAULT · NATIVE SLIP-0039</Text>
  <Text style={styles.title}>建立獨立 Vault</Text>
  <Text style={styles.body}>Android／iOS 原生安全介面會逐份完成三階段、不可返回的分片展示與確認。分片助記詞、根密鑰及恢復材料不會進入 React Native、JavaScript 狀態或雲端。必須完成原始 {threshold}-of-{totalShares} 的全部備份確認。</Text>
  {status==='creating'||status==='finalizing'?<View style={styles.progressPanel}>
   <ActivityIndicator color="#c1d7ec"/>
   <Text style={styles.progressTitle}>{status==='finalizing'?'正在鎖定 Vault 分片備份':'正在原生安全介面逐份處理分片'}</Text>
   <Text style={styles.progress}>已完成 {confirmed.length} / {totalShares} 份</Text>
   {lastDescriptor?<Text style={styles.meta}>最近完成的公開分片識別碼：{lastDescriptor.shareIndex}</Text>:null}
  </View>:null}
  {error?<Text style={styles.error}>{error}</Text>:null}
  {status==='ready'||status==='error'?<Pressable style={styles.button} onPress={()=>{void start()}}><Text style={styles.buttonText}>開始原生建立</Text></Pressable>:null}
  <Pressable style={styles.cancel} onPress={()=>{void cancel()}}><Text style={styles.cancelText}>取消並清除原生工作階段</Text></Pressable>
 </View>
}
const styles=StyleSheet.create({
 page:{flex:1,justifyContent:'center',backgroundColor:'#080d16',padding:26},
 kicker:{color:'#91abc6',fontSize:10,letterSpacing:2,marginBottom:14},
 title:{color:'#f0f5fb',fontSize:25,fontWeight:'800',marginBottom:14},
 body:{color:'#a8b8c9',fontSize:14,lineHeight:23,marginBottom:18},
 progressPanel:{backgroundColor:'#101b29',borderColor:'#293b50',borderWidth:1,borderRadius:16,padding:18,alignItems:'center',marginBottom:14},
 progressTitle:{color:'#edf4fb',fontSize:14,fontWeight:'700',marginTop:12,textAlign:'center'},
 progress:{color:'#9aacc0',fontSize:12,textAlign:'center',marginTop:10},
 meta:{color:'#8fa6bd',fontSize:10,marginTop:8},
 error:{color:'#f0a3a3',fontSize:12,marginBottom:14},
 button:{backgroundColor:'#c1d7ec',borderRadius:11,padding:15,alignItems:'center'},
 buttonText:{color:'#0c1724',fontWeight:'800'},
 cancel:{padding:14,alignItems:'center',marginTop:8},cancelText:{color:'#9aacc0',fontSize:12}
})
