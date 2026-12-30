import React,{useMemo,useState} from 'react'
import {Alert,Pressable,ScrollView,Text,TextInput,StyleSheet,View} from 'react-native'
import {router} from 'expo-router'
import {BaseAsset} from '@tetherto/wdk-react-native-core'
import {NOVAX_NETWORKS} from '../src/config/wdk'
import {useShieldedAccount} from '../src/security/useShieldedAccount'

const COINS:Record<string,{symbol:string;decimals:number}>={ethereum:{symbol:'ETH',decimals:18},bnb:{symbol:'tBNB',decimals:18},tron:{symbol:'TRX',decimals:6},bitcoin:{symbol:'tBTC',decimals:8},solana:{symbol:'SOL',decimals:9}}
function toBaseUnits(value:string,decimals:number):string|null{
 if(!/^\d+(\.\d+)?$/.test(value))return null
 const [whole,fraction='']=value.split('.')
 if(fraction.length>decimals)return null
 try{return (BigInt(whole)*10n**BigInt(decimals)+BigInt((fraction+'0'.repeat(decimals)).slice(0,decimals)||'0')).toString()}catch{return null}
}
export default function SendScreen(){
 const [network,setNetwork]=useState<string>('ethereum')
 const [recipient,setRecipient]=useState('')
 const [amount,setAmount]=useState('')
 const [busy,setBusy]=useState(false)
 const coin=COINS[network]
 const asset=useMemo(()=>new BaseAsset({id:'native-'+network,network,symbol:coin.symbol,name:coin.symbol,decimals:coin.decimals,isNative:true,address:null}),[network,coin.symbol,coin.decimals])
 const account=useShieldedAccount(network,0)
 const baseAmount=toBaseUnits(amount,coin.decimals)
 const submit=async()=>{
  if(busy||!account.address)return
  if(!baseAmount||BigInt(baseAmount)<=0n){Alert.alert('金额无效','请输入大于零且精度正确的测试币金额。');return}
  if(!recipient.trim()){Alert.alert('收款地址缺失','请填写目标网络的收款地址。');return}
  setBusy(true)
  try{
   const result=await account.send({to:recipient.trim(),asset,amount:baseAmount})
   Alert.alert(result.success?'测试网交易已提交':'交易未完成',result.success?'交易哈希：'+result.hash:result.error||'网络未返回成功结果')
   if(result.success){setRecipient('');setAmount('')}
  }catch(e){Alert.alert('NovaX Shield 已阻止或交易失败',e instanceof Error?e.message:'请检查网络与地址')}
  finally{setBusy(false)}
 }
 return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
  <Pressable onPress={()=>router.back()}><Text style={styles.back}>‹ 返回钱包</Text></Pressable>
  <Text style={styles.title}>发送测试币</Text>
  <Text style={styles.note}>仅限测试网。每笔交易都会先经过 NovaX Shield 的地址、金额和操作类型检查，并要求你明确确认。</Text>
  <View style={styles.panel}><Text style={styles.label}>选择网络</Text><View style={styles.networks}>{NOVAX_NETWORKS.map(n=><Pressable key={n.id} onPress={()=>{setNetwork(n.id);setRecipient('');setAmount('')}} style={[styles.network,network===n.id&&styles.selected]}><Text style={[styles.networkText,network===n.id&&styles.selectedText]}>{n.label}</Text></Pressable>)}</View>
  <Text style={styles.label}>当前钱包地址</Text><Text selectable style={styles.address}>{account.address||'正在读取地址…'}</Text>
  <Text style={styles.label}>收款地址</Text><TextInput value={recipient} onChangeText={setRecipient} autoCapitalize="none" autoCorrect={false} placeholder="输入同一网络的测试地址" placeholderTextColor="#71839a" style={styles.input}/>
  <Text style={styles.label}>金额（{coin.symbol}）</Text><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor="#71839a" style={styles.input}/>
  <Pressable disabled={busy||!account.address||!recipient.trim()||!baseAmount} onPress={()=>void submit()} style={[styles.primary,(busy||!account.address||!recipient.trim()||!baseAmount)&&styles.disabled]}><Text style={styles.primaryText}>{busy?'正在处理…':'检查并发送'}</Text></Pressable>
  <Text style={styles.warning}>Shield 当前仅开放简单原生资产转账。审批、合约调用、未知操作与无法解析的请求一律阻断；这不是完整的链上风险审计。</Text>
  </View>
 </ScrollView>
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#080d16'},content:{padding:22,paddingTop:52,paddingBottom:40},back:{color:'#9dbbd9',fontSize:14,marginBottom:28},title:{color:'#eef4fb',fontSize:32,fontWeight:'800',marginBottom:10},note:{color:'#94a5b9',fontSize:13,lineHeight:20,marginBottom:18},panel:{backgroundColor:'#101b29',borderColor:'#293b50',borderWidth:1,borderRadius:18,padding:18},label:{color:'#b7c9dc',fontSize:12,fontWeight:'700',marginTop:14,marginBottom:8},networks:{gap:8},network:{borderWidth:1,borderColor:'#33465c',borderRadius:9,padding:10},selected:{borderColor:'#9dbbd9',backgroundColor:'#1b2c40'},networkText:{color:'#9eafc2',fontSize:12},selectedText:{color:'#edf4fb',fontWeight:'700'},address:{color:'#eef4fb',fontSize:11,lineHeight:18,backgroundColor:'#0a121e',padding:12,borderRadius:9},input:{backgroundColor:'#0a121e',borderWidth:1,borderColor:'#33465c',borderRadius:9,padding:12,color:'#f0f5fb',fontSize:13},primary:{backgroundColor:'#c1d7ec',borderRadius:10,padding:14,alignItems:'center',marginTop:20},disabled:{opacity:.4},primaryText:{color:'#0c1724',fontWeight:'800'},warning:{color:'#d6b77f',fontSize:11,lineHeight:17,marginTop:16}})
