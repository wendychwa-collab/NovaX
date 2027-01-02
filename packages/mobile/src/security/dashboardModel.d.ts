export type NovaXChainId = 'ethereum' | 'bnb' | 'tron' | 'bitcoin' | 'solana'
export const NOVAX_CHAINS: readonly { readonly id: NovaXChainId; readonly name: string; readonly ticker: string; readonly network: string }[]
export function selectDashboardChain(chainId: string): NovaXChainId
export function evaluateShieldDemo(chainId: string): { readonly decision: string; readonly blocking: boolean; readonly severity: string; readonly reasons?: readonly string[] }
