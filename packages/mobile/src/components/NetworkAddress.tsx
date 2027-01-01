import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

/** Public address is shown only after the native Vault engine is available. */
export function NetworkAddress({label}:{network:string;label:string}) {
  return <View style={styles.card}>
    <Text style={styles.label}>{label}</Text>
    <Text selectable style={styles.address}>原生 Vault 地址引擎尚未通過驗收</Text>
  </View>
}
const styles=StyleSheet.create({
 card:{backgroundColor:'#111d2b',borderColor:'#27394d',borderWidth:1,borderRadius:14,padding:14,marginBottom:10},
 label:{color:'#b7c9dc',fontSize:13,fontWeight:'700',marginBottom:8},
 address:{color:'#eef5fc',fontSize:12,lineHeight:18}
})
