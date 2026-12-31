import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
export default function SwapScreen(){const {t}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="Swap" title={t('swapTitle')} subtitle={t('swapSubtitle')}><MobileCard title={t('swapService')}><MobileStatus label={t('liveQuote')} value={t('notConnected')}/><MobileStatus label={t('routeSlippage')} value={t('notConnected')}/><MobileStatus label={t('signing')} value={t('waitingSigning')}/></MobileCard><MobileCard title={t('securityPrinciple')} detail={t('swapSecurity')}/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
