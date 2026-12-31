import React, { useEffect, useState } from 'react'
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { restoreNxmsVaultBackup, type NxmsAuthKeyCapsule, type NxmsVaultBackupPackage } from './vault-secure-store'
import type { VaultDisplayShare } from './VaultShareFlow'

type Manifest = Readonly<{
  authKeyCapsule: NxmsAuthKeyCapsule
  expectedAddresses: NxmsVaultBackupPackage['expectedAddresses']
  identityAuthenticationRecord: NxmsVaultBackupPackage['identityAuthenticationRecord']
}>

type Props = Readonly<{
  onComplete: (mnemonic: string) => void
  onCancel: () => void
}>

export function VaultRestoreTestScreen({ onComplete, onCancel }: Props) {
  const [manifestText, setManifestText] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [shareText, setShareText] = useState('')
  const [shares, setShares] = useState<VaultDisplayShare[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const first = shares[0]

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        setManifestText('')
        setShareText('')
        setPassphrase('')
        setManifest(null)
        setShares([])
        setError('')
      }
    })
    return () => subscription.remove()
  }, [])

  const importManifest = () => {
    try {
      const parsed = JSON.parse(manifestText) as Manifest
      if (!parsed.authKeyCapsule || !parsed.expectedAddresses || !parsed.identityAuthenticationRecord) {
        throw new Error('缺少獨立密鑰備份或五鏈身份驗證資料')
      }
      if (passphrase.length < 16) throw new Error('請輸入建立備份時使用的至少 16 字元密碼')
      setManifest(parsed)
      setManifestText('')
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '身份資料格式錯誤')
    }
  }

  const addShare = () => {
    try {
      const parsed = JSON.parse(shareText) as VaultDisplayShare
      if (!parsed || typeof parsed.share !== 'string' || !parsed.shareMetadata || !parsed.authenticationRecord) {
        throw new Error('請輸入一份完整的 NXMS-1 分片 JSON')
      }
      if (shares.some(item => item.index === parsed.index)) throw new Error('此分片編號已輸入')
      if (first && (parsed.shareSetId !== first.shareSetId || parsed.threshold !== first.threshold ||
          parsed.totalShares !== first.totalShares)) throw new Error('分片不屬於同一恢復組別')
      const next = [...shares, parsed]
      setShares(next)
      setShareText('')
      setError('')
      if (next.length >= parsed.threshold) void recover(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '分片資料格式錯誤')
    }
  }

  const recover = async (records: VaultDisplayShare[]) => {
    if (!manifest || busy) return
    setBusy(true)
    setError('')
    try {
      const mnemonic = await restoreNxmsVaultBackup({
        shares: records,
        authKeyCapsule: manifest.authKeyCapsule,
        recoveryPassphrase: passphrase,
        expectedAddresses: manifest.expectedAddresses,
        identityAuthenticationRecord: manifest.identityAuthenticationRecord
      })
      setDone(true)
      setShares([])
      setPassphrase('')
      onComplete(mnemonic)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vault 恢復與五鏈地址核對失敗')
    } finally {
      setBusy(false)
    }
  }

  if (done) return null

  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <Text style={styles.kicker}>NOVAX VAULT · CROSS-DEVICE RESTORE</Text>
    <Text style={styles.title}>跨設備恢復驗證</Text>
    {!manifest ? <>
      <Text style={styles.body}>先輸入獨立保存的驗證密鑰備份及五鏈身份清單。這裡不輸入任何分片。</Text>
      <TextInput value={manifestText} onChangeText={setManifestText} multiline autoCapitalize="none" autoCorrect={false} placeholder="貼上 authKeyCapsule、expectedAddresses、identityAuthenticationRecord JSON" placeholderTextColor="#71839a" style={styles.textarea}/>
      <TextInput value={passphrase} onChangeText={setPassphrase} secureTextEntry placeholder="輸入獨立 Vault 備份密碼" placeholderTextColor="#71839a" style={styles.input}/>
      <Pressable style={styles.primary} onPress={importManifest}><Text style={styles.primaryText}>驗證並載入身份資料</Text></Pressable>
    </> : <>
      <Text style={styles.body}>請逐份輸入分片完整 JSON。每次只處理一份；輸入後畫面會清空，不會把多份恢復詞同時顯示。達到門檻後會自動恢復並核對五鏈完整地址。</Text>
      <Text style={styles.meta}>{first ? `恢復組別：${first.shareSetId} · 門檻：${first.threshold}-of-${first.totalShares}` : '等待第一份分片'}</Text>
      <Text style={styles.meta}>已載入分片：{shares.length}{first ? ` / 最少 ${first.threshold} 份` : ''}</Text>
      <TextInput value={shareText} onChangeText={setShareText} multiline autoCapitalize="none" autoCorrect={false} placeholder="貼上單一分片 JSON（含 share、shareMetadata、authenticationRecord）" placeholderTextColor="#71839a" style={styles.textarea}/>
      <Pressable disabled={busy} style={[styles.primary, busy ? styles.disabled : null]} onPress={addShare}><Text style={styles.primaryText}>{busy ? '正在恢復及核對…' : '安全載入此份分片'}</Text></Pressable>
      {busy ? <Text style={styles.meta}>正在驗證 HMAC、恢復 BIP-39，並比對 BTC／ETH／BNB／TRON／SOL 地址。</Text> : null}
    </>}
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Pressable style={styles.cancel} onPress={() => { setShares([]); setManifest(null); setPassphrase(''); setShareText(''); setManifestText(''); onCancel() }}><Text style={styles.secondaryText}>取消並清除恢復資料</Text></Pressable>
    <Text style={styles.warning}>Vault 正式功能仍未啟用。此畫面只用於測試網恢復驗證。</Text>
  </ScrollView>
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#080d16' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 54, paddingBottom: 40 },
  kicker: { color: '#91abc6', fontSize: 10, letterSpacing: 2, marginBottom: 12 },
  title: { color: '#f0f5fb', fontSize: 26, fontWeight: '800', marginBottom: 12 },
  body: { color: '#a8b8c9', fontSize: 13, lineHeight: 21, marginBottom: 14 },
  textarea: { minHeight: 150, backgroundColor: '#0a121e', borderWidth: 1, borderColor: '#33465c', borderRadius: 10, padding: 14, color: '#f0f5fb', marginVertical: 10, textAlignVertical: 'top' },
  input: { backgroundColor: '#0a121e', borderWidth: 1, borderColor: '#33465c', borderRadius: 10, padding: 14, color: '#f0f5fb', marginVertical: 10 },
  primary: { backgroundColor: '#c1d7ec', borderRadius: 11, padding: 15, alignItems: 'center', marginTop: 12 },
  primaryText: { color: '#0c1724', fontWeight: '800' },
  cancel: { padding: 14, alignItems: 'center', marginTop: 8 },
  secondaryText: { color: '#d9e8f7', fontWeight: '700' },
  meta: { color: '#8fa6bd', fontSize: 11, marginBottom: 12 },
  error: { color: '#ff9d9d', marginVertical: 8 },
  warning: { color: '#d9b77d', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 14 },
  disabled: { opacity: 0.4 }
})
