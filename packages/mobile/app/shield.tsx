import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'

export default function ShieldScreen() {
  const { t } = useNovaXTranslation()
  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NovaX Shield · Protection" title={t('shieldTitle')} subtitle={t('shieldSubtitle')}>
        <MobileCard title={t('riskEngine')}>
          <MobileStatus label={t('addressRisk')} value="風險資料源尚未接入" />
          <MobileStatus label={t('contractParsing')} value="原生交易解析尚未接入" />
          <MobileStatus label={t('simulation')} value="鏈上模拟器尚未接入" />
        </MobileCard>
        <MobileSectionLabel>Security gates</MobileSectionLabel>
        <MobileCard title="Address & network validation">
          <MobileStatus label="Chain / network identity" value="Exact ID required" tone="ready" />
          <MobileStatus label="Address format validation" value="共享策略已建立；需接入交易入口" />
          <MobileStatus label="RPC identity verification" value="測試網身份檢查已建立" tone="ready" />
        </MobileCard>
        <MobileCard title={t('signingProtection')} detail={t('shieldSigning')}>
          <MobileStatus label="WDK raw private-key signer" value="Forbidden for Vault" tone="blocked" />
          <MobileStatus label="Unknown / unparsed transaction" value="Shield 顯示高嚴重度告警；原生 Vault 簽名器獨立拒絕無法驗證的內容" tone="pending" />
          <MobileStatus label="Canonical payload + signed receipt" value="尚未接通；收據用於風險說明，不是交易授權或攔截條件" tone="pending" />
          <MobileStatus label="One-shot three-part authorization" value="原生實作尚未完成" />
        </MobileCard>
        <MobileCard title="Shield 告警原則（非交易閘門）" detail="Shield 只回報風險等級與原因。未知／未解析內容、地址或金額異常、風險服務失敗、模擬失敗及高風險合約都只能形成告警，不得由 Shield 否決、攔截或延遲轉帳。交易是否可簽名，必須由原生 Vault 簽名器獨立檢查 canonical payload、帳戶、鏈／網絡身份與當筆用戶授權。此原生簽名器目前尚未完成，因此真實轉帳仍保持關閉；這不是 Shield 風險告警的封鎖。" />
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
