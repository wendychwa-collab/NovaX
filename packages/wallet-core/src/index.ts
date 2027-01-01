/**
 * NovaX Vault-only public-chain boundary.
 * This interface carries public chain data and unsigned/signed transaction
 * artifacts only. It never accepts mnemonic, seed, root or private-key input.
 */
export type NovaXChain = "ethereum" | "bnb" | "tron" | "bitcoin" | "solana";
export type RuntimeNetwork = "testnet";

export interface ChainRuntimeConfig {
  network: RuntimeNetwork;
  rpcUrl: string;
}

export interface PublicChainRuntimeConfig {
  chains: Partial<Record<NovaXChain, ChainRuntimeConfig>>;
}

export interface NovaXPublicChainRuntime {
  readonly configuredChains: readonly NovaXChain[];
  getBalance(chain: NovaXChain, address: string): Promise<bigint>;
  getTokenBalance(chain: NovaXChain, address: string, tokenAddress: string): Promise<bigint>;
  quoteTransaction(chain: NovaXChain, unsignedTransaction: unknown): Promise<{ fee: bigint; [key: string]: unknown }>;
  buildUnsignedTransaction(chain: NovaXChain, intent: unknown): Promise<Uint8Array>;
  broadcastAuthorizedArtifact(chain: NovaXChain, signedTransaction: Uint8Array): Promise<{ hash: string }>;
  getTransaction(chain: NovaXChain, hash: string): Promise<unknown>;
  waitForTransaction(chain: NovaXChain, hash: string, options?: unknown): Promise<unknown>;
  getTransfers(chain: NovaXChain, address: string, options?: unknown): Promise<unknown>;
}

export function validatePublicChainRuntimeConfig(config: PublicChainRuntimeConfig): void {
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
