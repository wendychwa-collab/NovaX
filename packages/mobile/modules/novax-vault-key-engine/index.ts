import { requireNativeModule } from 'expo-modules-core'

export type NovaXVaultNativeModule = Readonly<{ isAvailable: boolean }>

/** Native entry point. The current native implementation is deliberately unavailable. */
export default requireNativeModule<NovaXVaultNativeModule>('NovaXVaultKeyEngine')
