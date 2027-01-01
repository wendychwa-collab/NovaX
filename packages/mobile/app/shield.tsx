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
          <MobileStatus label="Unknown / unparsed transaction" value="拒絕簽名與廣播" tone="blocked" />
          <MobileStatus label="Canonical payload + signed receipt" value="尚未接通原始交易解析與收據驗證" tone="blocked" />
          <MobileStatus label="One-shot three-part authorization" value="原生實作尚未完成" />
        </MobileCard>
        <MobileCard title="交易執行閘門" detail="現有共享策略已改為 fail-closed：未知、未解析、地址或金額無法驗證的交易會被阻止；可審閱交易必須由連接的確認介面明確回傳同意。手機端確認介面與地址風險、合約解析、交易模擬仍未完成，因此目前不能宣稱完整 Shield 已接通。" />
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
