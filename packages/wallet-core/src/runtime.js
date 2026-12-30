import WDK from '@tetherto/wdk'
import WalletManagerEvm from '@tetherto/wdk-wallet-evm'
import WalletManagerTron from '@tetherto/wdk-wallet-tron'
import WalletManagerBtc from '@tetherto/wdk-wallet-btc'
import WalletManagerSolana from '@tetherto/wdk-wallet-solana'
import { evaluateTransaction, ShieldDecision } from '../../novax-shield/src/index.js'

const CHAIN_NAMES = ['ethereum', 'bnb', 'tron', 'bitcoin', 'solana']
const SIGNING_METHODS = new Set([
  'sendTransaction',
  'signTransaction',
  'transfer',
  'approve',
  'sendRawTransaction',
  'signAndSendTransaction',
  'sign'
])

export class ShieldConfirmationRequiredError extends Error {
  constructor(reason) {
    super(`NovaX Shield blocked signing: ${reason}`)
    this.name = 'ShieldConfirmationRequiredError'
    this.reason = reason
  }
}

function toIntent(chain, method, args) {
  const input = args?.[0]
  if (!input || typeof input !== 'object') {
    return { chain, operation: 'unknown', to: '' }
  }

  if (method === 'approve') {
    return {
      chain,
      operation: 'approval',
      to: input.spender || '',
      assetContract: input.token || '',
      amount: input.amount,
      decoded: true
    }
  }

  if (method === 'transfer') {
    const recipient = input.recipient || input.to || ''
    return {
      chain,
      operation: input.token ? 'token_transfer' : `${chain}_transfer`,
      to: recipient,
      assetContract: input.token || '',
      amount: input.amount,
      decoded: true
    }
  }

  const to = input.to || input.recipient || ''
  const data = typeof input.data === 'string' ? input.data : ''
  if (data && data !== '0x' && data !== '0x0') {
    return { chain, operation: 'contract_call', to, data, decoded: false }
  }

  return {
    chain,
    operation: chain === 'bitcoin' ? 'bitcoin_transfer' : `${chain}_transfer`,
    to,
    amount: input.value ?? input.amount,
    decoded: true
  }
}

export function createShieldedAccount(account, chain, confirmTransaction) {
  return new Proxy(account, {
    get(target, property) {
      const value = Reflect.get(target, property, target)
      if (typeof property !== 'string' || !SIGNING_METHODS.has(property) || typeof value !== 'function') {
        return typeof value === 'function' ? value.bind(target) : value
      }

      return async (...args) => {
        const intent = toIntent(chain, property, args)
        const result = evaluateTransaction(intent)
        if (result.decision === ShieldDecision.BLOCK) {
          throw new ShieldConfirmationRequiredError(result.reason)
        }
        if (typeof confirmTransaction !== 'function') {
          throw new ShieldConfirmationRequiredError('confirmation_ui_not_connected')
        }
        const confirmed = await confirmTransaction({ chain, method: property, intent, decision: result })
        if (confirmed !== true) {
          throw new ShieldConfirmationRequiredError('user_declined_or_confirmation_failed')
        }
        return Reflect.apply(value, target, args)
      }
    }
  })
}

/**
 * Creates a WDK runtime restricted to testnet endpoints.
 * The caller must pass a mnemonic obtained from the local Vault after unlock.
 * The WDK instance and raw accounts are deliberately never exposed.
 */
export function createNovaXRuntime({ mnemonic, rpc, confirmTransaction }) {
  if (!WDK.isValidSeed(mnemonic)) throw new Error('A valid unlocked mnemonic is required')
  const config = { chains: {} }
  for (const chain of CHAIN_NAMES) {
    const endpoint = rpc?.[chain]
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) {
      throw new Error(`Missing HTTPS testnet RPC for ${chain}`)
    }
    config.chains[chain] = { network: 'testnet', rpcUrl: endpoint }
  }

  const wdk = new WDK(mnemonic)
    .registerWallet('ethereum', WalletManagerEvm, { provider: rpc.ethereum })
    .registerWallet('bnb', WalletManagerEvm, { provider: rpc.bnb })
    .registerWallet('tron', WalletManagerTron, { provider: rpc.tron })
    .registerWallet('bitcoin', WalletManagerBtc, { network: 'testnet', type: 'p2wpkh' })
    .registerWallet('solana', WalletManagerSolana, { provider: rpc.solana, commitment: 'confirmed' })

  for (const chain of CHAIN_NAMES) {
    wdk.registerMiddleware(chain, async account => createShieldedAccount(account, chain, confirmTransaction))
  }

  let disposed = false
  return Object.freeze({
    configuredChains: Object.freeze([...CHAIN_NAMES]),
    async getAccount(chain, index = 0) {
      if (disposed) throw new Error('Wallet runtime has been disposed')
      if (!CHAIN_NAMES.includes(chain)) throw new Error('Unsupported NovaX chain')
      return wdk.getAccount(chain, index)
    },
    async getAddress(chain, index = 0) {
      const account = await this.getAccount(chain, index)
      return account.getAddress()
    },
    dispose() {
      if (!disposed) {
        disposed = true
        wdk.dispose()
      }
    }
  })
}
