import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
export default function SettingsScreen(){return <View style={s.page}><MobileScreen eyebrow="Settings" title="設定" subtitle="管理裝置端錢包偏好與安全選項。敏感密鑰不會同步至雲端。"><MobileCard title="安全與隱私"><MobileStatus label="本機自動鎖定" value="已啟用基礎保護"/><MobileStatus label="生物識別" value="由裝置設定管理"/><MobileStatus label="雲端密鑰備份" value="不支援"/></MobileCard><MobileCard title="Vault"><MobileStatus label="Vault 狀態" value="安全驗收前保持停用"/><MobileStatus label="恢復方式" value="僅原始同組分片達原門檻"/></MobileCard><MobileCard title="應用程式"><MobileStatus label="主要平台" value="Android / iOS"/><MobileStatus label="Web / Extension" value="暫緩主要開發"/></MobileCard></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
