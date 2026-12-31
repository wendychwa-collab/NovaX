import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

type Props = Readonly<{
  /** Ordinary wallet phrase is intentionally never read by this disabled screen. */
  mnemonic: string
  onComplete: (mnemonic: string) => void
  onCancel: () => void
}>

/**
 * Legacy BIP-39-backed Vault UI is intentionally unavailable.
 * V2 creation will only be enabled after isolated-root Shamir integration,
 * local-only custody tests, platform lock integration, and security review.
 */
export function VaultBackupTestScreen({ onCancel }: Props) {
  return (
    <View style={styles.page}>
      <Text style={styles.kicker}>NOVAX VAULT · V2 SECURITY GATE</Text>
      <Text style={styles.title}>Vault 建立暫時停用</Text>
      <Text style={styles.body}>
        舊版 BIP-39 分片及 HMAC 備份流程已永久禁止用於 Vault。V2 必須使用獨立隨機根密鑰，
        並只以原始 Vault k-of-n 分片助記詞恢復。在完成安全審核前，不會建立或保存任何 Vault 秘密。
      </Text>
      <Text style={styles.warning}>普通錢包助記詞仍只用於普通錢包，不能建立、解鎖或恢復 Vault。</Text>
      <Pressable style={styles.button} onPress={onCancel}>
        <Text style={styles.buttonText}>返回</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', backgroundColor: '#080d16', padding: 26 },
  kicker: { color: '#91abc6', fontSize: 10, letterSpacing: 2, marginBottom: 14 },
  title: { color: '#f0f5fb', fontSize: 25, fontWeight: '800', marginBottom: 14 },
  body: { color: '#a8b8c9', fontSize: 14, lineHeight: 23, marginBottom: 18 },
  warning: { color: '#d9b77d', fontSize: 12, lineHeight: 19, marginBottom: 24 },
  button: { backgroundColor: '#c1d7ec', borderRadius: 11, padding: 15, alignItems: 'center' },
  buttonText: { color: '#0c1724', fontWeight: '800' }
})
