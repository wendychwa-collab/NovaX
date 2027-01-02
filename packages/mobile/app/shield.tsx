import React from 'react'
import { Text } from 'react-native'
import { useRouter } from 'expo-router'
import { Page, Heading, Card, Body, Eyebrow, ActionButton, StatusPill } from '../src/ui/components'
import { useNovaTheme } from '../src/ui/theme'

export default function ShieldScreen() {
  const { colors } = useNovaTheme()
  const router = useRouter()
  return <Page>
    <Heading title="Nova Shield" subtitle="Clear explanations before you authorize an asset-affecting action." />
    <Card>
      <Eyebrow>Advisory engine</Eyebrow>
      <StatusPill label="Scanner integration pending" tone="warning" />
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>No transaction has been scanned</Text>
      <Body muted>We will never present an unperformed scan as a clean result. Current state means not checked, not safe.</Body>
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
