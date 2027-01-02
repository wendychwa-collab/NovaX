import React, { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Page, Heading, Card, Body, Eyebrow, ActionButton, StatusPill } from '../src/ui/components'
import { useNovaTheme } from '../src/ui/theme'
import { NOVAX_CHAINS, evaluateShieldDemo } from '../src/security/dashboardModel'

export default function ShieldScreen() {
  const { colors } = useNovaTheme()
  const router = useRouter()
  const [selectedChain, setSelectedChain] = useState('ethereum')
  const [reviewed, setReviewed] = useState(false)
  const result = reviewed ? evaluateShieldDemo(selectedChain) : null
  return <Page>
    <Heading title="Nova Shield" subtitle="Clear explanations before you authorize an asset-affecting action." />
    <Card>
      <Eyebrow>Advisory engine</Eyebrow>
      <StatusPill label="Live scanner integration pending" tone="warning" />
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Local interaction preview</Text>
      <Body muted>Choose a network and run a local policy sample. This is not a live contract scan or a network security verdict.</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {NOVAX_CHAINS.map(chain => <Pressable key={chain.id} accessibilityRole="button"
          accessibilityState={{ selected: selectedChain === chain.id }}
          onPress={() => { setSelectedChain(chain.id); setReviewed(false) }}
          style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: selectedChain === chain.id ? colors.accent : colors.border, backgroundColor: selectedChain === chain.id ? colors.muted : colors.surface }}>
          <Text style={{ color: colors.text, fontWeight: '600' }}>{chain.ticker}</Text>
        </Pressable>)}
      </View>
      <ActionButton label="Run local demo review" onPress={() => setReviewed(true)} />
      {result ? <View style={{ gap: 8 }}>
        <StatusPill label={`Demo severity: ${result.severity}`} tone="warning" />
        <Body>Decision: {result.decision} · Blocking: {String(result.blocking)}</Body>
        <Body muted>這是本地測試資料，不代表真實鏈上掃描結果。正式 Shield 只提供警告與風險解釋，不會攔截或取消使用者的轉帳意圖。</Body>
      </View> : null}
    </Card>
    <Card>
      <Eyebrow>What Shield will explain</Eyebrow>
      <Body>• Suspicious or impersonating token contracts.</Body>
      <Body>• Risky approvals, allowance scope, and spender identity.</Body>
      <Body>• Contract permissions and unusual mint or control privileges.</Body>
      <Body>• Signature and QR authorization intent.</Body>
      <Body>• Broadcast and confirmation evidence when available.</Body>
    </Card>
    <Card>
      <Eyebrow>Advisory-only guarantee</Eyebrow>
      <StatusPill label="Does not block transfer intent" tone="success" />
      <Body>Shield displays severity, evidence, and plain-language reasons. It does not silently intercept, rewrite, cancel, or block the user's transfer intent. The user makes the explicit decision.</Body>
    </Card>
    <ActionButton label="Back to home" onPress={() => router.replace('/')} secondary />
  </Page>
}
