import 'react-native-get-random-values'
import React, { useEffect, useState } from 'react'
import { Alert, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { router } from 'expo-router'
import { useWdkApp, useWalletManager } from '@tetherto/wdk-react-native-core'
import * as LocalAuthentication from 'expo-local-authentication'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NetworkAddress } from '../src/components/NetworkAddress'
import { NetworkBalance } from '../src/components/NetworkBalance'
import { useNovaXTranslation } from '../src/i18n'
import { NOVAX_NETWORKS } from '../src/config/wdk'
import { NovaXTheme as T } from '../src/theme/tokens'
import { getSharedVaultCryptoStatus } from '@novax/wallet-core/shared-vault-release-gate'

const WALLET_ID = 'novax-primary-v1'
const VAULT_STATUS = getSharedVaultCryptoStatus()

async function authenticate(t: (key: string) => string): Promise<boolean> {
  const hardware = await LocalAuthentication.hasHardwareAsync()
  const enrolled = await LocalAuthentication.isEnrolledAsync()
  if (!hardware || !enrolled) {
    Alert.alert(t('biometricTitle'), t('biometricDetail'))
    return false
  }
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: t('authPrompt'),
    cancelLabel: t('cancel'),
    disableDeviceFallback: false,
  })
  return result.success
}

export default function Home() {
  const { state } = useWdkApp()
  const wallet = useWalletManager()
  const { t } = useNovaXTranslation()
  const [phrase, setPhrase] = useState('')
  const [generatedPhrase, setGeneratedPhrase] = useState('')
  const [phraseRevealed, setPhraseRevealed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'background' || next === 'inactive') {
        setGeneratedPhrase('')
        setPhrase('')
        setPhraseRevealed(false)
      }
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!phraseRevealed) return
    const timer = setTimeout(() => setPhraseRevealed(false), 8000)
    return () => clearTimeout(timer)
  }, [phraseRevealed])

  const run = async (operation: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await operation()
    } catch (error) {
      Alert.alert(t('operationFailed'), error instanceof Error ? error.message : t('retryLater'))
    } finally {
      setBusy(false)
    }
  }

  const createWallet = () => run(async () => {
    if (!(await authenticate(t))) return
    const mnemonic = generatedPhrase || await wallet.generateMnemonic(12)
    await wallet.restoreWallet(mnemonic, WALLET_ID)
    await wallet.unlock(WALLET_ID)
    setGeneratedPhrase('')
    setPhraseRevealed(false)
  })

  const restoreWallet = () => run(async () => {
    if (!(await authenticate(t))) return
    await wallet.restoreWallet(phrase.trim(), WALLET_ID)
    await wallet.unlock(WALLET_ID)
    setPhrase('')
  })

  const unlockWallet = () => run(async () => {
    if (!(await authenticate(t))) return
    await wallet.unlock(WALLET_ID)
  })

  const generatePhrase = () => run(async () => {
    if (!(await authenticate(t))) return
    const nextPhrase = await wallet.generateMnemonic(12)
    setGeneratedPhrase(nextPhrase)
    setPhraseRevealed(false)
  })

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <View style={styles.logo}><Text style={styles.logoText}>N</Text></View>
          <View><Text style={styles.brand}>NovaX</Text><Text style={styles.subBrand}>SELF-CUSTODY WALLET</Text></View>
          <View style={styles.badge}><Text style={styles.badgeText}>TESTNET</Text></View>
        </View>

        <Text style={styles.hero}>{t('homeHero')}</Text>
        <Text style={styles.description}>{t('homeDescription')}</Text>

        {state.status === 'INITIALIZING' || state.status === 'REINITIALIZING' ? (
          <Text style={styles.notice}>{t('initializing')}</Text>
        ) : state.status === 'NO_WALLET' ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{t('createTest')}</Text>
            <Text style={styles.description}>{t('createDetail')}</Text>
            {generatedPhrase ? (
              <View>
                <Text selectable={phraseRevealed} style={styles.phrase}>
                  {phraseRevealed ? generatedPhrase : generatedPhrase.split(' ').map(() => '••••').join('  ')}
                </Text>
                <Pressable style={styles.secondary} onPress={() => setPhraseRevealed(value => !value)}>
                  <Text style={styles.secondaryText}>{phraseRevealed ? t('mask') : t('reveal')}</Text>
                </Pressable>
              </View>
            ) : null}
            <Pressable disabled={busy} style={styles.primary} onPress={generatePhrase}>
              <Text style={styles.primaryText}>{generatedPhrase ? t('generated') : t('generate')}</Text>
            </Pressable>
            {generatedPhrase ? (
              <Pressable disabled={busy} style={styles.primary} onPress={createWallet}>
                <Text style={styles.primaryText}>{t('backupCreate')}</Text>
              </Pressable>
            ) : null}
            <TextInput
              value={phrase}
              onChangeText={setPhrase}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t('restorePlaceholder')}
              placeholderTextColor={T.color.textMuted}
              style={styles.input}
            />
            <Pressable disabled={busy || !phrase.trim()} style={styles.secondary} onPress={restoreWallet}>
              <Text style={styles.secondaryText}>{t('restore')}</Text>
            </Pressable>
          </View>
        ) : state.status === 'LOCKED' ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{t('locked')}</Text>
            <Pressable disabled={busy} style={styles.primary} onPress={unlockWallet}>
              <Text style={styles.primaryText}>{t('unlock')}</Text>
            </Pressable>
          </View>
        ) : state.status === 'ERROR' ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{t('engineUnavailable')}</Text>
            <Text style={styles.description}>{state.error?.message || t('retry')}</Text>
          </View>
        ) : (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{t('fiveAddresses')}</Text>
            {NOVAX_NETWORKS.map(network => (
              <Pressable key={network.id} onPress={() => router.push({ pathname: '/network/[network]', params: { network: network.id } })} accessibilityRole="button">
                <NetworkAddress network={network.id} label={network.label} />
                <NetworkBalance network={network.id} />
                <Text style={styles.networkHint}>點擊進入本鏈 · 收款 / 付款 / 全部記錄</Text>
              </Pressable>
            ))}
            <View style={styles.infoBox}><Text style={styles.infoText}>{t('sendDisabled')}</Text></View>
            <Pressable disabled={busy} style={styles.secondary} onPress={() => run(async () => { await wallet.lock() })}>
              <Text style={styles.secondaryText}>{t('lockWallet')}</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{t('shieldPanel')}</Text>
          <Text style={styles.description}>{t('shieldDetail')}</Text>
          <Text style={styles.status}>{t('signingDisabled')}</Text>
        </View>
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{t('vaultStatus')}</Text>
          <Text style={styles.description}>{t('vaultDisabled')}</Text>
          <Text style={styles.status}>CRYPTO STATUS: {VAULT_STATUS.status.toUpperCase()}</Text>
        </View>
        <Text style={styles.footer}>NovaX · Local-first · Testnet only</Text>
      </ScrollView>
      <MobileNavigation />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.color.canvas },
  content: { padding: 22, paddingTop: 52, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 36 },
  logo: { width: 42, height: 42, borderRadius: 13, borderWidth: 1, borderColor: '#718ba8', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: T.color.text, fontSize: 20, fontWeight: '800' },
  brand: { color: T.color.text, fontSize: 18, fontWeight: '800', letterSpacing: 2 },
  subBrand: { color: T.color.textMuted, fontSize: 9, letterSpacing: 1.6, marginTop: 4 },
  badge: { marginLeft: 'auto', borderWidth: 1, borderColor: '#3c674f', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  badgeText: { color: T.color.success, fontSize: 10, letterSpacing: 1.2 },
  hero: { color: T.color.text, fontSize: 36, fontWeight: '800', lineHeight: 43, marginBottom: 10 },
  description: { color: T.color.textSecondary, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  panel: { backgroundColor: T.color.surface, borderColor: T.color.border, borderWidth: 1, borderRadius: T.radius.card, padding: 18, marginBottom: 14 },
  panelTitle: { color: T.color.text, fontSize: 16, fontWeight: '700', marginBottom: 12 },
  notice: { color: T.color.textSecondary, padding: 18 },
  phrase: { color: '#f5d9a8', fontSize: 15, lineHeight: 24, backgroundColor: '#0a121e', padding: 14, borderRadius: 10, marginBottom: 12 },
  input: { backgroundColor: '#0a121e', borderWidth: 1, borderColor: T.color.border, borderRadius: 10, padding: 12, color: T.color.text, minHeight: 70, marginVertical: 12 },
  primary: { backgroundColor: T.color.brandStrong, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 10 },
  primaryText: { color: '#0c1724', fontWeight: '800' },
  secondary: { backgroundColor: T.color.surfaceElevated, borderWidth: 1, borderColor: T.color.border, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 10 },
  secondaryText: { color: T.color.text, fontWeight: '700' },
  infoBox: { backgroundColor: T.color.surfaceElevated, borderRadius: 10, padding: 12, marginTop: 12 },
  infoText: { color: T.color.textSecondary, fontSize: 12, lineHeight: 18 },
  status: { color: T.color.warning, fontSize: 10, letterSpacing: 1, marginTop: 4 },
  networkHint: { color: T.color.brand, fontSize: 11, marginTop: -5, marginBottom: 12, textAlign: 'right' },
  footer: { color: T.color.textMuted, fontSize: 10, textAlign: 'center', paddingTop: 12 },
})
