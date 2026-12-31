import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
export default function ShieldScreen(){return <View style={s.page}><MobileScreen eyebrow="NovaX Shield" title="安全中心" subtitle="Shield 提供風險資訊與交易前提示。風險提示不會冒充鏈上驗證，也不會在未經用戶授權時代替用戶簽名。"><MobileCard title="風險引擎"><MobileStatus label="地址風險資料" value="尚未連接"/><MobileStatus label="合約解析" value="尚未連接"/><MobileStatus label="交易模擬" value="尚未連接"/></MobileCard><MobileCard title="簽名保護" detail="所有 Vault 簽名必須由原生密鑰引擎完成。WDK 不會接收 Vault 根密鑰、助記詞、私鑰或派生中間材料。"/><MobileCard title="狀態" detail="五鏈原生簽名尚在開發與測試階段；未通過驗收前不會開放 Vault 簽名。"/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
