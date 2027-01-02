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
const VAULT_ENTRY_KEY_PREFIX = 'novax.vault-entry.slip39.v1.'
const IDS_PER_PAGE = 32
const ALLOWED_MEMBER_THRESHOLDS = new Set([1,2,3,5,8])
const ALLOWED_PROFILES = new Set(['1/1','2/2','2/3','3/3','3/5','5/5','5/8','8/8'])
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

function scopeKey(scopeId: string, suffix: string): string {
  assertWalletScopeId(scopeId)
  return `${VAULT_INDEX_KEY_PREFIX}${scopeId}.${suffix}`
}

function entryKey(scopeId: string, vaultId: string): string {
  assertWalletScopeId(scopeId)
  if (typeof vaultId !== 'string' || !/^[a-f0-9]{32}$/.test(vaultId)) {
    throw new Error('Invalid public Vault ID')
  }
  return `${VAULT_ENTRY_KEY_PREFIX}${scopeId}.${vaultId}`
}

function validateEntry(value: unknown): VaultIndexEntry {
  if (!value || typeof value !== 'object') throw new Error('Invalid Vault index entry')
  const entry = value as Record<string, unknown>
  if (entry.scheme !== 'SLIP-0039' ||
      typeof entry.vaultId !== 'string' || !/^[a-f0-9]{32}$/.test(entry.vaultId) ||
      !Number.isSafeInteger(entry.memberThreshold) || !ALLOWED_MEMBER_THRESHOLDS.has(Number(entry.memberThreshold)) ||
      (entry.issuedTotalShares !== undefined &&
        (!Number.isSafeInteger(entry.issuedTotalShares) ||
          Number(entry.issuedTotalShares) < Number(entry.memberThreshold) ||
          Number(entry.issuedTotalShares) > 8 || !ALLOWED_PROFILES.has(Number(entry.memberThreshold)+'/'+Number(entry.issuedTotalShares)))) ||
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
  return serializeKeyWrite(scopeKey(scopeId, 'write-lock'), operation)
}

async function readVaultIds(scopeId: string): Promise<string[]> {
  const rawCount = await SecureStore.getItemAsync(scopeKey(scopeId, 'count'))
  if (rawCount === null) return []
  const count = Number(rawCount)
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Local Vault index has an invalid item count')
  const pageCount = Math.ceil(count / IDS_PER_PAGE)
  const ids: string[] = []
  for (let page = 0; page < pageCount; page += 1) {
    const raw = await SecureStore.getItemAsync(scopeKey(scopeId, `ids.${page}`))
    if (raw === null) throw new Error('Local Vault index is incomplete')
    let values: unknown
    try { values = JSON.parse(raw) } catch { throw new Error('Local Vault index page is corrupt') }
    const expectedLength = Math.min(IDS_PER_PAGE, count - page * IDS_PER_PAGE)
    if (!Array.isArray(values) || values.length !== expectedLength ||
        values.some(value => typeof value !== 'string' || !/^[a-f0-9]{32}$/.test(value))) {
      throw new Error('Local Vault index page failed validation')
    }
    ids.push(...values)
  }
  if (new Set(ids).size !== ids.length) throw new Error('Local Vault index contains duplicate Vault IDs')
  return ids
}

async function readIndex(scopeId: string): Promise<VaultIndexEntry[]> {
  const ids = await readVaultIds(scopeId)
  const rawEntries = await Promise.all(ids.map(id => SecureStore.getItemAsync(entryKey(scopeId, id))))
  return rawEntries.map((raw, index) => {
    if (raw === null) throw new Error('Local Vault index references a missing public Vault record')
    let parsed: unknown
    try { parsed = JSON.parse(raw) } catch { throw new Error('Local public Vault record is corrupt') }
    const entry = validateEntry(parsed)
    if (entry.vaultId !== ids[index]) throw new Error('Local Vault public record ID does not match its index')
    return entry
  })
}

async function writeVaultIds(scopeId: string, ids: readonly string[]): Promise<void> {
  const countKey = scopeKey(scopeId, 'count')
  const previousRaw = await SecureStore.getItemAsync(countKey)
  const previousCount = previousRaw === null ? 0 : Number(previousRaw)
  if (!Number.isSafeInteger(previousCount) || previousCount < 0) {
    throw new Error('Cannot update a corrupt local Vault index')
  }
  const nextPageCount = Math.ceil(ids.length / IDS_PER_PAGE)
  const previousPageCount = Math.ceil(previousCount / IDS_PER_PAGE)

  for (let page = 0; page < nextPageCount; page += 1) {
    const start = page * IDS_PER_PAGE
    await SecureStore.setItemAsync(
      scopeKey(scopeId, `ids.${page}`),
      JSON.stringify(ids.slice(start, start + IDS_PER_PAGE))
    )
  }
  for (let page = nextPageCount; page < previousPageCount; page += 1) {
    await SecureStore.deleteItemAsync(scopeKey(scopeId, `ids.${page}`))
  }
  if (ids.length === 0) await SecureStore.deleteItemAsync(countKey)
  else await SecureStore.setItemAsync(countKey, String(ids.length))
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
  return serializeWrite(walletScopeId, async () => {
    const entries = await readIndex(walletScopeId)
    return Object.freeze(entries.sort((a, b) => a.createdAt - b.createdAt))
  })
}

/** Add or update public metadata; pages avoid a single growing SecureStore item per wallet. */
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
      issuedTotalShares: input.issuedTotalShares ?? previous?.issuedTotalShares,
      displayName: input.displayName ?? previous?.displayName,
      createdAt: input.createdAt ?? previous?.createdAt ?? now,
      updatedAt: now
    })
    await SecureStore.setItemAsync(entryKey(walletScopeId, candidate.vaultId), JSON.stringify(candidate))
    const next = [...current.filter(entry => entry.vaultId !== candidate.vaultId), candidate]
      .sort((a, b) => a.createdAt - b.createdAt)
    await writeVaultIds(walletScopeId, next.map(entry => entry.vaultId))
    return Object.freeze(next)
  })
}

/** Remove one Vault's public index entry; this does not delete or alter its recovery shares. */
export async function removeWalletVaultIndexEntry(
  walletScopeId: string,
  vaultId: string
): Promise<readonly VaultIndexEntry[]> {
  return serializeWrite(walletScopeId, async () => {
    const current = await readIndex(walletScopeId)
    const next = current.filter(entry => entry.vaultId !== vaultId)
    await writeVaultIds(walletScopeId, next.map(entry => entry.vaultId))
    await SecureStore.deleteItemAsync(entryKey(walletScopeId, vaultId))
    return Object.freeze(next)
  })
}
