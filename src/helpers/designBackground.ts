import type { Design } from '../data/entities/Design.ts'
import type { TemplateData, TemplateDocument, TemplateLayer } from '../data/entities/DesignTemplate.ts'
import { isRecord, resolveTemplateString } from './templateDocument.ts'
import { contrastTextColor } from './imageTone.ts'

/** Match the actual background layer, including shorthand HEX and brand bindings. */
export function designBackgroundColor(design: Pick<Design, 'document' | 'previewDocument'>, colors: string[] = [], useBusinessBranding = true): string {
  const document = design.document ?? design.previewDocument?.templateDocument ?? design.previewDocument?.document
  if (!document) return '#FFFFFF'
  const stored = document.brandOverrides?.colors
  const palette = stored?.length === 4 ? stored.slice(1) : stored?.length ? stored : colors
  const overrides = document.brandOverrides
  const sample = design.previewDocument?.sampleData
  const brand: TemplateData = useBusinessBranding ? {
    color0: '#111111', color1: '#FFFFFF', color2: '#FFFFFF',
    primaryColor: '#111111', secondaryColor: '#FFFFFF', textColor: '#111111',
  } : isRecord(sample?.brand) ? { ...sample.brand } : {}
  if (palette.length) {
    palette.forEach((color, index) => { brand[`color${index}`] = color })
    brand.primaryColor = palette[0]
    brand.color1 = palette[1] ?? '#111111'
    brand.color2 = palette[2] ?? contrastTextColor(String(brand.color1))
    brand.secondaryColor = brand.color1
    brand.textColor = brand.color2
  }
  const background = overrides?.backgroundColor ?? (stored?.length === 4 ? stored[0] : undefined)
    ?? findBackground(document.layers)?.fill ?? document.background
  const resolved = resolveTemplateString(String(background), { ...sample, brand })
  return validColor(resolved) ? resolved : validColor(document.background) ? document.background : '#FFFFFF'
}

function findBackground(layers: TemplateDocument['layers']): TemplateLayer | undefined {
  for (const layer of layers) {
    if (layer.id === 'background' && layer.type === 'rect') return layer
    const child = layer.children && findBackground(layer.children)
    if (child) return child
  }
}

function validColor(value: string): boolean {
  return /^(#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d.,%\s/-]+\))$/i.test(value)
}
