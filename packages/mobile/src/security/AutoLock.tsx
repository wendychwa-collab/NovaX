import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useWalletManager } from '@tetherto/wdk-react-native-core'

export function AutoLock() {
  const wallet = useWalletManager()
  const lockOnResume = useRef(false)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'background') {
        lockOnResume.current = true
        void wallet.lock().then(() => { lockOnResume.current = false }).catch(() => undefined)
      } else if (next === 'active' && lockOnResume.current) {
        void wallet.lock().then(() => { lockOnResume.current = false }).catch(() => undefined)
      }
    })
    return () => subscription.remove()
  }, [wallet.lock])
  return null
}
