import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
export default function VaultScreen(){return <View style={s.page}><MobileScreen eyebrow="NovaX Vault" title="Vault 安全金庫" subtitle="Vault 僅能使用原始同一組分片，並達到建立時設定的原始份數門檻，才能在新裝置恢復。一般錢包助記詞及三段式交易密碼均不能恢復 Vault。"><MobileCard title="目前狀態"><MobileStatus label="Vault 建立與恢復" value="安全驗收前停用"/><MobileStatus label="原生密鑰引擎" value="尚未完成"/><MobileStatus label="五鏈簽名整合" value="尚未完成"/></MobileCard><MobileCard title="不可變更的安全規則" detail="Vault 根密鑰、分片助記詞與派生私鑰只在裝置原生安全邊界內處理，不上傳雲端、不交給 WDK。任何一般 BIP-39 恢復、密碼重設或其他替代方式都不能取得 Vault。"/><MobileCard title="三段式交易密碼" detail="三個輸入欄位按顯示順序合併為一個密碼，只授權當前一筆已審閱的交易簽名；不是三個密碼，也不是 Vault 恢復憑證。"/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
