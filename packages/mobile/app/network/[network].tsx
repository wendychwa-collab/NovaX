import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { MobileCard, MobileScreen, MobileStatus, MobileSectionLabel } from '../../src/components/MobileScreen'
import { MobileNavigation } from '../../src/components/MobileNavigation'
import { NovaXTheme as T } from '../../src/theme/tokens'
import { NOVAX_NETWORKS } from '../../src/config/wdk'
import { NetworkAddress } from '../../src/components/NetworkAddress'

type ActivityMode = 'receive' | 'send'

export default function ChainDetailScreen() {
  const { network: networkId } = useLocalSearchParams<{ network: string }>()
  const [mode, setMode] = useState<ActivityMode>('receive')
  const network = NOVAX_NETWORKS.find(item => item.id === networkId)
  if (!network) return <View style={s.page}><MobileScreen title="Network not found" subtitle="Select a supported chain from Wallet." /></View>
  return <View style={s.page}>
    <MobileScreen eyebrow="NovaX · Chain account" title={network.label} subtitle="本链独立收款、付款与完整交易记录">
      <MobileCard title="本链地址"><NetworkAddress network={network.id} label={network.label} /><MobileStatus label="Network ID" value={String(network.chainId)} /></MobileCard>
      <MobileSectionLabel>选择操作</MobileSectionLabel>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'receive' }} style={[s.action, mode === 'receive' && s.selected]} onPress={() => setMode('receive')}><Text style={s.actionTitle}>收款</Text><Text style={s.actionHint}>本链收款地址及所有收款记录</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'send' }} style={[s.action, mode === 'send' && s.selected]} onPress={() => setMode('send')}><Text style={s.actionTitle}>付款</Text><Text style={s.actionHint}>本链付款入口及所有付款记录</Text></Pressable>
      </View>
      {mode === 'receive' ? <>
        <MobileCard title="收款信息"><MobileStatus label="收款网络" value={network.label} tone="ready" /><MobileStatus label="收款地址" value="由本机钱包引擎提供" /><MobileStatus label="跨链地址混用" value="禁止" tone="blocked" /></MobileCard>
        <MobileSectionLabel>本链全部收款记录</MobileSectionLabel>
        <MobileCard title="收款记录"><MobileStatus label="链上历史索引" value="尚未接通" tone="pending" /><MobileStatus label="记录显示" value="索引接通后显示全部入账、确认数、时间、金额与交易哈希" /><MobileStatus label="当前结果" value="暂无已验证记录；不会用示例数据填充" tone="pending" /></MobileCard>
      </> : <>
        <MobileCard title="付款入口"><MobileStatus label="付款网络" value={network.label} tone="ready" /><MobileStatus label="交易签名" value="安全验收完成前保持锁定" tone="blocked" /><MobileStatus label="手续费与交易预览" value="待接通" tone="pending" /></MobileCard>
        <MobileSectionLabel>本链全部付款记录</MobileSectionLabel>
        <MobileCard title="付款记录"><MobileStatus label="链上历史索引" value="尚未接通" tone="pending" /><MobileStatus label="记录显示" value="索引接通后显示全部付款、状态、时间、金额、手续费与交易哈希" /><MobileStatus label="当前结果" value="暂无已验证记录；不会用示例数据填充" tone="pending" /></MobileCard>
      </>}
      <MobileCard title="记录完整性"><MobileStatus label="记录范围" value="仅当前链路，不混合其他网络" tone="ready" /><MobileStatus label="数据来源" value="链上可验证数据" /><MobileStatus label="虚构或模拟交易" value="禁止显示" tone="blocked" /></MobileCard>
    </MobileScreen>
    <MobileNavigation />
  </View>
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: T.color.canvas }, actions: { flexDirection: 'row', gap: 10, marginBottom: 14 }, action: { flex: 1, backgroundColor: T.color.surface, borderColor: T.color.border, borderWidth: 1, borderRadius: 14, padding: 14 }, selected: { borderColor: T.color.brand, backgroundColor: T.color.surfaceElevated }, actionTitle: { color: T.color.text, fontSize: 16, fontWeight: '800', marginBottom: 6 }, actionHint: { color: T.color.textSecondary, fontSize: 11, lineHeight: 16 } })
