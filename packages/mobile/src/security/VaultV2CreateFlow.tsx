import React,{useEffect,useRef,useState} from 'react'
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,View} from 'react-native'
import {vaultNativeEngine} from './vault-native-engine'
import type {VaultPublicDescriptor} from './vault-native-key-engine.contract'

type Props=Readonly<{
 threshold:number;totalShares:number;authorize:()=>Promise<boolean>
 onComplete:(publicShareSet:Readonly<Record<string,unknown>>)=>void;onCancel:()=>void
}>
/**
 * Production-shaped native ceremony. Share words are displayed only by native
 * secure UI; this React component receives public descriptors, never phrases.
 * The native engine is currently unavailable, so creation remains fail-closed.
 */
export function VaultV2CreateFlow({threshold,totalShares,authorize,onComplete,onCancel}:Props){
 const [status,setStatus]=useState<'ready'|'creating'|'displaying'|'finalizing'|'error'>('ready')
 const [descriptor,setDescriptor]=useState<VaultPublicDescriptor|null>(null)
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
    const id=sessionRef.current;sessionRef.current=undefined;setDescriptor(null)
    if(id)void vaultNativeEngine.dispose(id).catch(()=>{})
    setStatus('error');setError('App 進入背景，原生 Vault 建立工作階段已中止。')
   }
  })
  return()=>{sub.remove();const id=sessionRef.current;sessionRef.current=undefined;if(id)void vaultNativeEngine.dispose(id).catch(()=>{})}
 },[])
 const next=async(sessionId:string)=>{
  const view=await vaultNativeEngine.getNextShare(sessionId)
  if(!activeRef.current)throw new Error('App is not active; native share ceremony was aborted')
  if(!view){
   setStatus('finalizing')
   await vaultNativeEngine.finalizeCreateShares(sessionId,confirmedRef.current)
   sessionRef.current=undefined
   const first=firstRef.current
   if(!first)throw new Error('Native Vault returned no public share descriptor')
   onComplete(Object.freeze({scheme:first.scheme,version:first.version,shareSetId:first.shareSetId,threshold:first.threshold,totalShares:first.totalShares,wordlistId:first.wordlistId,rootCommitment:first.rootCommitment}))
   return
  }
  if(view.displayed!==true)throw new Error('Native secure share display was not confirmed')
  if(!firstRef.current)firstRef.current=view.descriptor
  else if(view.descriptor.shareSetId!==firstRef.current.shareSetId||view.descriptor.threshold!==firstRef.current.threshold||view.descriptor.totalShares!==firstRef.current.totalShares||view.descriptor.rootCommitment!==firstRef.current.rootCommitment)throw new Error('Native Vault returned descriptors from mixed share sets')
  if(confirmedRef.current.includes(view.descriptor.shareIndex))throw new Error('Native Vault returned a duplicate share index')
  setDescriptor(view.descriptor);setStatus('displaying')
 }
 const start=async()=>{
  if(status!=='ready'&&status!=='error')return
  setStatus('creating');setError('');confirmedRef.current=[];setConfirmed([]);firstRef.current=undefined
  try{
   if(!(await authorize())){setStatus('ready');return}
   if(!activeRef.current)throw new Error('App is not active')
   const session=await vaultNativeEngine.beginCreateShares({threshold,totalShares})
   sessionRef.current=session.sessionId
   await next(session.sessionId)
  }catch(cause){const id=sessionRef.current;sessionRef.current=undefined;if(id)await vaultNativeEngine.dispose(id).catch(()=>{});setDescriptor(null);setStatus('error');setError(cause instanceof Error?cause.message:'Native Vault creation failed')}
 }
 const confirm=async()=>{
  const current=descriptor,id=sessionRef.current
  if(!current||!id||status!=='displaying')return
  const nextConfirmed=[...confirmedRef.current,current.shareIndex];confirmedRef.current=nextConfirmed;setConfirmed(nextConfirmed);setDescriptor(null);setStatus('creating')
  try{await next(id)}catch(cause){sessionRef.current=undefined;await vaultNativeEngine.dispose(id).catch(()=>{});setStatus('error');setError(cause instanceof Error?cause.message:'Native share display failed')}
 }
 const cancel=async()=>{
  const id=sessionRef.current;sessionRef.current=undefined;setDescriptor(null)
  if(id)await vaultNativeEngine.dispose(id).catch(()=>{})
  onCancel()
 }
 return <View style={styles.page}>
  <Text style={styles.kicker}>NOVAX VAULT · NATIVE NXMS-2</Text>
  <Text style={styles.title}>建立獨立 Vault</Text>
  <Text style={styles.body}>分片助記詞只能由 Android／iOS 原生安全介面顯示與處理，不會傳入 React Native、JavaScript 狀態或雲端。每份分片逐份確認，必須完整完成原始 {threshold}-of-{totalShares} 備份。</Text>
  {descriptor?<View style={styles.panel}>
   <Text style={styles.heading}>原生安全介面已展示分片 {descriptor.shareIndex} / {descriptor.totalShares}</Text>
   <Text style={styles.body}>本畫面只接收公開描述資料。請在原生安全畫面完成該份抄錄及獨立保存，再回到此處確認。</Text>
   <Text style={styles.meta}>Share-set：{descriptor.shareSetId}{"\n"}門檻：{descriptor.threshold}-of-{descriptor.totalShares}{"\n"}詞數：{descriptor.wordCount}</Text>
   <Pressable style={styles.button} onPress={()=>{void confirm()}}><Text style={styles.buttonText}>已完成本份獨立備份</Text></Pressable>
  </View>:null}
  {error?<Text style={styles.error}>{error}</Text>:null}
  {!descriptor?<Pressable style={styles.button} disabled={status==='creating'||status==='finalizing'} onPress={()=>{void start()}}>
   {status==='creating'||status==='finalizing'?<ActivityIndicator color="#0c1724"/>:<Text style={styles.buttonText}>開始原生建立</Text>}
  </Pressable>:null}
  <Text style={styles.progress}>已確認 {confirmed.length} / {totalShares} 份</Text>
  <Pressable style={styles.cancel} onPress={()=>{void cancel()}}><Text style={styles.cancelText}>取消並清除原生工作階段</Text></Pressable>
 </View>
}
const styles=StyleSheet.create({
 page:{flex:1,justifyContent:'center',backgroundColor:'#080d16',padding:26},
 kicker:{color:'#91abc6',fontSize:10,letterSpacing:2,marginBottom:14},
 title:{color:'#f0f5fb',fontSize:25,fontWeight:'800',marginBottom:14},
 body:{color:'#a8b8c9',fontSize:14,lineHeight:23,marginBottom:18},
 panel:{backgroundColor:'#101b29',borderColor:'#293b50',borderWidth:1,borderRadius:16,padding:16,marginBottom:14},
 heading:{color:'#edf4fb',fontSize:16,fontWeight:'700',marginBottom:10},
 meta:{color:'#8fa6bd',fontSize:11,lineHeight:18,marginBottom:12},
 error:{color:'#f0a3a3',fontSize:12,marginBottom:14},
 button:{backgroundColor:'#c1d7ec',borderRadius:11,padding:15,alignItems:'center'},
 buttonText:{color:'#0c1724',fontWeight:'800'},
 progress:{color:'#9aacc0',fontSize:12,textAlign:'center',marginTop:16},
 cancel:{padding:14,alignItems:'center',marginTop:8},cancelText:{color:'#9aacc0',fontSize:12}
})
