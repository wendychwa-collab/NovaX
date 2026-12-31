import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
export default function SwapScreen(){return <View style={s.page}><MobileScreen eyebrow="Swap" title="資產兌換" subtitle="兌換功能尚未連接報價、路由與鏈上交易建構；此頁不會顯示虛構匯率或模擬可成交報價。"><MobileCard title="兌換服務"><MobileStatus label="即時報價" value="尚未連接"/><MobileStatus label="路由與滑點" value="尚未連接"/><MobileStatus label="交易簽名" value="等待五鏈原生簽名驗收"/></MobileCard><MobileCard title="安全原則" detail="任何兌換交易都必須先顯示完整交易內容，並由本機原生密鑰引擎簽名；Vault 私鑰不會交給 WDK。"/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
