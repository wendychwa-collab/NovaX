import * as SecureStore from 'expo-secure-store'
import {
  createNxmsAuthenticationKeyCapsule,
  createNxmsShareAuthenticationRecord,
  createNxmsVaultIdentityAuthenticationRecord,
  verifyNxmsVaultIdentityAuthenticationRecord,
  generateShareAuthenticationKey,
  restoreNxmsAuthenticationKeyFromCapsule,
  splitMnemonicToNxmsShamirShares,
  createNxmsShareAuthenticator,
  combineNxmsShamirMnemonicShares
} from '@novax/wallet-core/shared-vault-crypto'
import { deriveFiveChainAddresses, verifyRecoveredWalletAddresses } from '@novax/wallet-core/runtime'
import { NOVAX_RPC_ENDPOINTS } from '../config/wdk'
import type { VaultDisplayShare } from './VaultShareFlow'

const KEY_PREFIX = 'novax.nxms1.authkey.v1.'

export type NxmsAuthKeyCapsule = Readonly<{
  scheme: 'NOVAX-NXMS-1-AUTH-KEY'
  version: 1
  cipher: 'WDK-AES-256-GCM-SCRYPT'
  payload: string
}>

export type NxmsVaultBackupPackage = Readonly<{
  shares: readonly VaultDisplayShare[]
  authKeyCapsule: NxmsAuthKeyCapsule
  expectedAddresses: Readonly<Record<'ethereum' | 'bnb' | 'tron' | 'bitcoin' | 'solana', string>>
  identityAuthenticationRecord: Readonly<{ scheme: string; version: number; shareSetId: string; tag: string }>
  shareSetId: string
  threshold: number
  totalShares: number
}>

function secureKeyName(shareSetId: string): string {
  if (!/^[a-f0-9]{32}$/i.test(shareSetId)) throw new Error('Invalid Vault recovery-set identifier')
  return KEY_PREFIX + shareSetId
}

/** Device-local copy: iOS Keychain device-only; Android Keystore-backed SecureStore. */
export async function saveNxmsAuthenticationKey(shareSetId: string, keyHex: string): Promise<void> {
  if (!/^[a-f0-9]{64}$/i.test(keyHex)) throw new Error('Invalid NXMS-1 authentication key')
  const available = await SecureStore.isAvailableAsync()
  if (!available) throw new Error('This device does not provide secure storage')
  await SecureStore.setItemAsync(secureKeyName(shareSetId), keyHex, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    requireAuthentication: true,
    authenticationPrompt: '驗證身份以存取 NovaX Vault 驗證密鑰'
  })
}

export async function loadNxmsAuthenticationKey(shareSetId: string): Promise<string> {
  const available = await SecureStore.isAvailableAsync()
  if (!available) throw new Error('This device does not provide secure storage')
  const key = await SecureStore.getItemAsync(secureKeyName(shareSetId), {
    requireAuthentication: true,
    authenticationPrompt: '驗證身份以存取 NovaX Vault 驗證密鑰'
  })
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) throw new Error('NXMS-1 authentication key is not available on this device')
  return key
}

export async function deleteNxmsAuthenticationKey(shareSetId: string): Promise<void> {
  await SecureStore.deleteItemAsync(secureKeyName(shareSetId))
}

/**
 * Creates an authenticated share set. The encrypted authentication-key capsule
 * is a separate recovery object and must be backed up somewhere other than
 * the share phrases. It is not safe to put the capsule beside every share.
 */
export async function createNxmsVaultBackup(
  mnemonic: string,
  recoveryPassphrase: string,
  profile: { threshold: 2; totalShares: 3 } | { threshold: 3; totalShares: 5 }
): Promise<NxmsVaultBackupPackage> {
  // SECURITY: legacy prototype splits an ordinary BIP-39 phrase. It is forbidden
  // for every Vault type and remains hard-disabled until isolated Vault-root
  // secret sharing is implemented with NXMS V2 original share mnemonics.
  throw new Error('Vault backup is disabled: ordinary BIP-39 phrases must never be split into or used as Vault recovery material')
  const keyHex = generateShareAuthenticationKey()
  const shares = await splitMnemonicToNxmsShamirShares(mnemonic, {
    threshold: profile.threshold,
    shares: profile.totalShares
  })
  const shareSetId = shares[0]?.shareSetId
  if (!shareSetId || shares.some(share => share.shareSetId !== shareSetId)) {
    throw new Error('WDK did not produce one consistent NXMS-1 recovery set')
  }
  const authRecords = shares.map(share => createNxmsShareAuthenticationRecord(share, keyHex))
  const capsule = createNxmsAuthenticationKeyCapsule(keyHex, recoveryPassphrase)
  const expectedAddresses = await deriveFiveChainAddresses({
    mnemonic,
    rpc: NOVAX_RPC_ENDPOINTS,
    verifyNetworks: true
  })
  const identityAuthenticationRecord = createNxmsVaultIdentityAuthenticationRecord({
    shareSetId, threshold: profile.threshold, totalShares: profile.totalShares, expectedAddresses
  }, keyHex)
  await saveNxmsAuthenticationKey(shareSetId, keyHex)
  const displayShares: VaultDisplayShare[] = shares.map((share, index) => ({
    ...share,
    authenticationRecord: authRecords[index]
  }))
  return Object.freeze({
    shares: Object.freeze(displayShares),
    authKeyCapsule: capsule,
    expectedAddresses,
    identityAuthenticationRecord,
    shareSetId,
    threshold: profile.threshold,
    totalShares: profile.totalShares
  })
}

/**
 * Cross-device recovery imports the separate auth capsule, authenticates every
 * submitted share, restores the exact BIP-39 phrase, then compares all five
 * full addresses against the original backup manifest.
 */
export async function restoreNxmsVaultBackup(input: {
  shares: readonly VaultDisplayShare[]
  authKeyCapsule: NxmsAuthKeyCapsule
  recoveryPassphrase: string
  expectedAddresses: NxmsVaultBackupPackage['expectedAddresses']
  identityAuthenticationRecord: NxmsVaultBackupPackage['identityAuthenticationRecord']
}): Promise<string> {
  // SECURITY: legacy prototype returns an ordinary BIP-39 phrase and requires
  // an HMAC capsule. Both violate the universal Vault recovery policy.
  throw new Error('Vault restore is disabled: only original NXMS V2 Vault k-of-n share mnemonics may restore an isolated Vault root')
  if (!input.shares.length) throw new Error('NXMS-1 recovery shares are required')
  const shareSetId = input.shares[0].shareSetId
  if (input.shares.some(share => share.shareSetId !== shareSetId)) {
    throw new Error('NXMS-1 shares belong to different recovery sets')
  }
  const keyHex = restoreNxmsAuthenticationKeyFromCapsule(input.authKeyCapsule, input.recoveryPassphrase)
  const first = input.shares[0]
  if (!verifyNxmsVaultIdentityAuthenticationRecord({
    shareSetId, threshold: first.threshold, totalShares: first.totalShares, expectedAddresses: input.expectedAddresses
  }, input.identityAuthenticationRecord, keyHex)) {
    throw new Error('NXMS-1 five-chain recovery identity manifest authentication failed')
  }
  const authRecords = input.shares.map(share => share.authenticationRecord)
  const verifyShare = createNxmsShareAuthenticator(authRecords, keyHex)
  const mnemonic = await combineNxmsShamirMnemonicShares(input.shares, { verifyShare })
  await verifyRecoveredWalletAddresses({
    mnemonic,
    rpc: NOVAX_RPC_ENDPOINTS,
    expectedAddresses: input.expectedAddresses,
    verifyNetworks: true
  })
  await saveNxmsAuthenticationKey(shareSetId, keyHex)
  return mnemonic
}
