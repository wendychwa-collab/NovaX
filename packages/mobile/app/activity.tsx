import React from 'react'
import { Text, StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
export default function ActivityScreen(){return <View style={s.page}><MobileScreen eyebrow="Activity" title="交易記錄" subtitle="交易紀錄將按網絡分開顯示，並以鏈上交易回執作為最終狀態依據。"><MobileCard title="目前沒有可顯示的交易" detail="五鏈交易歷史索引尚未接通。完成 RPC 與交易索引整合後，這裡會顯示待確認、成功及失敗狀態。"/><MobileCard title="網絡狀態" detail="不會使用示例交易或假造餘額填充歷史紀錄。"/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
