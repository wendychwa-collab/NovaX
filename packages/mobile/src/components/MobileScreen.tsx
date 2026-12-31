import React, { PropsWithChildren } from 'react'
import { SafeAreaView, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { NovaXTheme as T } from '../theme/tokens'

export function MobileScreen({ title, eyebrow, subtitle, children, contentStyle }: PropsWithChildren<{ title: string; eyebrow?: string; subtitle?: string; contentStyle?: ViewStyle }>) {
  return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={[s.content, contentStyle]} keyboardShouldPersistTaps="handled">
    {eyebrow ? <Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
    <Text style={s.title}>{title}</Text>
    {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
    {children}
  </ScrollView></SafeAreaView>
}
export function MobileCard({ title, detail, children }: PropsWithChildren<{ title: string; detail?: string }>) {
  return <View style={s.card}><Text style={s.cardTitle}>{title}</Text>{detail ? <Text style={s.detail}>{detail}</Text> : null}{children}</View>
}
export function MobileStatus({ label, value = '尚未連接' }: { label: string; value?: string }) {
  return <View style={s.status}><Text style={s.statusLabel}>{label}</Text><Text style={s.statusValue}>{value}</Text></View>
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:T.color.canvas},content:{paddingHorizontal:22,paddingTop:24,paddingBottom:40},
 eyebrow:{color:T.color.brand,fontSize:10,fontWeight:'800',letterSpacing:2,marginBottom:10},
 title:{color:T.color.text,fontSize:30,fontWeight:'800',letterSpacing:-.5},
 subtitle:{color:T.color.textSecondary,fontSize:14,lineHeight:22,marginTop:10,marginBottom:22},
 card:{backgroundColor:T.color.surface,borderColor:T.color.border,borderWidth:1,borderRadius:T.radius.card,padding:18,marginBottom:13},
 cardTitle:{color:T.color.text,fontSize:16,fontWeight:'800',marginBottom:8},
 detail:{color:T.color.textSecondary,fontSize:13,lineHeight:20,marginBottom:10},
 status:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:12,borderTopWidth:1,borderTopColor:T.color.border},
 statusLabel:{color:T.color.textSecondary,fontSize:13},statusValue:{color:T.color.warning,fontSize:11,fontWeight:'700'}
})
