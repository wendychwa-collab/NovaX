import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { NOVAX_NETWORKS } from '../src/config/wdk'
import { useNovaXTranslation } from '../src/i18n'

export default function ActivityScreen() {
  const { t } = useNovaXTranslation()
  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NovaX · On-chain records" title={t('activityTitle')} subtitle={t('activitySubtitle')}>
        <MobileCard title="Transaction overview">
          <MobileStatus label="Pending" value="0" tone="pending" />
          <MobileStatus label="Confirmed" value="0" tone="ready" />
          <MobileStatus label="Failed" value="0" tone="blocked" />
          <MobileStatus label="History indexer" value="Not connected" />
        </MobileCard>
        <MobileSectionLabel>Network activity</MobileSectionLabel>
        {NOVAX_NETWORKS.map(network => (
          <MobileCard key={network.id} title={network.label}>
            <MobileStatus label="Network ID" value={String(network.chainId)} />
            <MobileStatus label="Latest indexed transaction" value="Not available" />
          </MobileCard>
        ))}
        <MobileCard title={t('noActivity')} detail={t('activityPending')}>
          <MobileStatus label="Sample transactions" value="Never displayed" tone="blocked" />
          <MobileStatus label="Final status source" value="On-chain receipt only" />
        </MobileCard>
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
