import React from 'react'
import { Text } from 'react-native'
import { useRouter } from 'expo-router'
import { Page, Heading, Card, Body, Eyebrow, ActionButton, StatusPill } from '../src/ui/components'
import { useNovaTheme } from '../src/ui/theme'
import { VaultShareReview } from '../src/security/VaultShareReview'

const profiles = ['2 / 3', '3 / 3', '3 / 5', '5 / 5', '5 / 8', '8 / 8']

export default function VaultScreen() {
  const { colors } = useNovaTheme()
  const router = useRouter()
  return <Page>
    <Heading title="Vault" subtitle="Your recovery shares are the only recovery authority for NovaX." />
    <Card>
      <Eyebrow>Current state</Eyebrow>
      <StatusPill label="Native Slipcore integration pending" tone="warning" />
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Vault is not initialized</Text>
      <Body muted>No shares have been created or recovered by this screen. Creation and recovery remain disabled until native Slipcore passes its full acceptance gates.</Body>
    </Card>
    <VaultShareReview />
    <Card>
      <Eyebrow>Supported recovery profiles</Eyebrow>
      <Body muted>The first number is the minimum number of shares required for recovery. The second is the total number generated.</Body>
      {profiles.map(profile => <Text key={profile} style={{ color: colors.text, fontSize: 15, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border }}>{profile}</Text>)}
      <Body muted>Non-Pro creation: 2/3 and 3/3. Pro creation: 3/5, 5/5, 5/8 and 8/8. Subscription expiry must not disable recovery of an existing Vault.</Body>
    </Card>
    <Card>
      <Eyebrow>Backup safety</Eyebrow>
      <Body>• One share per dedicated page.</Body>
      <Body>• Masked by default; reveal only by explicit action.</Body>
      <Body>• Re-mask on leaving, background, focus loss, and idle timeout.</Body>
      <Body>• No clipboard, screenshot, export, cloud, Bluetooth, NFC, or network transfer.</Body>
      <Body>• Master Secret and private keys never enter the UI.</Body>
    </Card>
    <ActionButton label="Create Vault · Not available yet" onPress={() => {}} disabled />
    <ActionButton label="Recover Vault · Not available yet" onPress={() => {}} disabled secondary />
    <ActionButton label="Back to home" onPress={() => router.replace('/')} secondary />
  </Page>
}
