import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { NOVAX_NETWORKS } from '../src/config/wdk'
import { useNovaXTranslation } from '../src/i18n'

export default function ReceiveScreen() {
  const { t } = useNovaXTranslation()
  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NovaX · Receive" title={t('receiveTitle')} subtitle={t('receiveSubtitle')}>
        <MobileCard title="收款前確認">
          <MobileStatus label="網絡選擇" value="五鏈測試網" tone="ready" />
          <MobileStatus label="地址來源" value="本機錢包引擎" />
          <MobileStatus label="跨鏈地址混用" value="禁止" tone="blocked" />
        </MobileCard>
        <MobileSectionLabel>Choose a network</MobileSectionLabel>
        {NOVAX_NETWORKS.map(network => (
          <MobileCard key={network.id} title={network.label}>
            <MobileStatus label="Network / Chain ID" value={String(network.chainId)} />
            <MobileStatus label={t('address')} value={t('waitingAddress')} />
          </MobileCard>
        ))}
        <MobileCard title={t('safetyTip')} detail={t('receiveSafety')}>
          <MobileStatus label="地址顯示" value="等待本機引擎提供" />
          <MobileStatus label="假地址 / 示例地址" value="不會生成" tone="blocked" />
        </MobileCard>
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
