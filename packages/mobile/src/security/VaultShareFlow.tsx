import React, { useEffect, useMemo, useState } from 'react'
import { AppState, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

export type VaultV2DisplayShare = Readonly<{
  descriptor: Readonly<{
    shareSetId: string
    threshold: number
    totalShares: number
    shareIndex: number
    wordCount: number
    wordlistId: string
    scheme: string
    version: number
    byteLength: number
    rootCommitment: string
  }>
  phrase: string
}>

type Props = Readonly<{
  shares: readonly VaultV2DisplayShare[]
  onComplete: (confirmedShareIndexes: readonly number[]) => void
  onCancel: () => void
}>

/**
 * Forward-only V2 share ceremony: one share at a time, no clipboard,
 * selection, JSON dumps, HMAC capsule, or navigation back to a prior share.
 * The parent owns phrase state and must drop it after completion/cancellation.
 */
export function VaultShareFlow({ shares, onComplete, onCancel }: Props) {
  const ordered = useMemo(() => [...shares].sort((a, b) => a.descriptor.shareIndex - b.descriptor.shareIndex), [shares])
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
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') setRevealed(false)
    })
    // Hardware/system back is intentionally disabled during the three-stage,
    // forward-only share ceremony. The explicit cancel action aborts and clears.
    const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => true)
    return () => {
      subscription.remove()
      backSubscription.remove()
    }
  }, [])

  if (!current) return null
  const descriptor = current.descriptor
  const advance = () => {
    setRevealed(false)
    if (stage === 0) setStage(1)
    else if (stage === 1) setStage(2)
    else {
      if (!acknowledged) return
      const next = [...confirmed, descriptor.shareIndex]
      setConfirmed(next)
      setAcknowledged(false)
      if (sharePosition + 1 >= ordered.length) onComplete(next)
      else {
        setSharePosition(position => position + 1)
        setStage(0)
      }
    }
  }
  const masked = current.phrase.split(/\s+/).map(() => '•••••••').join('  ')

  return (
    <View style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>NOVAX VAULT · NXMS-2</Text>
        <Text style={styles.title}>備份分片 {sharePosition + 1} / {descriptor.totalShares}</Text>
        <Text style={styles.progress}>階段 {stage + 1} / 3 · 每份分片獨立處理 · 已確認 {confirmed.length} / {ordered.length}</Text>
        <View style={styles.critical}>
          <Text style={styles.criticalTitle}>重要安全警告：Vault 助記詞不可匯出</Text>
          <Text style={styles.criticalBody}>NovaX Vault 分片助記詞只在建立時逐份短暫顯示。完成後不可從 App、裝置或雲端重新匯出、複製或取回；遺失足夠的原始分片將無法恢復 Vault。任何一般 BIP-39 助記詞都不能代替。</Text>
          <Text style={styles.criticalBody}>本流程只可向前，不可返回前一頁或前一階段。需要中止時，請使用頁面底部「取消並清除本次分片」。</Text>
        </View>
        {stage === 0 ? <View style={styles.panel}>
          <Text style={styles.heading}>第一頁：不可逆安全確認</Text>
          <Text style={styles.body}>這是 NovaX 專屬 X 分片助記詞，不是 BIP-39。請先準備獨立保存位置。每份分片必須分開保存，不要將不同分片放在同一張照片、同一文件或同一位置。離開本頁後不能返回重新查看。</Text>
        </View> : null}
        {stage === 1 ? <View style={styles.panel}>
          <Text style={styles.heading}>第二頁：短暫顯示與獨立抄錄</Text>
          <Text style={styles.body}>共 {descriptor.wordCount} 個詞。預設遮罩，手動顯示後 8 秒自動遮罩。不可匯出、複製或透過雲端同步；請勿截圖或錄影保存。請只在你控制的安全環境中逐字抄錄。</Text>
          <Text style={styles.metadata}>恢復組別：{descriptor.shareSetId}{'\\n'}恢復門檻：{descriptor.threshold}-of-{descriptor.totalShares}{'\\n'}本份分片識別碼：{descriptor.shareIndex}{'\\n'}詞表：{descriptor.wordlistId}{'\\n'}字節長度：{descriptor.byteLength} bytes{'\\n'}完整性承諾：{descriptor.rootCommitment}</Text>
          <Text selectable style={styles.metadata}>公開描述資料（不含秘密，可單獨保存）：{JSON.stringify(descriptor)}</Text>
          <Text selectable={false} style={styles.phrase}>{revealed ? current.phrase : masked}</Text>
          <Pressable style={styles.secondary} onPress={() => setRevealed(value => !value)}>
            <Text style={styles.secondaryText}>{revealed ? '立即遮罩' : '短暫顯示分片助記詞'}</Text>
          </Pressable>
        </View> : null}
        {stage === 2 ? <View style={styles.panel}>
          <Text style={styles.heading}>第三頁：最終確認（不可返回）</Text>
          <Text style={styles.body}>請確認第 {sharePosition + 1} 份分片已完整抄寫、核對並獨立保存。完成後本頁不可返回，App 不會再提供匯出或重新顯示此份助記詞。跨設備恢復只能使用同一 Vault 原始 share-set 中達到原始門檻的分片。</Text>
          <Pressable style={styles.confirm} onPress={() => setAcknowledged(value => !value)}>
            <Text style={styles.confirmText}>{acknowledged ? '✓ 已確認此份備份' : '確認此份已獨立備份'}</Text>
          </Pressable>
        </View> : null}
        <Pressable style={[styles.primary, stage === 2 && !acknowledged ? styles.disabled : null]} disabled={stage === 2 && !acknowledged} onPress={advance}>
          <Text style={styles.primaryText}>{stage === 2 ? (sharePosition + 1 === ordered.length ? '完成全部分片備份並鎖定' : '完成並前往下一份') : '下一步'}</Text>
        </Pressable>
        <Pressable style={styles.cancel} onPress={onCancel}><Text style={styles.cancelText}>取消並清除本次分片</Text></Pressable>
        <Text style={styles.warning}>離開頁面或 App 進入背景時會自動遮罩。此流程不提供返回上一階段。</Text>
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
  warning: { color: '#71859b', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 14 },
  critical: { backgroundColor: '#301d1b', borderColor: '#a65b48', borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
  criticalTitle: { color: '#ffd0bd', fontSize: 14, fontWeight: '900', marginBottom: 8 },
  criticalBody: { color: '#f0c7b9', fontSize: 12, lineHeight: 19, marginBottom: 5 }
})
