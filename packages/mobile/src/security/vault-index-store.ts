import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'

/**
 * Public-only local index for a wallet's independent Vault collection.
 * This module never accepts phrases, roots, private keys, or signing secrets.
 */
export type VaultIndexEntry = Readonly<{
  scheme: 'SLIP-0039'
  vaultId: string
  memberThreshold: number
  /** Original issuance N is local display metadata; it is not encoded in SLIP-0039 shares. */
  issuedTotalShares?: number
  displayName?: string
  createdAt: number
  updatedAt: number
}>

const SCOPE_KEY_PREFIX = 'novax.wallet-scope.v1.'
const VAULT_INDEX_KEY_PREFIX = 'novax.vault-index.slip39.v1.'
const WRITE_QUEUES = new Map<string, Promise<void>>()

function assertWalletProfileKey(value: string): void {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9._-]{1,48}$/.test(value)) {
    throw new Error('Invalid non-secret local wallet profile identifier')
  }
}

function assertWalletScopeId(value: string): void {
  if (typeof value !== 'string' || !/^[a-f0-9]{32}$/.test(value)) {
    throw new Error('Invalid public wallet scope identifier')
  }
}

function storageKey(scopeId: string): string {
  assertWalletScopeId(scopeId)
  return VAULT_INDEX_KEY_PREFIX + scopeId
}

function validateEntry(value: unknown): VaultIndexEntry {
  if (!value || typeof value !== 'object') throw new Error('Invalid Vault index entry')
  const entry = value as Record<string, unknown>
  if (entry.scheme !== 'SLIP-0039' ||
      typeof entry.vaultId !== 'string' || !/^[a-f0-9]{32}$/.test(entry.vaultId) ||
      !Number.isSafeInteger(entry.memberThreshold) || Number(entry.memberThreshold) < 1 ||
      Number(entry.memberThreshold) > 16 ||
      (entry.issuedTotalShares !== undefined &&
        (!Number.isSafeInteger(entry.issuedTotalShares) ||
          Number(entry.issuedTotalShares) < Number(entry.memberThreshold) ||
          Number(entry.issuedTotalShares) > 16)) ||
      (entry.displayName !== undefined &&
        (typeof entry.displayName !== 'string' || entry.displayName.length > 64)) ||
      !Number.isSafeInteger(entry.createdAt) || !Number.isSafeInteger(entry.updatedAt)) {
    throw new Error('Vault index entry failed SLIP-0039 public metadata validation')
  }
  return Object.freeze({
    scheme: 'SLIP-0039',
    vaultId: entry.vaultId,
    memberThreshold: Number(entry.memberThreshold),
    ...(entry.issuedTotalShares === undefined ? {} : {issuedTotalShares: Number(entry.issuedTotalShares)}),
    ...(entry.displayName === undefined ? {} : {displayName: String(entry.displayName)}),
    createdAt: Number(entry.createdAt),
    updatedAt: Number(entry.updatedAt)
  })
}

async function readIndex(scopeId: string): Promise<VaultIndexEntry[]> {
  const raw = await SecureStore.getItemAsync(storageKey(scopeId))
  if (!raw) return []
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { throw new Error('Local Vault index is corrupt; no secret material was stored there') }
  if (!Array.isArray(parsed)) throw new Error('Local Vault index has an invalid shape')
  const entries = parsed.map(validateEntry)
  if (new Set(entries.map(entry => entry.vaultId)).size !== entries.length) {
    throw new Error('Local Vault index contains duplicate Vault IDs')
  }
  return entries
}

async function serializeKeyWrite<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const previous = WRITE_QUEUES.get(key) ?? Promise.resolve()
  let release!: () => void
  const next = new Promise<void>(resolve => { release = resolve })
  const queued = previous.then(() => next)
  WRITE_QUEUES.set(key, queued)
  await previous
  try { return await operation() }
  finally {
    release()
    if (WRITE_QUEUES.get(key) === queued) WRITE_QUEUES.delete(key)
  }
}

async function serializeWrite<T>(scopeId: string, operation: () => Promise<T>): Promise<T> {
  return serializeKeyWrite(storageKey(scopeId), operation)
}

/** Return a stable random public namespace for one local wallet profile.
 * The ID is not derived from its BIP-39 material and cannot unlock or recover a Vault.
 */
export async function getOrCreateWalletScopeId(localWalletProfileKey: string): Promise<string> {
  assertWalletProfileKey(localWalletProfileKey)
  const key = SCOPE_KEY_PREFIX + localWalletProfileKey
  return serializeKeyWrite(key, async () => {
    const existing = await SecureStore.getItemAsync(key)
    if (existing) {
      assertWalletScopeId(existing)
      return existing
    }
    const random = await Crypto.getRandomBytesAsync(16)
    const value = Array.from(random, byte => byte.toString(16).padStart(2, '0')).join('')
    await SecureStore.setItemAsync(key, value)
    return value
  })
}

/** List all independent Vaults associated with one public wallet scope. */
export async function listWalletVaults(walletScopeId: string): Promise<readonly VaultIndexEntry[]> {
  const entries = await readIndex(walletScopeId)
  return Object.freeze(entries.sort((a, b) => a.createdAt - b.createdAt))
}

/** Add or update only public metadata; a wallet can hold an unbounded product-level N. */
export async function upsertWalletVault(
  walletScopeId: string,
  input: Omit<VaultIndexEntry, 'createdAt' | 'updatedAt'> & Partial<Pick<VaultIndexEntry, 'createdAt' | 'updatedAt'>>
): Promise<readonly VaultIndexEntry[]> {
  return serializeWrite(walletScopeId, async () => {
    const current = await readIndex(walletScopeId)
    const previous = current.find(entry => entry.vaultId === input.vaultId)
    const now = Date.now()
    const candidate = validateEntry({
      ...input,
      createdAt: input.createdAt ?? previous?.createdAt ?? now,
      updatedAt: now
    })
    const next = [...current.filter(entry => entry.vaultId !== candidate.vaultId), candidate]
      .sort((a, b) => a.createdAt - b.createdAt)
    await SecureStore.setItemAsync(storageKey(walletScopeId), JSON.stringify(next))
    return Object.freeze(next)
  })
}

/** Remove one Vault's public index entry; this does not delete or alter its recovery shares. */
export async function removeWalletVaultIndexEntry(
  walletScopeId: string,
  vaultId: string
): Promise<readonly VaultIndexEntry[]> {
  if (typeof vaultId !== 'string' || !/^[a-f0-9]{32}$/.test(vaultId)) {
    throw new Error('Invalid public Vault ID')
  }
  return serializeWrite(walletScopeId, async () => {
    const next = (await readIndex(walletScopeId)).filter(entry => entry.vaultId !== vaultId)
    if (next.length === 0) await SecureStore.deleteItemAsync(storageKey(walletScopeId))
    else await SecureStore.setItemAsync(storageKey(walletScopeId), JSON.stringify(next))
    return Object.freeze(next)
  })
}
