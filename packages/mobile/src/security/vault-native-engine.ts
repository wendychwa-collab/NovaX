import { NativeModules } from 'react-native'
import type {
  NativeVaultKeyEngine,
  VaultChain,
  VaultNetwork,
  VaultPublicDescriptor,
  NativeVaultShareView
} from './vault-native-key-engine.contract'

type NativeModuleShape = NativeVaultKeyEngine & Readonly<{ isAvailable?: boolean }>

function nativeModule(): NativeModuleShape {
  const module = NativeModules.NovaXVaultKeyEngine as NativeModuleShape | undefined
  if (!module || module.isAvailable !== true) {
    throw new Error('NovaX native Vault key engine is unavailable; Vault remains disabled')
  }
  return module
}

/**
 * Typed access to the native-only Vault engine. This wrapper intentionally
 * has no JS derivation, BIP-39, key export, or software-signing fallback.
 * Until the native module is shipped and reviewed, every call fails closed.
 */
export const vaultNativeEngine = Object.freeze({
  async beginCreateShares(input: Readonly<{ threshold: number; totalShares: number }>) {
    return nativeModule().beginCreateShares(input)
  },
  async getNextShare(sessionId: string): Promise<NativeVaultShareView | null> {
    return nativeModule().getNextShare({ sessionId })
  },
  async finalizeCreateShares(sessionId: string, confirmedShareIndexes: readonly number[]) {
    return nativeModule().finalizeCreateShares({ sessionId, confirmedShareIndexes })
  },
  async restoreFromShares(items: readonly Readonly<{ phrase: string; descriptor: VaultPublicDescriptor }>[]) {
    return nativeModule().restoreFromShares(items)
  },
  async deriveAddress(input: Readonly<{ sessionId: string; chain: VaultChain; network: VaultNetwork; accountIndex: number }>) {
    return nativeModule().deriveAddress(input)
  },
  async signEvmTransaction(input: Readonly<{ sessionId: string; chain: 'ethereum' | 'bnb'; network: VaultNetwork; accountIndex: number; transactionBase64: string }>) {
    return nativeModule().signEvmTransaction(input)
  },
  async signTronTransaction(input: Readonly<{ sessionId: string; network: VaultNetwork; accountIndex: number; transactionBase64: string }>) {
    return nativeModule().signTronTransaction(input)
  },
  async signBitcoinPsbt(input: Readonly<{ sessionId: string; network: VaultNetwork; accountIndex: number; psbtBase64: string }>) {
    return nativeModule().signBitcoinPsbt(input)
  },
  async signSolanaTransaction(input: Readonly<{ sessionId: string; network: VaultNetwork; accountIndex: number; transaction: Uint8Array }>) {
    return nativeModule().signSolanaTransaction(input)
  },
  async dispose(sessionId: string) {
    return nativeModule().dispose({ sessionId })
  }
})
