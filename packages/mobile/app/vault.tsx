import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
export default function VaultScreen(){const {t}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="NovaX Vault" title={t('vaultTitle')} subtitle={t('vaultSubtitle')}><MobileCard title={t('vaultCurrent')}><MobileStatus label={t('vaultCreateRestore')} value={t('disabledAcceptance')}/><MobileStatus label={t('nativeEngine')} value={t('notComplete')}/><MobileStatus label={t('fiveChainSigning')} value={t('notComplete')}/></MobileCard><MobileCard title={t('immutableRules')} detail={t('vaultRules')}/><MobileCard title={t('transactionPassword')} detail={t('transactionPasswordDetail')}/></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
