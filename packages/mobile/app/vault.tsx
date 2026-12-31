import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'

export default function VaultScreen() {
  const { t } = useNovaXTranslation()

  return (
    <View style={s.page}>
      <MobileScreen
        eyebrow="NovaX Vault · Security Test Mode"
        title={t('vaultTitle')}
        subtitle="Vault 模組已開放檢視與安全邊界測試；真實密鑰操作仍由原生安全閘門保護。"
      >
        <MobileCard title="目前可測試">
          <MobileStatus label="Vault 模組入口" value="已開放" />
          <MobileStatus label="WDK 公共資料隔離介面" value="已建立" />
          <MobileStatus label="五鏈精確測試網身份檢查" value="已建立" />
          <MobileStatus label="普通 BIP-39 恢復 Vault" value="永久禁止" />
        </MobileCard>

        <MobileCard title="尚未解鎖的真實密鑰操作">
          <MobileStatus label="Android / iOS 原生密鑰引擎" value="尚未完成" />
          <MobileStatus label="原始 Shamir 分片建立與恢復" value="尚未完成" />
          <MobileStatus label="五鏈原生派生與交易簽名" value="尚未完成" />
          <MobileStatus label="三段式原生單筆交易授權" value="尚未完成" />
        </MobileCard>

        <MobileCard
          title={t('immutableRules')}
          detail="WDK 只處理公開地址、餘額、費用、未簽名交易，以及用戶已授權的簽名交易廣播。Vault 根密鑰、分片助記詞、私鑰、Seed、派生中間材料與三段式密碼不得進入 WDK 或 React Native bridge。"
        />
        <MobileCard
          title={t('transactionPassword')}
          detail="三段式密碼只授權當前已審閱的單筆交易簽名，不用於 Vault 解鎖、建立、恢復或跨設備恢復。密碼及授權狀態必須留在原生安全 UI 與原生記憶體。"
        />
        <MobileCard
          title="為何真實 Vault 操作仍受保護"
          detail="目前 Android 與 iOS 原生模組仍回報 isAvailable=false，所有秘密操作都會拒絕執行。這是刻意的安全保護，不是 UI 尚未接通：在原生密鑰保管、原始分片恢復、五鏈簽名及跨設備對抗測試完成前，不能讓真實資產依賴未完成的密鑰路徑。"
        />
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}

const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
