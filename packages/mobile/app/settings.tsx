import React from 'react'
import { StyleSheet, View } from 'react-native'
import { MobileCard, MobileScreen, MobileStatus } from '../src/components/MobileScreen'
import { MobileNavigation } from '../src/components/MobileNavigation'
import { NovaXTheme as T } from '../src/theme/tokens'
import { useNovaXTranslation } from '../src/i18n'
export default function SettingsScreen(){const {t,language}=useNovaXTranslation();return <View style={s.page}><MobileScreen eyebrow="Settings" title={t('settingsTitle')} subtitle={t('settingsSubtitle')}><MobileCard title={t('securityPrivacy')}><MobileStatus label={t('autoLock')} value={t('basicProtection')}/><MobileStatus label={t('biometrics')} value={t('deviceManaged')}/><MobileStatus label={t('cloudBackup')} value={t('unsupported')}/></MobileCard><MobileCard title="Vault"><MobileStatus label={t('vaultCurrent')} value={t('disabledAcceptance')}/><MobileStatus label={t('vaultRecovery')} value={t('originalSharesOnly')}/></MobileCard><MobileCard title={t('app')}><MobileStatus label={t('primaryPlatforms')} value={t('androidIos')}/><MobileStatus label={t('webExtension')} value={t('deferred')}/><MobileStatus label="Detected language" value={language}/></MobileCard></MobileScreen><MobileNavigation/></View>}
const s=StyleSheet.create({page:{flex:1,backgroundColor:T.color.canvas}})
