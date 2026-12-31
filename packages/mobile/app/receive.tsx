import React from 'react'
import { Text, StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { NOVAX_NETWORKS } from '../src/config/wdk'
export default function ReceiveScreen(){return <View style={s.page}><MobileScreen eyebrow="Receive" title="收款" subtitle="選擇網絡後顯示對應收款地址。地址需由本機錢包引擎即時取得；未連接的網絡不會顯示虛構地址。">{NOVAX_NETWORKS.map(n=><MobileCard key={n.id} title={n.label}><MobileStatus label="收款地址" value="等待本機地址引擎連接"/></MobileCard>)}<MobileCard title="安全提示" detail="請確認發送方使用相同網絡。不同鏈或不同網絡的資產不可直接混用。"/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
