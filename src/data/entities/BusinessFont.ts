export type BusinessFontProvider = 'GOOGLE' | 'STORAGE'
export type BusinessFontStyle = 'normal' | 'italic' | 'oblique'

export interface BusinessFontVariant {
  id: string
  weight: number
  style: BusinessFontStyle
  format: 'WOFF2' | 'WOFF' | null
  storagePath: string | null
}

export interface BusinessFont {
  id: string
  provider: BusinessFontProvider
  providerKey: string
  name: string
  cssFamily: string
  variants: BusinessFontVariant[]
}

export interface BusinessTypography {
  titleFontId: string | null
  subtitleFontId: string | null
  bodyFontId: string | null
}
