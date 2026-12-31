import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router, usePathname } from 'expo-router'
import { NovaXTheme as T } from '../theme/tokens'
const items=[['index','錢包','/'],['receive','收款','/receive'],['activity','記錄','/activity'],['shield','Shield','/shield'],['settings','設定','/settings']] as const
export function MobileNavigation(){const path=usePathname();return <View style={s.bar}>{items.map(([id,label,href])=>{const active=path===href||(href==='/'&&path==='/');return <Pressable key={id} accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>router.push(href)} style={s.item}><View style={[s.dot,active&&s.activeDot]}/><Text style={[s.label,active&&s.active]}>{label}</Text></Pressable>})}</View>}
const s=StyleSheet.create({bar:{flexDirection:'row',justifyContent:'space-around',paddingTop:10,paddingBottom:12,backgroundColor:'#0b131e',borderTopWidth:1,borderTopColor:T.color.border},item:{alignItems:'center',minWidth:52,minHeight:44,justifyContent:'center',gap:5},dot:{width:5,height:5,borderRadius:5,backgroundColor:T.color.textMuted},activeDot:{width:18,backgroundColor:T.color.brand},label:{fontSize:10,color:T.color.textMuted,fontWeight:'600'},active:{color:T.color.brand}})
