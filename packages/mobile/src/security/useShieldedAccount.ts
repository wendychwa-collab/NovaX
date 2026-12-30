import { useCallback } from 'react'
import { Alert } from 'react-native'
import { useAccount } from '@tetherto/wdk-react-native-core'
import { executeWithShield } from '@novax/shield'

function confirmWithUser(summary: string): Promise<boolean> {
  return new Promise(resolve => {
    Alert.alert('NovaX Shield · 交易确认', summary, [
      { text: '取消', style: 'cancel', onPress: () => resolve(false) },
      { text: '确认并继续', style: 'destructive', onPress: () => resolve(true) }
    ], { cancelable: false, onDismiss: () => resolve(false) })
  })
}

/** The mobile signing path. Do not call WDK's raw send method from UI components. */
export function useShieldedAccount(network: string, accountIndex = 0) {
  const account = useAccount({ network, accountIndex })
  const send = useCallback(async (params: Parameters<typeof account.send>[0]) => {
    const native = params.asset.isNative()
    const assetContract = native ? undefined : params.asset.getContractAddress() || undefined
    const operation = native ? `${network}_transfer` : 'token_transfer'
    const intent = { chain: network, operation, to: params.to, amount: params.amount, assetContract, decoded: true }
    return executeWithShield({
      intent,
      confirm: async () => confirmWithUser(
        `网络：${network}\n收款地址：${params.to}\n金额（最小单位）：${params.amount}\n\n请核对网络、地址与金额。未知合约调用不会被自动批准。`
      ),
      execute: () => account.send(params)
    })
  }, [account.send, network])
  return {
    address: account.address,
    isLoading: account.isLoading,
    error: account.error,
    account: account.account,
    getBalance: account.getBalance,
    estimateFee: account.estimateFee,
    send
  }
}
