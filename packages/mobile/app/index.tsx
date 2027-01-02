import React from 'react'
import { Text, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useRouter } from 'expo-router'
import { Page, Heading, Card, Body, Eyebrow, ActionButton, StatusPill, NavLink } from '../src/ui/components'
import { useNovaTheme } from '../src/ui/theme'

const chains = [
  { name: 'Ethereum', ticker: 'ETH', network: 'Sepolia Testnet' },
  { name: 'BNB Smart Chain', ticker: 'BNB', network: 'BSC Testnet' },
  { name: 'TRON', ticker: 'TRX', network: 'Shasta Testnet' },
  { name: 'Bitcoin', ticker: 'BTC', network: 'Bitcoin Testnet' },
  { name: 'Solana', ticker: 'SOL', network: 'Devnet' },
]

export default function Home() {
  const { colors, mode } = useNovaTheme()
  const router = useRouter()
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
      <Eyebrow>Networks</Eyebrow>
      {chains.map(chain => <Card key={chain.ticker} style={{ paddingVertical: 13 }}>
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
      </Card>)}
    </View>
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
