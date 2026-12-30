import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useWalletManager } from '@tetherto/wdk-react-native-core'

export function AutoLock() {
  const wallet = useWalletManager()
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'inactive' || next === 'background') {
        void wallet.lock().catch(() => undefined)
      }
    })
    return () => subscription.remove()
  }, [wallet.lock])
  return null
}
