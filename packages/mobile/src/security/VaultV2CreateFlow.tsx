import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native'
import { createVaultShamirV2 } from '@novax/wallet-core/vault-shamir-v2'
import { finalizeVaultMnemonicVault } from './vault-mnemonic-lock'
import { VaultShareFlow, type VaultV2DisplayShare } from './VaultShareFlow'

type Props = Readonly<{
  threshold: number
  totalShares: number
  authorize: () => Promise<boolean>
  onComplete: (publicShareSet: Readonly<Record<string, unknown>>) => void
  onCancel: () => void
}>

/**
 * QA-gated local-only V2 creation ceremony.
 * The caller must keep this component unreachable while Vault release gate is false.
 * No phrase/root is sent to onComplete; only public descriptor metadata is returned.
 */
export function VaultV2CreateFlow({ threshold, totalShares, authorize, onComplete, onCancel }: Props) {
  const [shares, setShares] = useState<readonly VaultV2DisplayShare[]>([])
  const [status, setStatus] = useState<'ready' | 'creating' | 'displaying' | 'locked' | 'error'>('ready')
  const [error, setError] = useState('')
  const sharesRef = useRef<readonly VaultV2DisplayShare[]>([])
  const activeRef = useRef(AppState.currentState === 'active')

  useEffect(() => {
    sharesRef.current = shares
  }, [shares])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      activeRef.current = state === 'active'
      if (state !== 'active') {
        // Abort the display ceremony and drop all reachable phrase references.
        sharesRef.current = []
        setShares([])
        setStatus(current => current === 'displaying' || current === 'creating' ? 'error' : current)
        setError('App 已進入背景，本次分片展示流程已中止並清除可控的畫面參照。請重新建立，不要嘗試從本機取回分片。')
      }
    })
    return () => subscription.remove()
  }, [])

  useEffect(() => () => {
    sharesRef.current = []
  }, [])

  const start = async () => {
    if (status !== 'ready' && status !== 'error') return
    setStatus('creating')
    setError('')
    try {
      if (!(await authorize())) {
        setStatus('ready')
        return
      }
      if (!activeRef.current) throw new Error('App is not active; Vault creation was aborted')
      const created = await createVaultShamirV2({ threshold, totalShares })
      if (!activeRef.current) {
        // Phrase strings cannot be overwritten in JavaScript; discard every reference immediately.
        sharesRef.current = []
        setShares([])
        throw new Error('App entered background; newly created share references were discarded')
      }
      sharesRef.current = created
      setShares(created)
      setStatus('displaying')
    } catch (cause) {
      sharesRef.current = []
      setShares([])
      setError(cause instanceof Error ? cause.message : 'Vault creation failed')
      setStatus('error')
    }
  }

  const clearLocal = () => {
    sharesRef.current = []
    setShares([])
    setStatus('locked')
  }

  const finish = async (confirmedShareIndexes: readonly number[]) => {
    if (status !== 'displaying' || shares.length === 0) return
    const first = shares[0]
    if (!first) return
    try {
      await finalizeVaultMnemonicVault({
        shareSetId: first.descriptor.shareSetId,
        totalShares,
        confirmedShareIndexes,
        clearInMemorySecrets: clearLocal
      })
      const publicShareSet = Object.freeze({
        scheme: first.descriptor.scheme,
        version: first.descriptor.version,
        shareSetId: first.descriptor.shareSetId,
        threshold: first.descriptor.threshold,
        totalShares: first.descriptor.totalShares,
        wordlistId: first.descriptor.wordlistId,
        rootCommitment: first.descriptor.rootCommitment
      })
      onComplete(publicShareSet)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Local Vault lock failed')
    }
  }

  const cancel = () => {
    clearLocal()
    onCancel()
  }

  if (status === 'displaying' && shares.length > 0) {
    return <VaultShareFlow shares={shares} onComplete={indexes => { void finish(indexes) }} onCancel={cancel} />
  }

  if (status === 'locked') {
    return <View style={styles.page}><Text style={styles.title}>Vault 分片倉已鎖定</Text><Text style={styles.body}>本機分片顯示狀態已清除。此後不能從本機匯出或重新顯示分片助記詞；跨設備恢復必須使用原始分片。</Text></View>
  }

  return <View style={styles.page}>
    <Text style={styles.kicker}>NOVAX VAULT · V2 LOCAL CUSTODY</Text>
    <Text style={styles.title}>建立獨立 Vault</Text>
    <Text style={styles.body}>將在本機產生獨立隨機根密鑰，使用原始 {threshold}-of-{totalShares} Shamir 門檻分片。根密鑰與分片助記詞不會由此流程上傳或寫入雲端。完成所有分片逐份確認後，會寫入本機非秘密鎖定標記並清除畫面參照。</Text>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Pressable style={styles.button} disabled={status === 'creating'} onPress={() => { void start() }}>
      {status === 'creating' ? <ActivityIndicator color="#0c1724" /> : <Text style={styles.buttonText}>開始本機建立</Text>}
    </Pressable>
    <Pressable style={styles.cancel} onPress={cancel}><Text style={styles.cancelText}>取消</Text></Pressable>
  </View>
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', backgroundColor: '#080d16', padding: 26 },
  kicker: { color: '#91abc6', fontSize: 10, letterSpacing: 2, marginBottom: 14 },
  title: { color: '#f0f5fb', fontSize: 25, fontWeight: '800', marginBottom: 14 },
  body: { color: '#a8b8c9', fontSize: 14, lineHeight: 23, marginBottom: 18 },
  error: { color: '#f0a3a3', fontSize: 12, marginBottom: 14 },
  button: { backgroundColor: '#c1d7ec', borderRadius: 11, padding: 15, alignItems: 'center' },
  buttonText: { color: '#0c1724', fontWeight: '800' },
  cancel: { padding: 14, alignItems: 'center', marginTop: 8 },
  cancelText: { color: '#9aacc0', fontSize: 12 }
})
