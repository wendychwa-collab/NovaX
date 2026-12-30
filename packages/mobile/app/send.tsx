import React from 'react'
import {Pressable,ScrollView,Text,StyleSheet,View} from 'react-native'
import {router} from 'expo-router'

export default function SendScreen(){
 return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
  <Pressable onPress={()=>router.back()}><Text style={styles.back}>‹ 返回钱包</Text></Pressable>
  <View style={styles.panel}>
   <Text style={styles.title}>五链验证进行中</Text>
   <Text style={styles.note}>为保护测试钱包，在 Ethereum、BNB Chain、TRON、Bitcoin、Solana 五条链逐一通过网络识别、地址、余额、手续费、签名与测试网转账验证之前，NovaX 暂不开放发送交易。</Text>
   <Text style={styles.status}>SIGNING & TRANSFERS · DISABLED</Text>
  </View>
 </ScrollView>
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#080d16'},content:{padding:22,paddingTop:52},back:{color:'#9dbbd9',fontSize:14,marginBottom:28},panel:{backgroundColor:'#101b29',borderColor:'#293b50',borderWidth:1,borderRadius:18,padding:20},title:{color:'#eef4fb',fontSize:26,fontWeight:'800',marginBottom:14},note:{color:'#b8c9db',fontSize:14,lineHeight:23},status:{color:'#e4c58e',fontSize:11,letterSpacing:1,marginTop:22}})
