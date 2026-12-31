import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { NOVAX_NETWORKS } from '../src/config/wdk'
import { useNovaXTranslation } from '../src/i18n'

export default function SendScreen() {
  const { t } = useNovaXTranslation()
  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NovaX · Transaction flow" title={t('fiveChainPending')} subtitle={t('sendPending')}>
        <MobileCard title="交易前檢查 · Pre-flight">
          <MobileStatus label="網絡身份與 Chain ID" value="逐鏈驗證中" tone="pending" />
          <MobileStatus label="收款地址與格式檢查" value="尚未驗收" tone="pending" />
          <MobileStatus label="餘額與手續費估算" value="尚未驗收" tone="pending" />
          <MobileStatus label="原生交易解析與審閱" value="尚未接通；未知交易拒絕簽名" tone="blocked" />
          <MobileStatus label="Shield 風險評估與模擬" value="風險資料源／合約解析／模擬器未接通，付款保持阻止" tone="blocked" />
          <MobileStatus label="Canonical unsigned transaction" value="尚未建立與綁定；Shield 不允許進入簽名" tone="blocked" />
          <MobileStatus label="Vault 原生簽名" value="安全鎖定" tone="blocked" />
        </MobileCard>
        <MobileSectionLabel>Supported test networks</MobileSectionLabel>
        {NOVAX_NETWORKS.map(network => (
          <MobileCard key={network.id} title={network.label}>
            <MobileStatus label="Network ID" value={String(network.chainId)} />
            <MobileStatus label="Transaction signing" value="Not yet accepted" tone="blocked" />
          </MobileCard>
        ))}
        <MobileCard title="WDK / Vault 隔離">
          <MobileStatus label="WDK 私鑰匯入介面" value="Vault 禁止使用" tone="blocked" />
          <MobileStatus label="原生引擎簽名結果" value="尚未接通；秘密不可經 JS bridge" tone="blocked" />
          <MobileStatus label="WDK 廣播已授權簽名結果" value="待整合" />
        </MobileCard>
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas } })
