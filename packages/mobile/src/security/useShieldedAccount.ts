import { useCallback } from 'react'
import { Alert } from 'react-native'
import { useAccount } from '@tetherto/wdk-react-native-core'
import type { NovaXChain, NovaXMobileAccount } from '@novax/wallet-core/mobile-contract'
import { executeWithShield } from '@novax/shield'
import { verifyTestnetEndpoint } from '../config/wdk'

function confirmWithUser(summary: string): Promise<boolean> {
  return new Promise(resolve => {
    let settled = false
    const finish = (value: boolean) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    Alert.alert('NovaX Shield · 交易确认', summary, [
      { text: '取消', style: 'cancel', onPress: () => finish(false) },
      { text: '确认并继续', style: 'destructive', onPress: () => finish(true) }
    ], { cancelable: false, onDismiss: () => finish(false) })
  })
}

/**
 * React Native WDK adapter for the shared NovaX account contract.
 * All reads, quotes and writes go through the same chain-selected WDK account.
 * The app keeps transaction signing disabled until the five-chain QA gate passes.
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

  const sendTransaction = useCallback(async (params: Parameters<typeof account.send>[0]) => {
    await verifyTestnetEndpoint(network)
    const feeQuote = await account.estimateFee(params)
    if (!feeQuote.success || !feeQuote.fee) throw new Error('NovaX Shield blocked transaction because a reliable fee quote is unavailable')
    const native = params.asset.isNative()
    const assetContract = native ? undefined : params.asset.getContractAddress() || undefined
    const operation = native ? `${network}_transfer` : 'token_transfer'
    const intent = { chain: network, operation, to: params.to, amount: params.amount, assetContract, decoded: true }
    return executeWithShield({
      intent,
      confirm: async () => confirmWithUser(
        `网络：${network}\n收款地址：${params.to}\n资产：${params.asset.getSymbol()}\n金额（最小单位）：${params.amount}\n预估网络费（最小单位）：${feeQuote.fee}\n\n请核对网络、地址、金额和费用。未知合约调用不会被自动批准。`
      ),
      execute: () => account.send(params)
    })
  }, [account.estimateFee, account.send, network])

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
