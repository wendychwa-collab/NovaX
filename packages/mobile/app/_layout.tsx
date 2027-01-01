import 'react-native-get-random-values'
import React from 'react'
import { Stack } from 'expo-router'
import { WdkAppProvider } from '@tetherto/wdk-react-native-core'
import { wdkConfigs } from '../src/config/wdk'
import { AutoLock } from '../src/security/AutoLock'
import { NovaXLanguageProvider } from '../src/i18n'
import wdkBundle from '../.wdk-bundle/wdk-worklet.bundle.js'
function AppShell(){return <NovaXLanguageProvider><AutoLock/><Stack screenOptions={{headerShown:false}}/></NovaXLanguageProvider>}
export default function RootLayout(){return <WdkAppProvider wdkConfigs={wdkConfigs} bundle={{bundle:wdkBundle as string}}><AppShell/></WdkAppProvider>}
