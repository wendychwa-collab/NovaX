import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
export default function ActivityScreen(){const {t}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="Activity" title={t('activityTitle')} subtitle={t('activitySubtitle')}><MobileCard title={t('noActivity')} detail={t('activityPending')}/><MobileCard title={t('networkStatus')} detail={t('noFake')}/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
