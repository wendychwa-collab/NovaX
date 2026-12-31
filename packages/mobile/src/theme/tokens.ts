export const NovaXTheme = {
  color: {
    canvas: '#080d15',
    surface: '#101925',
    surfaceElevated: '#141f2d',
    border: '#253447',
    text: '#eef3f9',
    textSecondary: '#91a1b4',
    textMuted: '#74869c',
    brand: '#a8c7e8',
    brandStrong: '#c5dcf2',
    success: '#73d0a6',
    warning: '#d6b36f',
    danger: '#ef858b',
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 32, section: 44 },
  radius: { sm: 9, md: 12, card: 18, pill: 999 },
  type: { caption: 10, small: 12, body: 14, section: 16, title: 26, hero: 42 },
  touchTarget: { ios: 44, android: 48 },
} as const

export type NovaXThemeColor = keyof typeof NovaXTheme.color
