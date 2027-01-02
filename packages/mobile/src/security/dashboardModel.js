import { evaluateTransaction } from '@novax/shield'

export const NOVAX_CHAINS = Object.freeze([
  Object.freeze({ id: 'ethereum', name: 'Ethereum', ticker: 'ETH', network: 'Sepolia Testnet' }),
  Object.freeze({ id: 'bnb', name: 'BNB Smart Chain', ticker: 'BNB', network: 'BSC Testnet' }),
  Object.freeze({ id: 'tron', name: 'TRON', ticker: 'TRX', network: 'Shasta Testnet' }),
  Object.freeze({ id: 'bitcoin', name: 'Bitcoin', ticker: 'BTC', network: 'Bitcoin Testnet' }),
  Object.freeze({ id: 'solana', name: 'Solana', ticker: 'SOL', network: 'Devnet' })
])

const demoIntents = Object.freeze({
  ethereum: { chain: 'ethereum', operation: 'ethereum_transfer', to: '0x0000000000000000000000000000000000000001', amount: '1', decoded: true },
  bnb: { chain: 'bnb', operation: 'bnb_transfer', to: '0x0000000000000000000000000000000000000001', amount: '1', decoded: true },
  tron: { chain: 'tron', operation: 'tron_transfer', to: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8', amount: '1', decoded: true },
  bitcoin: { chain: 'bitcoin', operation: 'bitcoin_transfer', to: 'tb1qfm9h8s7j6p5r4w3x2z0c9v8n7m6k5j4h3g2f1e', amount: '1', decoded: true },
  solana: { chain: 'solana', operation: 'solana_transfer', to: '11111111111111111111111111111111', amount: '1', decoded: true }
})

export function selectDashboardChain(chainId) {
  if (!NOVAX_CHAINS.some(chain => chain.id === chainId)) throw new Error('Unsupported NovaX chain')
  return chainId
}

export function evaluateShieldDemo(chainId) {
  const intent = demoIntents[chainId]
  if (!intent) throw new Error('Unsupported NovaX chain')
  return evaluateTransaction(intent)
}
