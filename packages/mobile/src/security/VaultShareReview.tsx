import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { AppState, Text, View } from 'react-native'
import { createShareReviewState, revealCurrentShare, maskCurrentShare, confirmCurrentShare } from './shareReviewMachine.js'
import { useNovaTheme } from '../ui/theme'
import { Card, Body, Eyebrow, ActionButton, StatusPill } from '../ui/components'

const IDLE_MASK_MS = 30_000

export function VaultShareReview() {
  const { colors } = useNovaTheme()
  const [state, setState] = useState(() => createShareReviewState(3))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mask = useCallback(() => setState(current => maskCurrentShare(current)), [])

  useFocusEffect(useCallback(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
      setState(current => maskCurrentShare(current))
    }
  }, []))

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'active') {
        if (timer.current) clearTimeout(timer.current)
        mask()
      }
    })
    return () => {
      subscription.remove()
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    if (state.revealed) timer.current = setTimeout(mask, IDLE_MASK_MS)
    return () => { if (timer.current) clearTimeout(timer.current) }
  }, [state.revealed, state.currentIndex])

  return <Card>
    <Eyebrow>逐份 Share 遮罩流程 · UI 測試模式</Eyebrow>
    <StatusPill label="未連接原生 Slipcore" tone="warning" />
    {state.complete ? <>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>逐份流程測試完成</Text>
      <Body muted>已逐頁測試 {state.confirmed.length} 份 Share 的顯示、遮罩與確認狀態。這不是實際備份，也不代表 Vault 已建立。</Body>
      <ActionButton label="重新測試流程" onPress={() => setState(createShareReviewState(3))} secondary />
    </> : <>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>Share {state.currentIndex} / {state.totalShares}</Text>
      <Body muted>每次只顯示目前這一份。App 進入背景、離開此頁面或閒置 30 秒會自動遮罩。</Body>
      <View style={{ padding: 14, borderRadius: 10, backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.border, gap: 8 }}>
        <Text style={{ color: colors.secondary, fontSize: 12, fontWeight: '700' }}>SHARE CONTENT</Text>
        {state.revealed
          ? <Text style={{ color: colors.warning, fontSize: 14, lineHeight: 21 }}>測試預覽：沒有載入任何助記詞或 Share 秘密內容。原生 Slipcore 尚未提供真實 Share。</Text>
          : <Text accessibilityLabel="Share content masked" style={{ color: colors.text, fontSize: 18, letterSpacing: 2 }}>••••  ••••  ••••  ••••</Text>}
      </View>
      <Body muted>已完成本地流程確認：{state.confirmed.length} / {state.totalShares}</Body>
      {state.revealed ? <>
        <ActionButton label="立即遮罩" onPress={() => setState(current => maskCurrentShare(current))} secondary />
        <ActionButton label="模擬確認此份（僅測試）" onPress={() => setState(current => confirmCurrentShare(current))} />
      </> : <ActionButton label="手動顯示測試頁" onPress={() => setState(current => revealCurrentShare(current))} />}
      <Body muted>正式備份流程必須由原生 Slipcore 提供真實 Share，並加入逐份備份挑戰；本測試畫面不會產生、保存、複製或傳輸秘密。</Body>
    </>}
  </Card>
}
