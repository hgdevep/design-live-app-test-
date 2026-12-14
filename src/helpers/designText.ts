import type { TemplateDocument, TemplateLayer, TemplateTextRole } from '../data/entities/DesignTemplate.ts'
import type { BusinessFont, BusinessFontVariant, BusinessTypography } from '../data/entities/BusinessFont.ts'
import { updateDesignBranding } from './designBranding.ts'

export function mergeDesignFonts(...lists: BusinessFont[][]): BusinessFont[] {
  return [...new Map(lists.flat().map((font) => [font.id, font])).values()]
}

export function getDesignTextFont(document: TemplateDocument, fonts: BusinessFont[], typography: Partial<BusinessTypography>, role: TemplateTextRole): BusinessFont | undefined {
  const id = document.brandOverrides?.typography?.[role] || typography[`${role}FontId`]
  return fonts.find((font) => font.id === id)
}

export function getFontVariantLabel(variant: Pick<BusinessFontVariant, 'weight' | 'style'>): string {
  const weights: Record<number, string> = { 100: 'Fina', 200: 'Extraligera', 300: 'Ligera', 400: 'Regular', 500: 'Media', 600: 'Seminegrita', 700: 'Negrita', 800: 'Extranegrita', 900: 'Negra' }
  return `${weights[variant.weight] ?? variant.weight}${variant.style === 'italic' ? ' cursiva' : variant.style === 'oblique' ? ' oblicua' : ''} · ${variant.weight}`
}

export function resolveDesignTextVariants(document: TemplateDocument, fonts: BusinessFont[], typography: Partial<BusinessTypography> = {}) {
  const result: Partial<Record<TemplateTextRole, BusinessFontVariant>> = {}
  for (const role of ['title', 'subtitle', 'body'] as const) {
    const font = getDesignTextFont(document, fonts, typography, role)
    const variant = font?.variants.find((entry) => entry.id === document.brandOverrides?.textVariants?.[role])
    if (variant) result[role] = variant
  }
  return result
}

export function changeDesignTextFont(document: TemplateDocument, role: TemplateTextRole, font: BusinessFont | null): TemplateDocument {
  const typography = { ...document.brandOverrides?.typography }
  const textVariants = { ...document.brandOverrides?.textVariants }
  const textWeights = { ...document.brandOverrides?.textWeights }
  if (font) {
    typography[role] = font.id
    const variant = font.variants.find((entry) => entry.weight === 400 && entry.style === 'normal')
      ?? font.variants.find((entry) => entry.style === 'normal') ?? font.variants[0]
    if (variant) textVariants[role] = variant.id
    else delete textVariants[role]
  } else {
    delete typography[role]
    delete textVariants[role]
  }
  delete textWeights[role]
  return updateDesignBranding(document, { typography, textVariants, textWeights })
}

export function changeDesignTextVariant(document: TemplateDocument, role: TemplateTextRole, font: BusinessFont | undefined, variantId: string | null): TemplateDocument {
  if (variantId !== null && !font?.variants.some((variant) => variant.id === variantId)) throw new Error('La variante no pertenece a esta fuente.')
  const typography = { ...document.brandOverrides?.typography }
  const textVariants = { ...document.brandOverrides?.textVariants }
  const textWeights = { ...document.brandOverrides?.textWeights }
  if (variantId === null) delete textVariants[role]
  else {
    textVariants[role] = variantId
    typography[role] = font!.id
  }
  delete textWeights[role]
  return updateDesignBranding(document, { typography, textVariants, textWeights })
}

/** Use the same semantic roles for controls and every rendered destination. */
export function getTemplateTextRole(layer: TemplateLayer): TemplateTextRole | null {
  if (layer.fontRole === 'title' || layer.fontRole === 'subtitle' || layer.fontRole === 'body') return layer.fontRole
  const match = layer.fontFamily?.match(/\{\{\s*brand\.(title|subtitle|body)Font\s*\}\}/)
  if (match) return match[1] as TemplateTextRole
  const hint = `${layer.id} ${layer.name ?? ''}`.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (/\b(subtitle|subtitulo)\b/.test(hint)) return 'subtitle'
  if (/\b(title|titulo|heading|encabezado)\b/.test(hint)) return 'title'
  if (/\b(body|texto|text|description|descripcion)\b/.test(hint)) return 'body'
  return null
}

export function getDesignTextLineHeights(document: TemplateDocument): Record<TemplateTextRole, number> {
  const defaults: Partial<Record<TemplateTextRole, number>> = {}
  const visit = (layers: TemplateLayer[]) => {
    for (const layer of layers) {
      const role = layer.type === 'text' ? getTemplateTextRole(layer) : null
      if (role && defaults[role] === undefined) defaults[role] = layer.lineHeight ?? 1.2
      if (layer.children) visit(layer.children)
    }
  }
  visit(document.layers)
  return { title: 1.2, subtitle: 1.2, body: 1.2, ...defaults, ...document.brandOverrides?.textLineHeights }
}

/** Saved price-color overrides alone do not imply that the artwork uses prices. */
export function hasDesignPriceBindings(document: TemplateDocument): boolean {
  const visit = (layers: TemplateLayer[]): boolean => layers.some((layer) => {
    if (layer.visible === false) return false
    return (layer.type === 'text' && /\{\{\s*(?:product|service|item|inventory)\.(?:price|priceLocal)\s*\}\}/.test(layer.text ?? ''))
      || Boolean(layer.children && visit(layer.children))
  })
  return visit(document.layers)
}
