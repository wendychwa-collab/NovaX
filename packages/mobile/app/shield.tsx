import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
export default function ShieldScreen(){const {t}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="NovaX Shield" title={t('shieldTitle')} subtitle={t('shieldSubtitle')}><MobileCard title={t('riskEngine')}><MobileStatus label={t('addressRisk')} value={t('notConnected')}/><MobileStatus label={t('contractParsing')} value={t('notConnected')}/><MobileStatus label={t('simulation')} value={t('notConnected')}/></MobileCard><MobileCard title={t('signingProtection')} detail={t('shieldSigning')}/><MobileCard title={t('networkStatus')} detail={t('shieldStatus')}/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
