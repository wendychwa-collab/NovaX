import React from 'react'
import { Text, View, StyleSheet } from 'react-native'
import type { VaultChain as NovaXChain } from '../security/vault-native-key-engine.contract'

/** Balance reads are deferred until the public-only chain gateway is integrated. */
export function NetworkBalance({network}:{network:NovaXChain}) {
  return <View style={styles.row}>
    <Text style={styles.label}>原生餘額 · {network}</Text>
    <Text style={styles.value}>公開鏈資料閘道尚未接通</Text>
  </View>
}
const styles=StyleSheet.create({
 row:{backgroundColor:'#0c1623',borderRadius:10,padding:11,marginTop:-4,marginBottom:10},
 label:{color:'#8298af',fontSize:11,marginBottom:4},
 value:{color:'#e5f0fb',fontSize:14,fontWeight:'700'}
})
