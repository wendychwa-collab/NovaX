import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { createNxmsVaultBackup, deleteNxmsAuthenticationKey, type NxmsVaultBackupPackage } from './vault-secure-store'
import { VaultShareFlow } from './VaultShareFlow'

type Props = Readonly<{
  mnemonic: string
  onComplete: (mnemonic: string) => void
  onCancel: () => void
}>

type FinalBackup = Readonly<{
  capsule: NxmsVaultBackupPackage['authKeyCapsule']
  addresses: NxmsVaultBackupPackage['expectedAddresses']
  identityAuthenticationRecord: NxmsVaultBackupPackage['identityAuthenticationRecord']
  shareSetId: string
  threshold: number
  totalShares: number
}>

/**
 * Development-only end-to-end backup stage. The release gate remains closed;
 * this screen is not rendered in production builds until security review.
 */
export function VaultBackupTestScreen({ mnemonic, onComplete, onCancel }: Props) {
  const [passphrase, setPassphrase] = useState('')
  const [backup, setBackup] = useState<NxmsVaultBackupPackage | null>(null)
  const [finalBackup, setFinalBackup] = useState<FinalBackup | null>(null)
  const [capsuleVisible, setCapsuleVisible] = useState(false)
  const [capsuleConfirmed, setCapsuleConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pendingShareSetId = useRef<string | null>(null)

  useEffect(() => () => {
    const pending = pendingShareSetId.current
    if (pending) void deleteNxmsAuthenticationKey(pending)
  }, [])

  useEffect(() => {
    if (!capsuleVisible) return
    const timer = setTimeout(() => setCapsuleVisible(false), 8000)
    return () => clearTimeout(timer)
  }, [capsuleVisible])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') setCapsuleVisible(false)
    })
    return () => subscription.remove()
  }, [])

  const start = async () => {
    if (passphrase.length < 16) {
      setError('請設定至少 16 個字元的 Vault 備份密碼。')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await createNxmsVaultBackup(mnemonic, passphrase, { threshold: 3, totalShares: 5 })
      pendingShareSetId.current = result.shareSetId
      setBackup(result)
      setPassphrase('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vault 備份建立失敗')
    } finally {
      setBusy(false)
    }
  }

  if (backup) {
    return <VaultShareFlow
      shares={backup.shares}
      onCancel={() => { const id = pendingShareSetId.current; pendingShareSetId.current = null; if (id) void deleteNxmsAuthenticationKey(id); setBackup(null); onCancel() }}
      onComplete={() => {
        setFinalBackup({
          capsule: backup.authKeyCapsule,
          addresses: backup.expectedAddresses,
          identityAuthenticationRecord: backup.identityAuthenticationRecord,
          shareSetId: backup.shareSetId,
          threshold: backup.threshold,
          totalShares: backup.totalShares
        })
        setBackup(null)
      }}
    />
  }

  if (finalBackup) {
    const capsuleText = JSON.stringify({ authKeyCapsule: finalBackup.capsule, expectedAddresses: finalBackup.addresses, identityAuthenticationRecord: finalBackup.identityAuthenticationRecord })
    return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>NOVAX VAULT · CROSS-DEVICE RECOVERY</Text>
      <Text style={styles.title}>獨立恢復驗證資料</Text>
      <Text style={styles.body}>五份分片已逐份確認。現在顯示的是獨立恢復資料 JSON，包含加密驗證密鑰及經 HMAC 簽署的五鏈地址清單，不包含任何分片。請把它保存在與五份分片不同的位置；跨設備恢復時需要它和你設定的備份密碼。</Text>
      <Text style={styles.meta}>恢復組別：{finalBackup.shareSetId}{'\n'}門檻：{finalBackup.threshold}-of-{finalBackup.totalShares}</Text>
      <Text selectable style={styles.capsule}>{capsuleVisible ? capsuleText : '••••••••••••••••••••••••••••••••••••••••••••••••'}</Text>
      <Pressable style={styles.secondary} onPress={() => setCapsuleVisible(value => !value)}>
        <Text style={styles.secondaryText}>{capsuleVisible ? '立即遮罩密鑰備份' : '短暫顯示獨立恢復資料'}</Text>
      </Pressable>
      <Text style={styles.body}>五鏈公開地址核對記錄：</Text>
      <Text style={styles.meta}>身份清單 HMAC：{finalBackup.identityAuthenticationRecord.tag}</Text>
      {Object.entries(finalBackup.addresses).map(([chain, address]) =>
        <Text selectable key={chain} style={styles.address}>{chain.toUpperCase()}: {address}</Text>
      )}
      <Pressable style={styles.confirm} onPress={() => setCapsuleConfirmed(value => !value)}>
        <Text style={styles.secondaryText}>{capsuleConfirmed ? '✓ 已確認密鑰備份與分片分開保存' : '確認已獨立保存加密密鑰備份'}</Text>
      </Pressable>
      <Pressable disabled={!capsuleConfirmed} style={[styles.primary, !capsuleConfirmed ? styles.disabled : null]} onPress={() => { pendingShareSetId.current = null; onComplete(mnemonic) }}>
        <Text style={styles.primaryText}>完成備份並建立測試錢包</Text>
      </Pressable>
      <Pressable style={styles.cancel} onPress={() => { const id = pendingShareSetId.current; pendingShareSetId.current = null; if (id) void deleteNxmsAuthenticationKey(id); onCancel() }}><Text style={styles.secondaryText}>取消並清除本次流程</Text></Pressable>
    </ScrollView>
  }

  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <Text style={styles.kicker}>NOVAX VAULT · TEST MODE</Text>
    <Text style={styles.title}>建立 3-of-5 Vault 備份</Text>
    <Text style={styles.body}>此流程會以 WDK Shamir 產生五份獨立分片，並驗證 BTC、ETH、BNB、TRON、SOL 的測試網地址。HMAC 密鑰會保存在本機 SecureStore；另產生一份以備份密碼加密的獨立密鑰備份，供跨設備恢復使用。</Text>
    <Text style={styles.body}>請勿重用錢包登入密碼。此備份密碼不會被 NovaX 保存。</Text>
    <TextInput value={passphrase} onChangeText={setPassphrase} secureTextEntry placeholder="設定至少 16 字元的獨立備份密碼" placeholderTextColor="#71839a" style={styles.input} autoCapitalize="none" autoCorrect={false}/>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Pressable disabled={busy} style={styles.primary} onPress={start}>
      {busy ? <ActivityIndicator color="#0c1724"/> : <Text style={styles.primaryText}>生成分片並驗證五鏈地址</Text>}
    </Pressable>
    <Pressable style={styles.cancel} onPress={onCancel}><Text style={styles.secondaryText}>取消</Text></Pressable>
    <Text style={styles.warning}>開發驗證介面：Shared Vault 正式啟用仍受獨立安全閘門控制。</Text>
  </ScrollView>
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#080d16' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 54, paddingBottom: 40 },
  kicker: { color: '#91abc6', fontSize: 10, letterSpacing: 2, marginBottom: 12 },
  title: { color: '#f0f5fb', fontSize: 26, fontWeight: '800', marginBottom: 12 },
  body: { color: '#a8b8c9', fontSize: 13, lineHeight: 21, marginBottom: 14 },
  input: { backgroundColor: '#0a121e', borderWidth: 1, borderColor: '#33465c', borderRadius: 10, padding: 14, color: '#f0f5fb', marginVertical: 10 },
  primary: { backgroundColor: '#c1d7ec', borderRadius: 11, padding: 15, alignItems: 'center', marginTop: 12 },
  primaryText: { color: '#0c1724', fontWeight: '800' },
  secondary: { backgroundColor: '#1b2c40', borderRadius: 10, padding: 14, alignItems: 'center', marginBottom: 16 },
  secondaryText: { color: '#d9e8f7', fontWeight: '700' },
  confirm: { borderWidth: 1, borderColor: '#6689a8', borderRadius: 10, padding: 14, alignItems: 'center', marginVertical: 12 },
  capsule: { color: '#f5d9a8', backgroundColor: '#101b29', padding: 14, borderRadius: 10, fontSize: 10, lineHeight: 17, marginBottom: 12 },
  meta: { color: '#8fa6bd', fontSize: 11, marginBottom: 14 },
  address: { color: '#9eb5cc', fontSize: 10, marginBottom: 6 },
  error: { color: '#ff9d9d', marginVertical: 8 },
  cancel: { padding: 14, alignItems: 'center', marginTop: 8 },
  warning: { color: '#d9b77d', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 14 },
  disabled: { opacity: 0.4 }
})
