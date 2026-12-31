import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
import { NOVAX_NETWORKS } from '../src/config/wdk'

export default function SettingsScreen() {
  const { t, language } = useNovaXTranslation()
  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NovaX · Preferences" title={t('settingsTitle')} subtitle={t('settingsSubtitle')}>
        <MobileCard title={t('securityPrivacy')}>
          <MobileStatus label={t('autoLock')} value={t('basicProtection')} tone="ready" />
          <MobileStatus label={t('biometrics')} value={t('deviceManaged')} />
          <MobileStatus label={t('cloudBackup')} value={t('unsupported')} tone="blocked" />
          <MobileStatus label="Secret telemetry / cloud sync" value="Prohibited" tone="blocked" />
        </MobileCard>
        <MobileCard title="NovaX Vault">
          <MobileStatus label="Security test mode" value="Available" tone="ready" />
          <MobileStatus label="Native secret operations" value="Fail-closed" tone="blocked" />
          <MobileStatus label={t('vaultRecovery')} value={t('originalSharesOnly')} tone="ready" />
          <MobileStatus label="Ordinary BIP-39 Vault recovery" value="Forbidden" tone="blocked" />
        </MobileCard>
        <MobileSectionLabel>Test network configuration</MobileSectionLabel>
        {NOVAX_NETWORKS.map(network => (
          <MobileCard key={network.id} title={network.label}>
            <MobileStatus label="Configured network ID" value={String(network.chainId)} tone="ready" />
            <MobileStatus label="Mainnet signing" value="Not enabled" tone="blocked" />
          </MobileCard>
        ))}
        <MobileCard title={t('app')}>
          <MobileStatus label={t('primaryPlatforms')} value={t('androidIos')} tone="ready" />
          <MobileStatus label={t('webExtension')} value={t('deferred')} />
          <MobileStatus label="Detected language" value={language} tone="ready" />
        </MobileCard>
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
