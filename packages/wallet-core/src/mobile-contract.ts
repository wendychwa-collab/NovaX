/**
 * Cross-runtime account contract shared by the WDK Node and React Native adapters.
 * Amounts crossing the mobile WDK Core boundary are decimal strings; the Node
 * WDK runtime keeps native monetary values as bigint. UI code must not infer units.
 */
export type NovaXChain = 'ethereum' | 'bnb' | 'tron' | 'bitcoin' | 'solana'

export interface NovaXMobileAsset {
  isNative(): boolean
  getContractAddress(): string | undefined
  getSymbol(): string
}

export interface NovaXMobileTransaction {
  to: string
  amount: string
  asset: NovaXMobileAsset
}

export interface NovaXMobileAccount {
  readonly chain: NovaXChain
  readonly address: string | null
  readonly isLoading: boolean
  readonly error: Error | null
  getAddress(): Promise<string>
  getBalance(assets: readonly unknown[]): Promise<readonly unknown[]>
  quoteSendTransaction(transaction: NovaXMobileTransaction): Promise<unknown>
  sendTransaction(transaction: NovaXMobileTransaction): Promise<unknown>
  signMessage(message: string): Promise<unknown>
  verifyMessage(message: string, signature: string): Promise<unknown>
}
