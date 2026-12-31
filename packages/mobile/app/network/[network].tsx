import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../../src/components/MobileScreen'
import { MobileNavigation } from '../../src/components/MobileNavigation'
import { NovaXTheme as T } from '../../src/theme/tokens'
import { NOVAX_NETWORKS } from '../../src/config/wdk'
import { useNovaXTranslation } from '../../src/i18n'
import { NetworkAddress } from '../../src/components/NetworkAddress'

export default function ChainDetailScreen() {
  const { network: networkId } = useLocalSearchParams<{ network: string }>()
  const { t } = useNovaXTranslation()
  const network = NOVAX_NETWORKS.find(item => item.id === networkId)
  if (!network) return <View style={s.page}><MobileScreen title="Network not found" subtitle="Select a supported chain from Wallet." /></View>
  return <View style={s.page}>
    <MobileScreen eyebrow="NovaX · Chain account" title={network.label} subtitle="本链专属收款、付款与交易记录">
      <MobileCard title="本链地址"><NetworkAddress network={network.id} label={network.label} /><MobileStatus label="Network ID" value={String(network.chainId)} /></MobileCard>
      <MobileSectionLabel>本链操作</MobileSectionLabel>
      <View style={s.actions}>
        <Pressable style={s.action} onPress={() => router.push({ pathname: '/receive', params: { network: network.id } })}><Text style={s.actionTitle}>收款</Text><Text style={s.actionHint}>显示本链收款地址与收款记录</Text></Pressable>
        <Pressable style={s.action} onPress={() => router.push({ pathname: '/send', params: { network: network.id } })}><Text style={s.actionTitle}>付款</Text><Text style={s.actionHint}>发起本链付款并查看付款记录</Text></Pressable>
      </View>
      <MobileSectionLabel>本链收款与付款记录</MobileSectionLabel>
      <MobileCard title="收款记录"><MobileStatus label="记录来源" value="链上交易索引尚未接通" /><MobileStatus label="记录状态" value="暂无可验证记录" tone="pending" /></MobileCard>
      <MobileCard title="付款记录"><MobileStatus label="记录来源" value="链上交易索引尚未接通" /><MobileStatus label="记录状态" value="暂无可验证记录" tone="pending" /></MobileCard>
      <MobileCard title="记录完整性"><MobileStatus label="展示规则" value="只显示该链可验证的链上记录" tone="ready" /><MobileStatus label="示例或虚构交易" value="禁止显示" tone="blocked" /></MobileCard>
    </MobileScreen>
    <MobileNavigation />
  </View>
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas }, actions: { flexDirection: 'row', gap: 10, marginBottom: 14 }, action: { flex: 1, backgroundColor: T.color.surface, borderColor: T.color.border, borderWidth: 1, borderRadius: 14, padding: 14 }, actionTitle: { color: T.color.text, fontSize: 16, fontWeight: '800', marginBottom: 6 }, actionHint: { color: T.color.textSecondary, fontSize: 11, lineHeight: 16 } })
