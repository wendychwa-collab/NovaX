import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, usePathname } from 'expo-router'
import { NovaXTheme as T } from '../theme/tokens'
import { useNovaXTranslation } from '../i18n'
const items=[['index','wallet','/'],['receive','receive','/receive'],['send','send','/send'],['swap','swap','/swap'],['activity','activity','/activity'],['shield','shield','/shield'],['vault','vault','/vault'],['settings','settings','/settings']] as const
export function MobileNavigation(){const path=usePathname();const {t}=useNovaXTranslation();return <View style={s.wrap}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.bar}>{items.map(([id,key,href])=>{const active=path===href||(href==='/'&&path==='/');return <Pressable key={id} accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>router.push(href)} style={s.item}><View style={[s.dot,active&&s.activeDot]}/><Text style={[s.label,active&&s.active]}>{t(key)}</Text></Pressable>})}</ScrollView></View>}
const s=StyleSheet.create({wrap:{backgroundColor:'#0b131e',borderTopWidth:1,borderTopColor:T.color.border},bar:{flexGrow:1,flexDirection:'row',justifyContent:'space-around',paddingHorizontal:6,paddingTop:8,paddingBottom:10},item:{alignItems:'center',minWidth:55,minHeight:44,justifyContent:'center',gap:5},dot:{width:5,height:5,borderRadius:5,backgroundColor:T.color.textMuted},activeDot:{width:18,backgroundColor:T.color.brand},label:{fontSize:10,color:T.color.textMuted,fontWeight:'600'},active:{color:T.color.brand}})
