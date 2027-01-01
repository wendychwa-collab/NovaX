import React from 'react'
import {View,Text,StyleSheet} from 'react-native'
import {useAccount} from '@tetherto/wdk-react-native-core'
export function NetworkAddress({network,label}:{network:string;label:string}){const {address,isLoading,error}=useAccount({network,accountIndex:0});return <View style={styles.card}><Text style={styles.label}>{label}</Text><Text selectable style={styles.address}>{isLoading?'正在派生地址…':error?'地址暂不可用':address||'等待钱包解锁'}</Text></View>}
const styles=StyleSheet.create({card:{backgroundColor:'#111d2b',borderColor:'#27394d',borderWidth:1,borderRadius:14,padding:14,marginBottom:10},label:{color:'#b7c9dc',fontSize:13,fontWeight:'700',marginBottom:8},address:{color:'#eef5fc',fontSize:12,lineHeight:18}})