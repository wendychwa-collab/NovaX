import React, { createContext, useContext, useMemo, useState } from 'react'
import { useColorScheme } from 'react-native'

export type ThemePreference = 'system' | 'light' | 'dark'

const palettes = {
  light: {
    background: '#F7F8FA', surface: '#FFFFFF', muted: '#EEF1F4',
    text: '#171A1F', secondary: '#626B76', border: '#DDE2E8',
    accent: '#2457D6', success: '#18794E', warning: '#986000',
    danger: '#B42318', disabled: '#AAB2BC',
  },
  dark: {
    background: '#101216', surface: '#191D23', muted: '#232832',
    text: '#F4F6F8', secondary: '#A8B1BC', border: '#303844',
    accent: '#8EABFF', success: '#55C58A', warning: '#F0BD58',
    danger: '#FF7770', disabled: '#59616D',
  },
} as const

type Palette = { [K in keyof typeof palettes.light]: string }
type ThemeContextValue = {
  preference: ThemePreference
  setPreference: (value: ThemePreference) => void
  mode: 'light' | 'dark'
  colors: Palette
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function NovaThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme()
  const [preference, setPreference] = useState<ThemePreference>('system')
  const mode = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference
  const value = useMemo(() => ({
    preference, setPreference, mode, colors: palettes[mode] as Palette,
  }), [preference, mode])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useNovaTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useNovaTheme must be used inside NovaThemeProvider')
  return value
}
