import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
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
        subtitle="Vault 目前僅開放介面與安全邊界檢視；原生秘密操作尚未實作，所有真實密鑰操作保持關閉。"
      >
        <MobileCard title="安全測試入口">
          <MobileStatus label="Vault 模組入口" value="已開放" tone="ready" />
          <MobileStatus label="WDK 公共資料隔離介面" value="已建立" tone="ready" />
          <MobileStatus label="五鏈精確測試網身份檢查" value="已建立" tone="ready" />
          <MobileStatus label="普通 BIP-39 恢復 Vault" value="永久禁止" tone="blocked" />
        </MobileCard>

        <MobileSectionLabel>Native security acceptance</MobileSectionLabel>
        <MobileCard title="原生密鑰保管與恢復">
          <MobileStatus label="Android 原生密鑰引擎" value="尚未完成" />
          <MobileStatus label="iOS 原生密鑰引擎" value="尚未完成" />
          <MobileStatus label="原始 Shamir 分片建立與恢復" value="尚未完成" />
          <MobileStatus label="跨設備恢復與對抗測試" value="尚未完成" />
        </MobileCard>
        <MobileCard title="五鏈與三段式簽名">
          <MobileStatus label="五鏈精確網絡身份綁定" value="已建立" tone="ready" />
          <MobileStatus label="五鏈原生派生與交易簽名" value="尚未完成" />
          <MobileStatus label="三段式原生單筆交易授權" value="尚未完成" />
          <MobileStatus label="簽名結果交由 WDK 廣播" value="待整合" />
        </MobileCard>
        <MobileCard
          title={t('immutableRules')}
          detail="WDK 只處理公開地址、餘額、費用、未簽名交易，以及用戶已授權的簽名交易廣播。Vault 根密鑰、分片助記詞、私鑰、Seed、派生中間材料與三段式密碼不得進入 WDK 或 React Native bridge。"
        >
          <MobileStatus label="WDK 私鑰 / Seed 匯入簽名路徑" value="禁止用於 Vault" tone="blocked" />
          <MobileStatus label="原生引擎簽名介面" value="唯一允許路徑；原生实现尚未完成" tone="blocked" />
        </MobileCard>
        <MobileCard
          title={t('transactionPassword')}
          detail="三段式密碼只授權當前已審閱的單筆交易簽名，不用於 Vault 解鎖、建立、恢復或跨設備恢復。密碼及授權狀態必須留在原生安全 UI 與原生記憶體。"
        />
        <MobileCard
          title="為何真實 Vault 操作仍受保護"
          detail="目前 Android 與 iOS 原生模組仍回報 isAvailable=false，所有秘密操作都會拒絕執行。這是刻意的安全保護：在原生密鑰保管、原始分片恢復、五鏈簽名及跨設備對抗測試完成前，不能讓真實資產依賴未完成的密鑰路徑。"
        />
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
