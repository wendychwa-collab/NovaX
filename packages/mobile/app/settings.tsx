import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Page, Heading, Card, Body, Eyebrow } from '../src/ui/components'
import { useNovaTheme, type ThemePreference } from '../src/ui/theme'

const choices: { value: ThemePreference; label: string; detail: string }[] = [
  { value: 'system', label: 'System', detail: 'Follow your device appearance' },
  { value: 'light', label: 'Light', detail: 'Bright surfaces and dark text' },
  { value: 'dark', label: 'Dark', detail: 'Dark surfaces and light text' },
]

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useNovaTheme()
  const router = useRouter()
  return <Page>
    <Heading title="Settings" subtitle="A calm, consistent experience in either appearance." />
    <Card>
      <Eyebrow>Appearance</Eyebrow>
      {choices.map(choice => {
        const selected = preference === choice.value
        return <Pressable key={choice.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          onPress={() => setPreference(choice.value)}
          style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{choice.label}</Text>
            <Body muted>{choice.detail}</Body>
          </View>
          <Text style={{ color: selected ? colors.accent : colors.secondary, fontWeight: '800' }}>{selected ? 'Selected' : '○'}</Text>
        </Pressable>
      })}
    </Card>
    <Card>
      <Eyebrow>Privacy</Eyebrow>
      <Body>Vault shares and secret material stay within the local native security boundary. This screen does not provide export, cloud backup, wireless transfer, or share-sheet controls.</Body>
    </Card>
    <Text onPress={() => router.replace('/')} style={{ color: colors.accent, fontWeight: '700', paddingVertical: 12 }}>Back to home</Text>
  </Page>
}
