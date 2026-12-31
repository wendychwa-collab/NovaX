import React, { useEffect, useMemo, useState } from 'react'
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

export type VaultDisplayShare = Readonly<{
  index: number
  share: string
  shareSetId: string
  threshold: number
  totalShares: number
  shareMetadata: Readonly<{ byteLength: number; wordCount: number; wordlistId: string }>
  authenticationRecord: Readonly<{ tag: string }>
}>

type Props = Readonly<{
  shares: readonly VaultDisplayShare[]
  onComplete: (confirmedShareIndexes: readonly number[]) => void
  onCancel: () => void
}>

/**
 * Isolated, forward-only three-stage display. Exactly one share is ever
 * rendered. The parent owns the share payload lifecycle and must clear it
 * after onComplete/onCancel.
 */
export function VaultShareFlow({ shares, onComplete, onCancel }: Props) {
  const ordered = useMemo(() => [...shares].sort((a, b) => a.index - b.index), [shares])
  const [sharePosition, setSharePosition] = useState(0)
  const [stage, setStage] = useState<0 | 1 | 2>(0)
  const [revealed, setRevealed] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [confirmed, setConfirmed] = useState<number[]>([])
  const current = ordered[sharePosition]

  useEffect(() => {
    if (!revealed) return
    const timer = setTimeout(() => setRevealed(false), 8000)
    return () => clearTimeout(timer)
  }, [revealed])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setRevealed(false)
    })
    return () => subscription.remove()
  }, [])

  if (!current) return null

  const advance = () => {
    setRevealed(false)
    if (stage === 0) setStage(1)
    else if (stage === 1) setStage(2)
    else {
      if (!acknowledged) return
      const nextConfirmed = [...confirmed, current.index]
      setConfirmed(nextConfirmed)
      setAcknowledged(false)
      if (sharePosition + 1 >= ordered.length) {
        onComplete(nextConfirmed)
      } else {
        setSharePosition((position) => position + 1)
        setStage(0)
      }
    }
  }

  const masked = current.share.split(/\s+/).map(() => '••••••').join('  ')

  return (
    <View style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>NOVAX VAULT · NXMS-1</Text>
        <Text style={styles.title}>備份分片 {current.index} / {ordered.length}</Text>
        <Text style={styles.progress}>階段 {stage + 1} / 3　·　每份分片獨立處理</Text>
        {stage === 0 ? (
          <View style={styles.panel}>
            <Text style={styles.heading}>獨立保存這一份分片</Text>
            <Text style={styles.body}>請準備一個安全、獨立的備份位置。每份分片都必須單獨完成備份確認；不要把不同分片拍在同一張照片或存放在同一位置。</Text>
          </View>
        ) : null}
        {stage === 1 ? (
          <View style={styles.panel}>
            <Text style={styles.heading}>NovaX 專屬恢復詞</Text>
            <Text style={styles.body}>共 {current.shareMetadata.wordCount} 個詞。預設遮罩，點擊後僅短暫顯示 8 秒。</Text>
            <Text selectable style={styles.metadata}>恢復組別：{current.shareSetId}{'\n'}門檻：{current.threshold}-of-{current.totalShares}{'\n'}分片編號：{current.index}{'\n'}原始資料長度：{current.shareMetadata.byteLength} bytes{'\n'}詞表版本：{current.shareMetadata.wordlistId}{'\n'}HMAC 驗證標記：{current.authenticationRecord.tag}</Text>
            <Text selectable={revealed} style={styles.phrase}>{revealed ? current.share : masked}</Text>
            {revealed ? <Text selectable style={styles.metadata}>{JSON.stringify(current)}</Text> : null}
            <Pressable style={styles.secondary} onPress={() => setRevealed((value) => !value)}>
              <Text style={styles.secondaryText}>{revealed ? '立即遮罩' : '短暫顯示恢復詞'}</Text>
            </Pressable>
          </View>
        ) : null}
        {stage === 2 ? (
          <View style={styles.panel}>
            <Text style={styles.heading}>確認分片備份</Text>
            <Text style={styles.body}>請確認第 {current.index} 份分片已完整抄寫並獨立保存。未確認前不能進入下一份。</Text>
            <Pressable style={styles.confirm} onPress={() => setAcknowledged((value) => !value)}>
              <Text style={styles.confirmText}>{acknowledged ? '✓ 已確認此份備份' : '點擊確認此份已獨立備份'}</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable style={[styles.primary, stage === 2 && !acknowledged ? styles.disabled : null]} disabled={stage === 2 && !acknowledged} onPress={advance}>
          <Text style={styles.primaryText}>{stage === 2 ? (sharePosition + 1 === ordered.length ? '完成全部分片備份' : '完成並前往下一份') : '下一步'}</Text>
        </Pressable>
        <Pressable style={styles.cancel} onPress={onCancel}><Text style={styles.cancelText}>取消並清除本次顯示</Text></Pressable>
        <Text style={styles.warning}>安全提示：離開頁面或 App 進入背景時會自動遮罩。此流程不提供返回上一階段。</Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#080d16' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 54, paddingBottom: 40 },
  kicker: { color: '#91abc6', fontSize: 10, letterSpacing: 2, marginBottom: 12 },
  title: { color: '#f0f5fb', fontSize: 27, fontWeight: '800', marginBottom: 8 },
  progress: { color: '#9aacc0', fontSize: 12, marginBottom: 22 },
  panel: { backgroundColor: '#101b29', borderColor: '#293b50', borderWidth: 1, borderRadius: 18, padding: 18, marginBottom: 14 },
  heading: { color: '#edf4fb', fontSize: 17, fontWeight: '700', marginBottom: 12 },
  body: { color: '#a8b8c9', fontSize: 13, lineHeight: 21, marginBottom: 14 },
  metadata: { color: '#8fa6bd', backgroundColor: '#0a121e', borderRadius: 10, padding: 12, fontSize: 10, lineHeight: 17, marginBottom: 12 },
  phrase: { color: '#f5d9a8', backgroundColor: '#080f19', borderRadius: 12, padding: 16, fontSize: 15, lineHeight: 26, marginBottom: 12 },
  primary: { backgroundColor: '#c1d7ec', borderRadius: 11, padding: 15, alignItems: 'center', marginTop: 8 },
  primaryText: { color: '#0c1724', fontWeight: '800' },
  secondary: { backgroundColor: '#1b2c40', borderRadius: 10, padding: 14, alignItems: 'center' },
  secondaryText: { color: '#d9e8f7', fontWeight: '700' },
  confirm: { borderWidth: 1, borderColor: '#6689a8', borderRadius: 10, padding: 14, alignItems: 'center' },
  confirmText: { color: '#d9e8f7', fontWeight: '700' },
  disabled: { opacity: 0.4 },
  cancel: { padding: 14, alignItems: 'center', marginTop: 8 },
  cancelText: { color: '#9aacc0', fontSize: 12 },
  warning: { color: '#71859b', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 14 }
})
