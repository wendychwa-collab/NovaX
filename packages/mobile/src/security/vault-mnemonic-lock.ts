import * as SecureStore from 'expo-secure-store'

const LOCK_KEY_PREFIX = 'novax.vault.mnemonic-vault.v2.'
const LOCKED_STATE = 'locked'

export type VaultMnemonicLockInput = Readonly<{
  shareSetId: string
  totalShares: number
  confirmedShareIndexes: readonly number[]
  /** Clears phrase text, share buffers, and reveal state held by the calling screen. */
  clearInMemorySecrets: () => void
}>

function lockKey(shareSetId: string): string {
  if (!/^[a-f0-9]{32}$/i.test(shareSetId)) throw new Error('Invalid Vault share-set ID')
  return LOCK_KEY_PREFIX + shareSetId.toLowerCase()
}

/**
 * Permanently locks the local mnemonic vault after every share has been
 * individually backed up and confirmed. Only a non-secret lock marker is
 * stored in OS device-local secure storage; phrases and root bytes are never
 * written by this module.
 */
export async function finalizeVaultMnemonicVault(input: VaultMnemonicLockInput): Promise<void> {
  if (!Number.isInteger(input.totalShares) || input.totalShares < 2 || input.totalShares > 255) {
    throw new Error('Invalid Vault share count')
  }
  if (typeof input.clearInMemorySecrets !== 'function') {
    throw new Error('A secure in-memory clearing callback is required')
  }
  const confirmed = new Set(input.confirmedShareIndexes)
  if (confirmed.size !== input.totalShares) throw new Error('Every Vault share must be individually confirmed')
  for (let index = 1; index <= input.totalShares; index += 1) {
    if (!confirmed.has(index)) throw new Error('Every Vault share must be individually confirmed')
  }

  if (!(await SecureStore.isAvailableAsync())) {
    throw new Error('Device-local secure storage is unavailable; Vault cannot be finalized')
  }

  await SecureStore.setItemAsync(lockKey(input.shareSetId), LOCKED_STATE, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  })

  // The caller must clear all phrase and root references from UI/session state.
  // JavaScript strings cannot be reliably zeroized; the app must drop references.
  input.clearInMemorySecrets()
}

/** Fail closed if no local lock marker exists or secure storage is unavailable. */
export async function isVaultMnemonicVaultLocked(shareSetId: string): Promise<boolean> {
  if (!(await SecureStore.isAvailableAsync())) return true
  return (await SecureStore.getItemAsync(lockKey(shareSetId))) === LOCKED_STATE
}

/** No UI, API, or export path may reveal a completed Vault's share phrases again. */
export function assertVaultMnemonicExportAllowed(): never {
  throw new Error('Vault share mnemonic vault is locked and non-exportable after backup confirmation')
}

/** Cloud persistence is never an allowed storage target for Vault secrets. */
export function assertVaultSecretStorageTarget(target: string): void {
  if (target !== 'device-secure-storage' && target !== 'volatile-memory') {
    throw new Error('Vault secrets may only exist in volatile memory or device-local secure storage')
  }
}
