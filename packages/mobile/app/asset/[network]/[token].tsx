import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { MobileScreen } from '../../../src/components/MobileScreen'
import { MobileNavigation } from '../../../src/components/MobileNavigation'
import { NetworkAddress } from '../../../src/components/NetworkAddress'
import { NovaXTheme as T } from '../../../src/theme/tokens'
import { NOVAX_NETWORKS } from '../../../src/config/wdk'

type Mode = 'receive' | 'send'
const USDT: Record<string, { standard: string; address: string } | null> = {
  ethereum: { standard: 'ERC-20 · Ethereum Mainnet', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7' },
  tron: { standard: 'TRC-20 · TRON Mainnet', address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' },
  solana: { standard: 'SPL · Solana Mainnet', address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB' },
  bnb: null,
  bitcoin: null
}
const NATIVE: Record<string, string> = { ethereum: 'ETH', bnb: 'tBNB', tron: 'TRX', bitcoin: 'tBTC', solana: 'SOL' }

export default function TokenDetailScreen() {
  const { network: networkId, token } = useLocalSearchParams<{ network: string; token: string }>()
  const [mode, setMode] = useState<Mode>('receive')
  const network = NOVAX_NETWORKS.find(item => item.id === networkId)
  if (!network) return <View style={s.page}><MobileScreen title="Network not found" /></View>
  const isUsdt = token === 'usdt'
  const contract = isUsdt ? USDT[network.id] : null
  const symbol = isUsdt ? 'USDT' : NATIVE[network.id]

  return <View style={s.page}>
    <MobileScreen eyebrow={network.label + ' · ASSET'} title={isUsdt ? 'Tether USD₮' : symbol} subtitle="单一资产页面 · 仅显示当前链与当前币种的数据。">
      <View style={s.card}>
        <Text style={s.label}>资产余额</Text>
        <Text style={s.balance}>— {symbol}</Text>
        <Text style={s.note}>该资产的实时余额读取尚未接通；不会用其他 Token 或模拟数据填充。</Text>
      </View>
      <View style={s.card}>
        <Text style={s.section}>合约 / 资产标识</Text>
        {isUsdt && contract ? <>
          <Text style={s.label}>{contract.standard}</Text>
          <Text selectable style={s.address}>{contract.address}</Text>
          <Text style={s.warning}>这是发行方登记的主网地址。NovaX 当前连接测试网，严禁将主网 USDT 发送至测试网地址，也不可将测试网代币当作真实 USDT。</Text>
          <Text style={s.note}>官方来源：Tether Supported Protocols。状态：本地登记值；自动监测与自动更新服务尚未上线。</Text>
        </> : isUsdt ? <Text style={s.note}>发行方官方支持列表未提供此链的原生 USD₮ 合约地址，因此不显示第三方包装或同名代币地址。</Text> : <Text style={s.note}>原生币不使用 Token 智能合约地址。</Text>}
      </View>
      <View style={s.actions}>
        <Pressable style={[s.action, mode === 'receive' && s.selected]} onPress={() => setMode('receive')}><Text style={s.actionText}>收款</Text></Pressable>
        <Pressable style={[s.action, mode === 'send' && s.selected]} onPress={() => setMode('send')}><Text style={s.actionText}>付款</Text></Pressable>
      </View>
      <View style={s.card}>
        {mode === 'receive' ? <>
          <Text style={s.section}>收款 · {symbol}</Text>
          <Text style={s.warning}>当前是测试网账户。仅在该 Token 的测试网合约经过核验后才能接收；下方地址只是本链钱包地址，并不代表已支持该 Token。</Text>
          <NetworkAddress network={network.id} label={network.label + ' 钱包地址'} />
        </> : <>
          <Text style={s.section}>付款 · {symbol}</Text>
          <Text style={s.warning}>付款暂未开放。必须先接通该 Token 的余额、交易构建、NovaX Shield 风险审查、原生签名与广播验收。</Text>
        </>}
      </View>
      <View style={s.card}>
        <Text style={s.section}>该 Token 的收款与付款记录</Text>
        <Text style={s.note}>交易历史索引尚未接通。完成后仅显示 {network.label} 上 {symbol} 的记录，按时间排序并显示待确认、成功或失败状态；目前不展示虚构记录。</Text>
      </View>
    </MobileScreen>
    <MobileNavigation />
  </View>
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.color.canvas },
  card: { backgroundColor: T.color.surface, borderColor: T.color.border, borderWidth: 1, borderRadius: 18, padding: 17, marginBottom: 13 },
  label: { color: T.color.textMuted, fontSize: 11, marginBottom: 7 },
  balance: { color: T.color.text, fontSize: 27, fontWeight: '800' },
  section: { color: T.color.text, fontSize: 15, fontWeight: '800', marginBottom: 10 },
  address: { color: T.color.brandStrong, fontSize: 12, lineHeight: 19 },
  note: { color: T.color.textSecondary, fontSize: 11, lineHeight: 18, marginTop: 8 },
  warning: { color: T.color.warning, fontSize: 11, lineHeight: 18, marginBottom: 10 },
  actions: { flexDirection: 'row', gap: 12, marginBottom: 13 },
  action: { flex: 1, borderWidth: 1, borderColor: T.color.border, backgroundColor: T.color.surface, borderRadius: 13, padding: 15, alignItems: 'center' },
  selected: { borderColor: T.color.brand, backgroundColor: '#1b2b3d' },
  actionText: { color: T.color.text, fontSize: 14, fontWeight: '800' }
})
