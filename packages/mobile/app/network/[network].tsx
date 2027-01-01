import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { MobileScreen } from '../../src/components/MobileScreen'
import { MobileNavigation } from '../../src/components/MobileNavigation'
import { NovaXTheme as T } from '../../src/theme/tokens'
import { NOVAX_NETWORKS } from '../../src/config/wdk'
import { NetworkAddress } from '../../src/components/NetworkAddress'
import { NetworkBalance } from '../../src/components/NetworkBalance'

type ActionMode = 'receive' | 'send'
const USDT_MAINNET: Record<string, { standard: string; address: string } | null> = {
 ethereum: { standard: 'ERC-20 · Ethereum Mainnet', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7' },
 tron: { standard: 'TRC-20 · TRON Mainnet', address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' },
 solana: { standard: 'SPL · Solana Mainnet', address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB' },
 bnb: null, bitcoin: null
}

export default function ChainDetailScreen() {
  const { network: networkId } = useLocalSearchParams<{ network: string }>()
  const [mode, setMode] = useState<ActionMode>('receive')
  const network = NOVAX_NETWORKS.find(item => item.id === networkId)

  if (!network) return <View style={s.page}><MobileScreen title="Network not found" subtitle="Select a supported chain from Wallet." /></View>

  return (
    <View style={s.page}>
      <MobileScreen eyebrow="NOVAX · TESTNET ACCOUNT" title={network.label} subtitle="资产、收款、付款与本链活动，集中管理。">
        <View style={s.assetCard}>
          <View style={s.assetTop}>
            <View style={s.chainMark}><Text style={s.chainMarkText}>{network.label.slice(0, 1)}</Text></View>
            <View style={s.chainMeta}><Text style={s.chainName}>{network.label}</Text><Text style={s.chainType}>独立测试网络账户</Text></View>
            <View style={s.networkPill}><Text style={s.networkPillText}>TESTNET</Text></View>
          </View>
          <Text style={s.balanceCaption}>原生资产余额</Text>
          <NetworkBalance network={network.id} />
          <View style={s.addressBlock}>
            <Text style={s.addressLabel}>钱包地址</Text>
            <NetworkAddress network={network.id} label={network.label} />
          </View>
          <Text style={s.chainId}>网络识别 · Chain ID {String(network.chainId)}</Text>
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>本链币种与 Token</Text>
          <Text style={s.sectionHint}>按链独立核验</Text>
        </View>
        <Pressable style={s.tokenCard} onPress={() => router.push({ pathname: '/asset/[network]/[token]', params: { network: network.id, token: 'native' } })}>
          <View style={s.tokenMeta}><Text style={s.tokenName}>原生资产 · {({ethereum:'ETH',bnb:'tBNB',tron:'TRX',bitcoin:'tBTC',solana:'SOL'} as Record<string,string>)[network.id]}</Text><Text style={s.tokenSub}>原生币无智能合约地址</Text></View>
          <Text style={s.tokenArrow}>›</Text>
        </Pressable>
        {USDT_MAINNET[network.id] ? (
          <Pressable style={s.tokenCard} onPress={() => router.push({ pathname: '/asset/[network]/[token]', params: { network: network.id, token: 'usdt' } })}>
            <View style={s.tokenMeta}><Text style={s.tokenName}>Tether USD₮ · USDT</Text><Text style={s.tokenSub}>{USDT_MAINNET[network.id]!.standard} · 官方主网合约</Text><Text selectable style={s.contractAddress}>{USDT_MAINNET[network.id]!.address}</Text><Text style={s.mainnetWarning}>仅为官方主网登记地址；当前测试网不可用于收发。</Text></View>
            <Text style={s.tokenArrow}>›</Text>
          </Pressable>
        ) : (
          <View style={s.tokenCard}><View style={s.tokenMeta}><Text style={s.tokenName}>USDT · 暂无官方原生部署登记</Text><Text style={s.tokenSub}>不显示未经发行方核实的第三方包装代币地址。</Text></View></View>
        )}
        <View style={s.actionRow}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'receive' }} style={[s.actionButton, mode === 'receive' && s.actionSelected]} onPress={() => setMode('receive')}>
            <Text style={s.actionIcon}>↓</Text><Text style={s.actionTitle}>收款</Text><Text style={s.actionSub}>接收资产</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === 'send' }} style={[s.actionButton, mode === 'send' && s.actionSelected]} onPress={() => setMode('send')}>
            <Text style={s.actionIcon}>↑</Text><Text style={s.actionTitle}>付款</Text><Text style={s.actionSub}>发送资产</Text>
          </Pressable>
        </View>

        <View style={s.operationCard}>
          {mode === 'receive' ? (
            <>
              <Text style={s.operationTitle}>收款 · {network.label}</Text>
              <Text style={s.operationText}>请仅使用此网络对应的地址接收资产。转入其他网络的资产可能无法找回。</Text>
              <View style={s.operationInfo}><Text style={s.operationLabel}>当前收款地址</Text><NetworkAddress network={network.id} label={network.label} /></View>
              <Text style={s.operationFoot}>地址由本机钱包引擎提供；请在转账前再次核对网络。</Text>
            </>
          ) : (
            <>
              <Text style={s.operationTitle}>付款 · {network.label}</Text>
              <Text style={s.operationText}>付款流程仍处于安全验收阶段。当前不会请求签名，也不会广播交易。</Text>
              <View style={s.lockedRow}><Text style={s.lockIcon}>⌑</Text><View style={s.lockText}><Text style={s.lockTitle}>付款签名暂未开放</Text><Text style={s.lockSub}>待原生交易审阅、Shield 检查与 Vault 签名验收通过后启用。</Text></View></View>
            </>
          )}
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>本链交易活动</Text>
          <Text style={s.sectionHint}>仅显示此网络</Text>
        </View>
        <View style={s.activityCard}>
          <View style={s.activityHeading}><Text style={s.activityTabActive}>全部收款与付款</Text><Text style={s.activityTab}>本链记录</Text></View>
          <View style={s.emptyIcon}><Text style={s.emptyIconText}>↕</Text></View>
          <Text style={s.emptyTitle}>交易记录暂不可用</Text>
          <Text style={s.emptyText}>记录展示模块尚未接通。完成接入后，将在这里按时间显示本链收款与付款记录及交易状态；不会使用模拟数据。</Text>
        </View>
        <Text style={s.footerNote}>NovaX · 本链数据独立显示 · 测试网模式</Text>
      </MobileScreen>
      <MobileNavigation />
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.color.canvas },
  assetCard: { backgroundColor: '#111d2b', borderColor: '#2a3c50', borderWidth: 1, borderRadius: 22, padding: 18, marginBottom: 16 },
  assetTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  chainMark: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#263b51', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  chainMarkText: { color: T.color.brandStrong, fontSize: 19, fontWeight: '800' },
  chainMeta: { flex: 1 },
  chainName: { color: T.color.text, fontSize: 16, fontWeight: '800' },
  chainType: { color: T.color.textMuted, fontSize: 11, marginTop: 4 },
  networkPill: { borderWidth: 1, borderColor: '#456b59', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  networkPillText: { color: T.color.success, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  balanceCaption: { color: T.color.textSecondary, fontSize: 12, marginBottom: 7 },
  addressBlock: { borderTopWidth: 1, borderTopColor: T.color.border, marginTop: 14, paddingTop: 13 },
  addressLabel: { color: T.color.textMuted, fontSize: 11, marginBottom: 6 },
  chainId: { color: T.color.textMuted, fontSize: 10, marginTop: 12 },
  tokenCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.color.surface, borderColor: T.color.border, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 9 },\n  tokenMeta: { flex: 1 },\n  tokenName: { color: T.color.text, fontSize: 13, fontWeight: '800', marginBottom: 4 },\n  tokenSub: { color: T.color.textMuted, fontSize: 10, lineHeight: 15 },\n  contractAddress: { color: T.color.brandStrong, fontSize: 10, lineHeight: 16, marginTop: 6 },\n  mainnetWarning: { color: T.color.warning, fontSize: 10, lineHeight: 15, marginTop: 5 },\n  tokenArrow: { color: T.color.brandStrong, fontSize: 24, paddingLeft: 8 },\n  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  actionButton: { flex: 1, minHeight: 94, borderRadius: 17, backgroundColor: T.color.surface, borderWidth: 1, borderColor: T.color.border, padding: 14, alignItems: 'center', justifyContent: 'center' },
  actionSelected: { backgroundColor: '#1b2b3d', borderColor: T.color.brand },
  actionIcon: { color: T.color.brandStrong, fontSize: 24, fontWeight: '700', marginBottom: 3 },
  actionTitle: { color: T.color.text, fontSize: 15, fontWeight: '800' },
  actionSub: { color: T.color.textMuted, fontSize: 10, marginTop: 4 },
  operationCard: { backgroundColor: T.color.surface, borderColor: T.color.border, borderWidth: 1, borderRadius: 18, padding: 17, marginBottom: 24 },
  operationTitle: { color: T.color.text, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  operationText: { color: T.color.textSecondary, fontSize: 12, lineHeight: 19, marginBottom: 14 },
  operationInfo: { backgroundColor: '#0b1420', borderRadius: 12, padding: 12 },
  operationLabel: { color: T.color.textMuted, fontSize: 10, marginBottom: 7 },
  operationFoot: { color: T.color.textMuted, fontSize: 10, lineHeight: 16, marginTop: 10 },
  lockedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#241e22', borderRadius: 12, padding: 13 },
  lockIcon: { color: T.color.warning, fontSize: 23 },
  lockText: { flex: 1 },
  lockTitle: { color: T.color.text, fontSize: 13, fontWeight: '800', marginBottom: 4 },
  lockSub: { color: T.color.textSecondary, fontSize: 10, lineHeight: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { color: T.color.text, fontSize: 17, fontWeight: '800' },
  sectionHint: { color: T.color.textMuted, fontSize: 10 },
  activityCard: { backgroundColor: T.color.surface, borderWidth: 1, borderColor: T.color.border, borderRadius: 18, padding: 16, alignItems: 'center' },
  activityHeading: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: T.color.border, paddingBottom: 12, marginBottom: 20 },
  activityTabActive: { color: T.color.brandStrong, fontSize: 12, fontWeight: '800' },
  activityTab: { color: T.color.textMuted, fontSize: 12 },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1b2a3a', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyIconText: { color: T.color.brand, fontSize: 24 },
  emptyTitle: { color: T.color.text, fontSize: 14, fontWeight: '800', marginBottom: 6 },
  emptyText: { color: T.color.textSecondary, fontSize: 11, lineHeight: 18, textAlign: 'center' },
  footerNote: { color: T.color.textMuted, fontSize: 10, textAlign: 'center', marginTop: 12, marginBottom: 10 }
})
