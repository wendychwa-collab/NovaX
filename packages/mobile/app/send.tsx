import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
export default function SendScreen(){const {t}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="Send" title={t('fiveChainPending')} subtitle={t('sendPending')}><MobileCard title={t('signingDisabled')}/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
