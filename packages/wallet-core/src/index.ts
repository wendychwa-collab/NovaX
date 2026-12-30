/**
 * NovaX WDK integration boundary.
 * Never pass a production recovery phrase through server-side code.
 */
export type NovaXChain = "ethereum" | "bnb" | "tron" | "bitcoin" | "solana";
export type RuntimeNetwork = "testnet";

export interface ChainRuntimeConfig {
  network: RuntimeNetwork;
  rpcUrl: string;
}

export interface WalletRuntimeConfig {
  chains: Partial<Record<NovaXChain, ChainRuntimeConfig>>;
}

export interface WalletRuntime {
  readonly configuredChains: readonly NovaXChain[];
  dispose(): void;
}

/**
 * This deliberately remains an adapter contract until WDK runtime behaviour
 * is exercised in each supported client. It prevents accidental claims that
 * browser/mobile key storage has already been implemented.
 */
export function validateRuntimeConfig(config: WalletRuntimeConfig): void {
  for (const [chain, value] of Object.entries(config.chains)) {
    if (!value) continue;
    if (value.network !== "testnet") {
      throw new Error(`NovaX integration baseline only permits testnet: ${chain}`);
    }
    if (!/^https:\/\//.test(value.rpcUrl)) {
      throw new Error(`RPC URL must use HTTPS: ${chain}`);
    }
  }
}
