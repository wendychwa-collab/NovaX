import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { NOVAX_NETWORKS } from '../src/config/wdk'
import { useNovaXTranslation } from '../src/i18n'
export default function ReceiveScreen(){const {t}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="Receive" title={t('receiveTitle')} subtitle={t('receiveSubtitle')}>{NOVAX_NETWORKS.map(n=><MobileCard key={n.id} title={n.label}><MobileStatus label={t('address')} value={t('waitingAddress')}/></MobileCard>)}<MobileCard title={t('safetyTip')} detail={t('receiveSafety')}/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
