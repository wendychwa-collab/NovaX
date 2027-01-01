import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'

export default function SwapScreen() {
  const { t } = useNovaXTranslation()
  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NovaX · Swap" title={t('swapTitle')} subtitle={t('swapSubtitle')}>
        <MobileCard title={t('swapService')}>
          <MobileStatus label={t('liveQuote')} value={t('notConnected')} />
          <MobileStatus label={t('routeSlippage')} value={t('notConnected')} />
          <MobileStatus label="Token / asset metadata" value="待接入" />
          <MobileStatus label={t('signing')} value={t('waitingSigning')} tone="blocked" />
        </MobileCard>
        <MobileSectionLabel>Execution pipeline</MobileSectionLabel>
        <MobileCard title="1 · Quote & route">
          <MobileStatus label="價格來源與時間戳" value="尚未接入" />
          <MobileStatus label="路由模擬" value="尚未接入" />
        </MobileCard>
        <MobileCard title="2 · Transaction review">
          <MobileStatus label="原生交易解析" value="尚未驗收" />
          <MobileStatus label="Shield 風險評估" value="尚未接入" />
        </MobileCard>
        <MobileCard title="3 · Native authorization">
          <MobileStatus label="Vault 私鑰交給 WDK" value="永不允許" tone="blocked" />
          <MobileStatus label="原生簽名與單筆授權" value="待完成" />
        </MobileCard>
        <MobileCard title={t('securityPrinciple')} detail={t('swapSecurity')} />
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
