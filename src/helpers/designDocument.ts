import type { Design } from '@/data/entities/Design'
import type { BusinessFont, BusinessFontVariant, BusinessTypography } from '@/data/entities/BusinessFont'
import type { Item } from '@/data/entities/Item'
import type { TemplateData, TemplateDocument, TemplateInventoryItem } from '../data/entities/DesignTemplate.ts'
import { contrastTextColor } from './imageTone.ts'
import { isRecord, parseTemplateBrandOverrides } from './templateDocument.ts'
import { applyCategoryInventory } from './templatePublication.ts'
import { escapeMarkup, renderTemplateDocument } from './templateRenderer.ts'
import { applyDesignImageOverrides } from './designImages.ts'
import { mergeDesignFonts, resolveDesignTextVariants } from './designText.ts'
import type { ExchangeRate } from '../data/entities/ExchangeRate.ts'
import { designQrUrl } from './designQrCode.ts'
import { usesReferenceArtwork } from './designArtworkMode.ts'
import { designBackgroundColor } from './designBackground.ts'

type DesignDocumentOptions = {
  products?: Item[]
  exchangeRate?: ExchangeRate | null
  hideScroll?: boolean
  includePaymentSpace?: boolean
  fonts?: BusinessFont[]
  typography?: BusinessTypography
  colors?: string[]
  businessName?: string
  logoUrl?: string | null
  preview?: boolean
  useBusinessBranding?: boolean
  mobileTypography?: boolean
  mobileResponsive?: boolean
  fontScale?: number
  logoScale?: number
  textScales?: Partial<Record<'title' | 'subtitle' | 'body', number>>
  textColors?: Partial<Record<'title' | 'subtitle' | 'body' | 'price', string>>
  svgIdPrefix?: string
  pageLayout?: (document: TemplateDocument) => TemplateDocument[]
  fitInventoryToContainer?: boolean
  canvasSize?: { width: number; height: number }
  /** Render-only: compact inventory descriptions inside this list for print. */
  compactInventoryText?: string
  /** Editor-only source mapping for direct manipulation of the rendered SVG. */
  includeLayerMetadata?: boolean
  /** Share the editor's header baseline before applying saved translations. */
  alignInventoryToHeader?: boolean
  publicOrigin?: string
  fixedCanvas?: boolean
  printBleed?: number
}

/** One mobile composition for BasicEditor, public devices and single-page digital output. */
export const mobileDesignArtworkOptions = {
  fontScale: 1.5, logoScale: 1.1, mobileResponsive: true, fitInventoryToContainer: true,
} as const

export function buildDesignArtwork(design: Design, options: DesignDocumentOptions = {}): string {
  const fonts = mergeDesignFonts(options.preview ? [] : design.fonts ?? [], options.fonts ?? [])
  let document = options.preview
    ? design.previewDocument?.templateDocument ?? design.document ?? design.previewDocument?.document
    : design.document ?? design.previewDocument?.templateDocument ?? design.previewDocument?.document
  if (!document) return '<p role="status">Vista previa no disponible para este diseño.</p>'
  let data: TemplateData = structuredClone(design.previewDocument?.sampleData ?? {})
  // Runtime identity is authoritative, including missing fields. Never retain a
  // demo logo, surplus colors or template fonts when an account has none.
  const brand: TemplateData = options.useBusinessBranding ? {
    name: '', logo: '', logoUrl: '',
    color0: '#111111', color1: '#FFFFFF', color2: '#FFFFFF',
    primaryColor: '#111111', secondaryColor: '#FFFFFF', textColor: '#111111',
    titleFont: 'Inter', subtitleFont: 'Inter', bodyFont: 'Inter',
  } : isRecord(data.brand) ? data.brand as TemplateData : {}
  if (options.businessName !== undefined) brand.name = options.businessName
  if (options.logoUrl !== undefined) { brand.logoUrl = options.logoUrl ?? ''; brand.logo = options.logoUrl ?? '' }
  if (options.colors?.length) {
    options.colors.forEach((color, index) => { brand[`color${index}`] = color })
    brand.primaryColor = options.colors[0]
    brand.color1 = options.colors[1] ?? '#111111'
    brand.color2 = options.colors[2] ?? contrastTextColor(String(brand.color1))
    brand.secondaryColor = brand.color1
    brand.textColor = brand.color2
  }
  for (const [role, id] of [['title', options.typography?.titleFontId], ['subtitle', options.typography?.subtitleFontId], ['body', options.typography?.bodyFontId]]) {
    const font = fonts.find((entry) => entry.id === id)
    if (font) brand[`${role}Font`] = font.cssFamily
  }
  // Editable per-design choices win over account defaults, never over the
  // frozen template preview. The metatags themselves stay reusable.
  if (!options.preview && document.brandOverrides) {
    const overrides = parseTemplateBrandOverrides(document.brandOverrides)
    const legacyColors = overrides.colors?.length === 4
    const overrideColors = legacyColors ? overrides.colors?.slice(1) : overrides.colors
    const overrideBackground = overrides.backgroundColor ?? (legacyColors ? overrides.colors?.[0] : undefined)
    if (overrideColors?.length) {
      overrideColors.forEach((color, index) => { brand[`color${index}`] = color })
      brand.primaryColor = overrideColors[0]
      brand.secondaryColor = overrideColors[1] ?? '#111111'
      brand.textColor = overrideColors[2] ?? contrastTextColor(String(brand.secondaryColor))
      brand.color1 = brand.secondaryColor
      brand.color2 = brand.textColor
    }
    if (overrideBackground) {
      document = {
        ...document,
        background: overrideBackground,
        layers: document.layers.map((layer) => layer.id === 'background' && layer.type === 'rect' ? { ...layer, fill: overrideBackground } : layer),
      }
    }
    if (overrides.logoUrl !== undefined) {
      brand.logo = overrides.logoUrl ?? ''
      brand.logoUrl = overrides.logoUrl ?? ''
    }
    if (overrides.typography) {
      for (const [role, id] of Object.entries(overrides.typography)) {
        const font = fonts.find((entry) => entry.id === id)
        if (font) brand[`${role}Font`] = font.cssFamily
      }
    }
    if (overrides.imageOverrides) {
      document = applyDesignImageOverrides(document)
    }
  }
  data.brand = brand
  // Reserved runtime context, never a QR URL from sampleData/image overrides.
  for (const key of Object.keys(data)) if (key.startsWith('design.')) delete data[key]
  data.design = { qrCode: options.preview ? 'https://example.org/negocio/vista-previa' : designQrUrl(design, options.publicOrigin) ?? '' }
  // Flat aliases must not override real account data.
  for (const key of Object.keys(data)) if (key.startsWith('brand.')) delete data[key]
  if (options.products !== undefined || options.useBusinessBranding) {
    const items: TemplateInventoryItem[] = (options.products ?? []).map((item, index) => ({
      id: item.id, designCategoryId: design.categoryId,
      type: item.tipo === 'SERVICE' ? 'SERVICIO' : 'PRODUCTO',
      category: item.categoria, name: item.name, price: item.price, currency: item.currency,
      characteristics: item.characteristics.map((characteristic) => characteristic.text),
      images: [...item.images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.order - b.order).map((image) => image.url),
      order: index,
    }))
    data = applyCategoryInventory(data, items, design, document.showExchangeRate !== false ? options.exchangeRate ?? null : null)
  }
  const overrides = !options.preview ? parseTemplateBrandOverrides(document.brandOverrides ?? {}) : null
  // Flat keys take precedence over both flat and nested published sample text.
  if (overrides?.textValues) data = { ...data, ...overrides.textValues }
  try {
    return renderTemplateDocument(document, data, {
      fontScale: options.fontScale,
      logoScale: (overrides?.logoScale ?? 1) * (options.logoScale ?? 1),
      textScales: overrides?.textScales ?? options.textScales,
      textWeights: overrides?.textWeights,
      textVariants: options.preview ? undefined : resolveDesignTextVariants(document, fonts, options.typography),
      textLineHeights: overrides?.textLineHeights,
      textColors: overrides?.textColors ?? options.textColors,
      idPrefix: options.svgIdPrefix,
      mobileResponsive: options.mobileResponsive,
      pageLayout: options.pageLayout,
      fitInventoryToContainer: options.fitInventoryToContainer,
      canvasSize: options.canvasSize,
      compactInventoryText: options.compactInventoryText,
      includeLayerMetadata: options.includeLayerMetadata,
      alignInventoryToHeader: options.alignInventoryToHeader,
      fixedCanvas: options.fixedCanvas,
      printBleed: options.printBleed,
    })
  }
  catch (error) {
    if (options.pageLayout) throw error
    return '<p role="status">El documento del diseño no es válido.</p>'
  }
}

export function buildDesignDocument(design: Design, options: DesignDocumentOptions = {}): string {
  const { hideScroll = false, includePaymentSpace = false, typography } = options
  const fonts = mergeDesignFonts(options.preview ? [] : design.fonts ?? [], options.fonts ?? [])
  const prefix = options.svgIdPrefix ?? 'design'
  const sourceDocument = options.preview
    ? design.previewDocument?.templateDocument ?? design.document ?? design.previewDocument?.document
    : design.document ?? design.previewDocument?.templateDocument ?? design.previewDocument?.document
  const bodyBackground = designBackgroundColor({ ...design, document: sourceDocument ?? null }, options.colors, options.useBusinessBranding === true)
  const html = buildDesignArtwork(design, { ...options, svgIdPrefix: `${prefix}-reference` })
  const responsive = options.mobileTypography && !options.preview && !usesReferenceArtwork(design)
  const mobileHtml = responsive ? buildDesignArtwork(design, { ...options, ...mobileDesignArtworkOptions, svgIdPrefix: `${prefix}-mobile` }) : ''
  const artwork = responsive
    ? `<div class="design-artwork-default">${html}</div><div class="design-artwork-mobile">${mobileHtml}</div>`
    : html
  const mobileCss = responsive
    ? '.design-artwork-mobile{display:none}@media screen and (max-width:640px){.design-artwork-default{display:none}.design-artwork-mobile{display:block}}'
    : ''
  const scrollCss = hideScroll ? 'html,body{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}' : ''
  const paymentSpaceCss = includePaymentSpace ? 'body{padding-bottom:88px}' : ''
  const fontLinks = renderGoogleFontLinks(fonts)
  const fontCss = renderFontCss(fonts, typography)
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${fontLinks}<style>html,body{margin:0;min-height:100%;width:100%}body{box-sizing:border-box;background:${escapeMarkup(bodyBackground)}}svg{max-width:100%}${scrollCss}${paymentSpaceCss}${mobileCss}</style>${fontCss ? `<style id="design-fonts">${escapeStyle(fontCss)}</style>` : ''}</head><body>${artwork}</body></html>`
}

function renderGoogleFontLinks(fonts: BusinessFont[]): string {
  const stylesheetUrl = buildGoogleFontStylesheetUrl(fonts)
  if (!stylesheetUrl) return ''

  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${escapeMarkup(stylesheetUrl)}">`
}

export function buildGoogleFontStylesheetUrl(fonts: BusinessFont[]): string | null {
  const googleFonts = fonts.filter((font) => font.provider === 'GOOGLE')
  if (googleFonts.length === 0) return null

  const params = new URLSearchParams()
  for (const font of googleFonts) {
    const variants = font.variants.length > 0 ? font.variants : [{ weight: 400, style: 'normal' } as BusinessFontVariant]
    const hasItalic = variants.some((variant) => variant.style === 'italic')
    const axisValues = variants
      .map((variant) => `${variant.style === 'italic' ? 1 : 0},${variant.weight}`)
      .sort()
      .filter((value, index, values) => values.indexOf(value) === index)

    const axis = hasItalic ? `ital,wght@${axisValues.join(';')}` : `wght@${axisValues.map((value) => value.split(',')[1]).join(';')}`
    params.append('family', `${font.providerKey}:${axis}`)
  }
  params.set('display', 'swap')

  return `https://fonts.googleapis.com/css2?${params.toString()}`
}

function renderFontCss(fonts: BusinessFont[], typography?: BusinessTypography): string {
  if (fonts.length === 0 || !typography) return ''

  const displayFont = fonts.find((font) => font.id === typography.titleFontId) ?? fonts[0]
  const subtitleFont = fonts.find((font) => font.id === typography.subtitleFontId) ?? displayFont
  const bodyFont = fonts.find((font) => font.id === typography.bodyFontId) ?? displayFont
  const displayFamily = quoteCssFamily(displayFont.cssFamily)
  const bodyFamily = quoteCssFamily(bodyFont.cssFamily)

  const subtitleFamily = quoteCssFamily(subtitleFont.cssFamily)
  return `:root{--design-font-title:${displayFamily};--design-font-subtitle:${subtitleFamily};--design-font-text:${bodyFamily}}body{font-family:var(--design-font-text),sans-serif}h1{font-family:var(--design-font-title),sans-serif}h2,h3,h4,h5,h6{font-family:var(--design-font-subtitle),sans-serif}`
}

function quoteCssFamily(family: string): string {
  return `'${family.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

function escapeStyle(value: string): string {
  return value.replaceAll('<', '\\3c ').replaceAll('>', '\\3e ')
}
