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


/** Chain-neutral operations exposed by the WDK runtime. Monetary values stay bigint. */
export interface NovaXWalletRuntime {
  readonly configuredChains: readonly NovaXChain[];
  getAddress(chain: NovaXChain, index?: number): Promise<string>;
  getBalance(chain: NovaXChain, index?: number): Promise<bigint>;
  getTokenBalance(chain: NovaXChain, tokenAddress: string, index?: number): Promise<bigint>;
  quoteSendTransaction(chain: NovaXChain, transaction: unknown, index?: number): Promise<{ fee: bigint; [key: string]: unknown }>;
  quoteTokenTransfer(chain: NovaXChain, options: unknown, index?: number): Promise<{ fee: bigint; [key: string]: unknown }>;
  sendTransaction(chain: NovaXChain, transaction: unknown, index?: number): Promise<{ hash: string; fee: bigint; [key: string]: unknown }>;
  sendTokenTransfer(chain: NovaXChain, options: unknown, index?: number): Promise<{ hash: string; fee: bigint; [key: string]: unknown }>;
  getTransaction(chain: NovaXChain, hash: string, index?: number): Promise<unknown>;
  waitForTransaction(chain: NovaXChain, hash: string, options?: unknown, index?: number): Promise<unknown>;
  getTransfers(chain: NovaXChain, options?: unknown, index?: number): Promise<unknown>;
  dispose(): void;
}
