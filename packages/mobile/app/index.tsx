import React, { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useRouter } from 'expo-router'
import { Page, Heading, Card, Body, Eyebrow, ActionButton, StatusPill, NavLink } from '../src/ui/components'
import { useNovaTheme } from '../src/ui/theme'
import { NOVAX_CHAINS, selectDashboardChain } from '../src/security/dashboardModel'

export default function Home() {
  const { colors, mode } = useNovaTheme()
  const router = useRouter()
  const [selectedChain, setSelectedChain] = useState('ethereum')
  const selected = NOVAX_CHAINS.find(chain => chain.id === selectedChain) ?? NOVAX_CHAINS[0]
  return <Page>
    <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <View style={{ gap: 3 }}>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: 0.2 }}>NovaX</Text>
        <Eyebrow>Vault-first · Five networks</Eyebrow>
      </View>
      <StatusPill label="TESTNET ONLY" tone="warning" />
    </View>
    <Heading title="Your assets, clearly." subtitle="A single view across five independent networks. No balances are shown until verified network data is available." />
    <Card>
      <Eyebrow>Vault status</Eyebrow>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>Not initialized</Text>
      <Body muted>Slipcore native recovery and Vault creation are not yet connected to this UI. No BIP-39 wallet or recovery route is offered.</Body>
      <ActionButton label="Open Vault" onPress={() => router.push('/vault')} />
    </Card>
    <View style={{ gap: 10 }}>
      <Eyebrow>Networks · tap to inspect</Eyebrow>
      {NOVAX_CHAINS.map(chain => {
        const active = selectedChain === chain.id
        return <Pressable key={chain.id} accessibilityRole="button" accessibilityState={{ selected: active }}
          onPress={() => setSelectedChain(selectDashboardChain(chain.id))}>
          <Card style={{ paddingVertical: 13, borderColor: active ? colors.accent : colors.border }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ gap: 3 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>{chain.name}</Text>
                <Body muted>{chain.network}</Body>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 5 }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{chain.ticker}</Text>
                <StatusPill label="Awaiting QA" />
              </View>
            </View>
          </Card>
        </Pressable>
      })}
    </View>
    <Card>
      <Eyebrow>Selected network</Eyebrow>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>{selected.name}</Text>
      <Body muted>{selected.network} · Public network data is not connected in this preview.</Body>
    </Card>
    <Card>
      <Eyebrow>Security status</Eyebrow>
      <StatusPill label="Signing disabled" tone="warning" />
      <Body muted>Transfers remain unavailable until the five-chain transaction, authorization, signer, and device acceptance gates pass. This is a release-safety state, not a Shield risk block.</Body>
    </Card>
    <View style={{ gap: 8 }}>
      <NavLink label="Nova Shield · Advisory review" href="/shield" />
      <NavLink label="Appearance & settings" href="/settings" />
    </View>
  </Page>
}
