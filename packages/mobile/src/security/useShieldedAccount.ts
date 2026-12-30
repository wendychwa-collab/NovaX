import { useCallback } from 'react'
import { useAccount } from '@tetherto/wdk-react-native-core'
import type { NovaXChain, NovaXMobileAccount } from '@novax/wallet-core/mobile-contract'
import { verifyTestnetEndpoint } from '../config/wdk'

/**
 * React Native WDK adapter for the shared NovaX account contract.
 * Reads and fee quotes use the chain-selected WDK account. Broadcast is fail-closed
 * until the five-chain decoder and end-to-end QA gate are implemented and passed.
 */
export function useShieldedAccount(network: NovaXChain, accountIndex = 0): NovaXMobileAccount {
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
    if (!quote.success || !quote.fee) throw new Error('NovaX Shield blocked transaction because a reliable fee quote is unavailable')
    return quote
  }, [account.estimateFee, network])

  const sendTransaction = useCallback(async (_params: Parameters<typeof account.send>[0]) => {
    await verifyTestnetEndpoint(network)
    throw new Error('NovaX transfers are fail-closed until all five-chain transaction decoding, signing, broadcast and confirmation tests pass')
  }, [network])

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
