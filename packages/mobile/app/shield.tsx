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
          <MobileStatus label={t('addressRisk')} value={t('notConnected')} />
          <MobileStatus label={t('contractParsing')} value={t('notConnected')} />
          <MobileStatus label={t('simulation')} value={t('notConnected')} />
        </MobileCard>
        <MobileSectionLabel>Security gates</MobileSectionLabel>
        <MobileCard title="Address & network validation">
          <MobileStatus label="Chain / network identity" value="Exact ID required" tone="ready" />
          <MobileStatus label="Address format validation" value="Integration pending" />
          <MobileStatus label="RPC identity verification" value="Testnet checks defined" tone="ready" />
        </MobileCard>
        <MobileCard title={t('signingProtection')} detail={t('shieldSigning')}>
          <MobileStatus label="WDK raw private-key signer" value="Forbidden for Vault" tone="blocked" />
          <MobileStatus label="Native transaction parser" value="Pending" />
          <MobileStatus label="One-shot three-part authorization" value="Native implementation pending" />
        </MobileCard>
        <MobileCard title={t('networkStatus')} detail={t('shieldStatus')} />
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
