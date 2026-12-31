import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

type Props = Readonly<{
  onComplete: (mnemonic: string) => void
  onCancel: () => void
}>

/**
 * Legacy BIP-39/HMAC capsule recovery UI is intentionally unavailable.
 * V2 restore must accept only the original share mnemonics from one original
 * Vault share-set, meeting that Vault's original threshold.
 */
export function VaultRestoreTestScreen({ onCancel }: Props) {
  return (
    <View style={styles.page}>
      <Text style={styles.kicker}>NOVAX VAULT · V2 SECURITY GATE</Text>
      <Text style={styles.title}>Vault 恢復暫時停用</Text>
      <Text style={styles.body}>
        舊版恢復方式會還原普通 BIP-39 錢包助記詞，並依賴額外 HMAC capsule；
        兩者都不符合 NovaX Vault 的安全規則，已禁止使用。
      </Text>
      <Text style={styles.warning}>
        V2 跨設備恢復只接受同一原始 Vault share-set 的原始分片助記詞，
        並且必須達到該 Vault 建立時的 k-of-n 門檻。雲端資料、密碼、裝置密鑰或普通 BIP-39 均不能替代。
      </Text>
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
