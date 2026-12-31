import { useCallback } from 'react'
import { useAccount } from '@tetherto/wdk-react-native-core'
import { executeWithShield, type ShieldIntent } from '@novax/shield'
import type { NovaXChain, NovaXMobileAccount, NovaXMobileTransaction } from '@novax/wallet-core/mobile-contract'
import { verifyTestnetEndpoint } from '../config/wdk'

export type NovaXShieldWarning = (context: { intent: ShieldIntent; result: { decision: 'warn'; severity: 'info'|'low'|'medium'|'high'|'critical'; reason: string; blocking: false } }) => Promise<unknown> | unknown

/**
 * The React Native WDK adapter uses the same advisory-only NovaX Shield policy
 * package as the Node WDK middleware. Shield warnings never veto a send.
 * Network identity checks and reliable fee estimation remain independent
 * execution prerequisites; they are not Shield risk decisions.
 */
export function useShieldedAccount(network: NovaXChain, accountIndex = 0, onShieldWarning?: NovaXShieldWarning): NovaXMobileAccount {
  const account = useAccount({ network, accountIndex })

  const getAddress = useCallback(async () => {
    if (!account.address) throw new Error('NovaX account address is not ready')
    return account.address
  }, [account.address])

  const getBalance = useCallback(async (assets: readonly unknown[]) => {
    await verifyTestnetEndpoint(network)
    return account.getBalance(assets as Parameters<typeof account.getBalance>[0])
  }, [account.getBalance, network])

  const quoteSendTransaction = useCallback(async (params: Parameters<typeof account.send>[0]) => {
    await verifyTestnetEndpoint(network)
    const quote = await account.estimateFee(params)
    if (!quote.success || !quote.fee) throw new Error('Unable to obtain a reliable fee quote; transaction was not submitted')
    return quote
  }, [account.estimateFee, network])

  const sendTransaction = useCallback(async (transaction: NovaXMobileTransaction) => {
    await verifyTestnetEndpoint(network)
    const native = transaction.asset.isNative()
    const contract = transaction.asset.getContractAddress()
    const intent: ShieldIntent = {
      chain: network,
      operation: native ? `${network}_transfer` : 'token_transfer',
      to: transaction.to,
      amount: transaction.amount,
      decoded: true,
      ...(native ? {} : { assetContract: contract || '' })
    }
    return executeWithShield({
      intent,
      onWarning: onShieldWarning,
      execute: () => account.send(transaction as Parameters<typeof account.send>[0])
    })
  }, [account.send, onShieldWarning, network])

  const signMessage = useCallback(async (message: string) => {
    await verifyTestnetEndpoint(network)
    return account.sign(message)
  }, [account.sign, network])

  const verifyMessage = useCallback(async (message: string, signature: string) => {
    await verifyTestnetEndpoint(network)
    return account.verify(message, signature)
  }, [account.verify, network])

  return {
    chain: network,
    address: account.address,
    isLoading: account.isLoading,
    error: account.error,
    getAddress,
    getBalance,
    quoteSendTransaction,
    sendTransaction,
    signMessage,
    verifyMessage
  }
}
