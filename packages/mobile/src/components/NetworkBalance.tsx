import React, { useEffect, useState } from 'react'
import { Text, View, StyleSheet } from 'react-native'
import { BaseAsset, useBalance } from '@tetherto/wdk-react-native-core'
import type { NovaXChain } from '@novax/wallet-core/mobile-contract'
import { verifyTestnetEndpoint } from '../config/wdk'

const NATIVE_ASSETS: Record<NovaXChain, { symbol: string; name: string; decimals: number }> = {
  ethereum: { symbol: 'ETH', name: 'Sepolia Ether', decimals: 18 },
  bnb: { symbol: 'tBNB', name: 'BNB Testnet', decimals: 18 },
  tron: { symbol: 'TRX', name: 'TRON Shasta', decimals: 6 },
  bitcoin: { symbol: 'tBTC', name: 'Bitcoin Testnet', decimals: 8 },
  solana: { symbol: 'SOL', name: 'Solana Devnet', decimals: 9 }
}

function formatUnits(value: string | null | undefined, decimals: number): string {
  if (value == null) return '—'
  try {
    const amount = BigInt(value)
    const base = 10n ** BigInt(decimals)
    const whole = amount / base
    const fraction = (amount % base).toString().padStart(decimals, '0').replace(/0+$/, '')
    return fraction ? `${whole}.${fraction}` : whole.toString()
  } catch {
    return '—'
  }
}

export function NetworkBalance({ network }: { network: NovaXChain }) {
  const [identityVerified, setIdentityVerified] = useState(false)
  const [identityError, setIdentityError] = useState<string | null>(null)
  const native = NATIVE_ASSETS[network]
  const asset = new BaseAsset({
    id: `novax-native-${network}`,
    network,
    symbol: native.symbol,
    name: native.name,
    decimals: native.decimals,
    isNative: true
  })
  const balance = useBalance(0, asset, { enabled: identityVerified, refetchInterval: 30000 })

  useEffect(() => {
    let active = true
    setIdentityVerified(false)
    setIdentityError(null)
    verifyTestnetEndpoint(network).then(() => {
      if (active) setIdentityVerified(true)
    }).catch(error => {
      if (active) setIdentityError(error instanceof Error ? error.message : '测试网络身份验证失败')
    })
    return () => { active = false }
  }, [network])

  const value = balance.data?.success
    ? `${formatUnits(balance.data.balance, native.decimals)} ${native.symbol}`
    : identityError
      ? '网络验证失败'
      : balance.isLoading || !identityVerified
        ? '读取中…'
        : '暂不可用'

  return <View style={styles.row}>
    <Text style={styles.label}>原生余额</Text>
    <Text style={styles.value}>{value}</Text>
    {identityError ? <Text style={styles.error}>{identityError}</Text> : null}
  </View>
}

const styles = StyleSheet.create({
  row: { backgroundColor: '#0c1623', borderRadius: 10, padding: 11, marginTop: -4, marginBottom: 10 },
  label: { color: '#8298af', fontSize: 11, marginBottom: 4 },
  value: { color: '#e5f0fb', fontSize: 14, fontWeight: '700' },
  error: { color: '#e6a4a4', fontSize: 10, marginTop: 4 }
})
