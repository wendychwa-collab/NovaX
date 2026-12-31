import React, { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { restoreVaultShamirV2 } from '@novax/wallet-core/vault-shamir-v2'

type Entry = { phrase: string; descriptorText: string }
type Props = Readonly<{
  onAuthorize: () => Promise<boolean>
  /** Consume the root in memory only; do not persist, upload, or log it. */
  onRecovered: (root: Uint8Array) => Promise<void>
  onCancel: () => void
}>

/**
 * Cross-device V2 restore input. Every entry requires its original secret
 * phrase plus its matching public descriptor. Descriptors alone are useless.
 * Root bytes are handed to the caller only in memory and cleared on return.
 */
export function VaultV2RestoreFlow({ onAuthorize, onRecovered, onCancel }: Props) {
  const [entries, setEntries] = useState<Entry[]>([{ phrase: '', descriptorText: '' }, { phrase: '', descriptorText: '' }])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const activeRef = useRef(AppState.currentState === 'active')
  const rootRef = useRef<Uint8Array | undefined>(undefined)
  const entriesRef = useRef(entries)

  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

  useEffect(() => {
    const clearReachableState = (updateUI = true) => {
      rootRef.current?.fill(0)
      rootRef.current = undefined
      entriesRef.current = [{ phrase: '', descriptorText: '' }, { phrase: '', descriptorText: '' }]
      if (updateUI) setEntries(entriesRef.current)
    }
    const subscription = AppState.addEventListener('change', state => {
      activeRef.current = state === 'active'
      if (state !== 'active') {
        clearReachableState()
        setError('App 已進入背景，輸入內容已清除；如恢復程序正在執行，暫存根密鑰亦已盡力清零。')
      }
    })
    return () => {
      subscription.remove()
      clearReachableState(false)
    }
  }, [])

  const update = (index: number, field: keyof Entry, value: string) => {
    setEntries(current => current.map((entry, i) => i === index ? { ...entry, [field]: value } : entry))
  }

  const restore = async () => {
    if (busy || !activeRef.current) return
    setBusy(true)
    setError('')
    let root: Uint8Array | undefined
    try {
      if (!(await onAuthorize())) return
      const items = entries.filter(entry => entry.phrase.trim() && entry.descriptorText.trim()).map(entry => ({
        phrase: entry.phrase.trim(),
        descriptor: JSON.parse(entry.descriptorText)
      }))
      if (!activeRef.current) throw new Error('App is not active; restore inputs were cleared')
      root = await restoreVaultShamirV2(items)
      rootRef.current = root
      if (!activeRef.current) throw new Error('App entered background; restored root was discarded')
      await onRecovered(root)
      root.fill(0)
      root = undefined
      rootRef.current = undefined
      setEntries([{ phrase: '', descriptorText: '' }, { phrase: '', descriptorText: '' }])
    } catch (cause) {
      if (root) root.fill(0)
      if (rootRef.current) rootRef.current.fill(0)
      root = undefined
      rootRef.current = undefined
      setError(cause instanceof Error ? cause.message : 'Vault restore failed')
    } finally {
      setBusy(false)
    }
  }

  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <Text style={styles.kicker}>NOVAX VAULT · NXMS-2 CROSS-DEVICE RESTORE</Text>
    <Text style={styles.title}>使用原始分片恢復</Text>
    <Text style={styles.body}>請逐份輸入原始 Vault 分片助記詞及其公開描述資料。必須來自同一原始 share-set，並達到建立時的 k-of-n 門檻。普通 BIP-39、密碼、雲端備份、裝置密鑰或描述資料本身均不能代替分片助記詞。</Text>
    {entries.map((entry, index) => <View key={index} style={styles.panel}>
      <Text style={styles.heading}>原始分片輸入 {index + 1}</Text>
      <Text style={styles.label}>分片助記詞（秘密，只在本機記憶體輸入）</Text>
      <TextInput value={entry.phrase} onChangeText={value => update(index, 'phrase', value)} multiline autoCapitalize="none" autoCorrect={false} spellCheck={false} placeholder="輸入這份原始 NXMS V2 分片助記詞" placeholderTextColor="#71839a" style={styles.input}/>
      <Text style={styles.label}>公開描述資料（非秘密）</Text>
      <TextInput value={entry.descriptorText} onChangeText={value => update(index, 'descriptorText', value)} multiline autoCapitalize="none" autoCorrect={false} placeholder="輸入該分片對應的公開描述資料 JSON" placeholderTextColor="#71839a" style={[styles.input, styles.descriptor]}/>
    </View>)}
    <Pressable style={styles.secondary} disabled={busy || entries.length >= 255} onPress={() => setEntries(current => [...current, { phrase: '', descriptorText: '' }])}>
      <Text style={styles.secondaryText}>增加另一份原始分片</Text>
    </Pressable>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Pressable style={styles.primary} disabled={busy} onPress={() => { void restore() }}>
      {busy ? <ActivityIndicator color="#0c1724"/> : <Text style={styles.primaryText}>驗證並在本機恢復 Vault</Text>}
    </Pressable>
    <Pressable style={styles.cancel} disabled={busy} onPress={() => { activeRef.current = false; rootRef.current?.fill(0); rootRef.current = undefined; entriesRef.current = []; setEntries([]); onCancel() }}><Text style={styles.cancelText}>取消並清除輸入</Text></Pressable>
  </ScrollView>
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#080d16' },
  content: { padding: 22, paddingTop: 52, paddingBottom: 40 },
  kicker: { color: '#91abc6', fontSize: 10, letterSpacing: 2, marginBottom: 14 },
  title: { color: '#f0f5fb', fontSize: 25, fontWeight: '800', marginBottom: 14 },
  body: { color: '#a8b8c9', fontSize: 13, lineHeight: 21, marginBottom: 18 },
  panel: { backgroundColor: '#101b29', borderColor: '#293b50', borderWidth: 1, borderRadius: 16, padding: 15, marginBottom: 12 },
  heading: { color: '#edf4fb', fontSize: 15, fontWeight: '700', marginBottom: 12 },
  label: { color: '#9aacc0', fontSize: 11, marginBottom: 7, marginTop: 6 },
  input: { backgroundColor: '#0a121e', borderWidth: 1, borderColor: '#33465c', borderRadius: 10, padding: 12, color: '#f0f5fb', minHeight: 80, textAlignVertical: 'top' },
  descriptor: { minHeight: 100, fontSize: 11 },
  primary: { backgroundColor: '#c1d7ec', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 12 },
  primaryText: { color: '#0c1724', fontWeight: '800' },
  secondary: { backgroundColor: '#1b2c40', borderWidth: 1, borderColor: '#3a526e', borderRadius: 10, padding: 13, alignItems: 'center' },
  secondaryText: { color: '#d9e8f7', fontWeight: '700' },
  error: { color: '#f0a3a3', fontSize: 12, marginTop: 12 },
  cancel: { padding: 14, alignItems: 'center', marginTop: 8 },
  cancelText: { color: '#9aacc0', fontSize: 12 }
})
