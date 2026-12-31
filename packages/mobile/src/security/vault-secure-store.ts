import * as SecureStore from 'expo-secure-store'
import type { VaultV2DisplayShare } from './VaultShareFlow'

/**
 * Temporary compatibility surface only.
 *
 * The previous implementation split and restored ordinary BIP-39 phrases,
 * used an HMAC authentication capsule, and persisted a separate auth key.
 * Those mechanisms are forbidden for every Vault and have been removed.
 * V2 stays disabled until the isolated root + reviewed Shamir adapter exists.
 */

export type NxmsVaultBackupPackage = Readonly<{
  shares: readonly VaultV2DisplayShare[]
  shareSetId: string
  threshold: number
  totalShares: number
}>

/** No legacy BIP-39 backup function may create Vault shares. */
export async function createNxmsVaultBackup(
  _ordinaryWalletMnemonic: string,
  _unusedLegacyPassphrase: string,
  _profile: { threshold: number; totalShares: number }
): Promise<NxmsVaultBackupPackage> {
  throw new Error('Vault creation is disabled: legacy BIP-39 splitting and HMAC recovery have been removed')
}

/** No legacy capsule or ordinary BIP-39 restore path may restore a Vault. */
export async function restoreNxmsVaultBackup(_input: unknown): Promise<never> {
  throw new Error('Vault restore is disabled: only original V2 Vault k-of-n share mnemonics may restore an isolated Vault root')
}

/**
 * Remove an obsolete per-device V1 authentication key when its old share-set
 * identifier is known. This is cleanup only, never a recovery mechanism.
 */
export async function deleteNxmsAuthenticationKey(shareSetId: string): Promise<void> {
  if (!/^[a-f0-9]{32}$/i.test(shareSetId)) throw new Error('Invalid legacy Vault share-set ID')
  const key = 'novax.nxms1.authkey.v1.' + shareSetId
  await SecureStore.deleteItemAsync(key)
}
