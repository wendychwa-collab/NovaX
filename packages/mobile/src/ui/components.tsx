import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { useNovaTheme } from './theme'

export function Page({ children }: { children: React.ReactNode }) {
  const { colors } = useNovaTheme()
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.page}>{children}</ScrollView>
}

export function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useNovaTheme()
  return <View style={styles.heading}>
    <Text style={{ color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '700' }}>{title}</Text>
    {subtitle ? <Text style={{ color: colors.secondary, fontSize: 14, lineHeight: 21, marginTop: 6 }}>{subtitle}</Text> : null}
  </View>
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { colors } = useNovaTheme()
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>
}

export function Body({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  const { colors } = useNovaTheme()
  return <Text style={{ color: muted ? colors.secondary : colors.text, fontSize: 14, lineHeight: 21 }}>{children}</Text>
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  const { colors } = useNovaTheme()
  return <Text style={{ color: colors.secondary, fontSize: 11, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' }}>{children}</Text>
}

export function ActionButton({ label, onPress, secondary = false, disabled = false }: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean
}) {
  const { colors } = useNovaTheme()
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, {
      backgroundColor: secondary ? colors.muted : colors.accent,
      borderColor: secondary ? colors.border : colors.accent,
      opacity: disabled ? 0.45 : pressed ? 0.78 : 1,
    }]}>
    <Text style={{ color: secondary ? colors.text : (colors === undefined ? '#fff' : '#FFFFFF'), fontWeight: '700', fontSize: 14 }}>{label}</Text>
  </Pressable>
}

export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'warning' | 'danger' | 'success' }) {
  const { colors } = useNovaTheme()
  const color = tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : tone === 'success' ? colors.success : colors.secondary
  return <View style={[styles.pill, { borderColor: color + '66', backgroundColor: color + '12' }]}>
    <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{label}</Text>
  </View>
}

export function NavLink({ label, href }: { label: string; href: '/vault' | '/shield' | '/settings' }) {
  const { colors } = useNovaTheme()
  const { Link } = require('expo-router') as typeof import('expo-router')
  return <Link href={href} asChild><Pressable accessibilityRole="button" style={[styles.navLink, { borderColor: colors.border, backgroundColor: colors.surface }]}>
    <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    <Text style={{ color: colors.secondary, fontSize: 18 }}>›</Text>
  </Pressable></Link>
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 48, gap: 14 },
  heading: { marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
  button: { minHeight: 48, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pill: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  navLink: { minHeight: 52, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
