import React from 'react'
import { Stack } from 'expo-router'
import { AutoLock } from '../src/security/AutoLock'
import { NovaXLanguageProvider } from '../src/i18n'

function AppShell() {
  return (
    <NovaXLanguageProvider>
      <AutoLock />
      <Stack screenOptions={{ headerShown: false }} />
    </NovaXLanguageProvider>
  )
}

/** No ordinary WDK WalletManager or BIP-39 provider is mounted in the app shell. */
export default function RootLayout() {
  return <AppShell />
}
