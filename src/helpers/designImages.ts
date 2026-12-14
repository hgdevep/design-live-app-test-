import type { TemplateData, TemplateDocument, TemplateLayer } from '../data/entities/DesignTemplate.ts'
import { resolveTemplateString, safeImageSource } from './templateDocument.ts'
import { isQrLayer } from './designQrCode.ts'

export type EditableDesignImage = {
  id: string
  label: string
  url: string
  replaceable: boolean
  isSvg: boolean
  tint?: string
}

export function isSvgImage(source: string): boolean {
  return /^data:image\/svg\+xml[;,]/i.test(source) || /\.svg$/i.test(source.split(/[?#]/, 1)[0])
}

/** Discover actual image layers, not a fixed list of asset names. Logos have their own tool. */
export function getEditableDesignImages(document: TemplateDocument, data: TemplateData = {}): EditableDesignImage[] {
  const result: EditableDesignImage[] = []
  const visit = (layers: TemplateLayer[]) => {
    for (const layer of layers) {
      const source = layer.src ?? ''
      if (layer.type === 'image' && !isQrLayer(layer) && !layer.isLogo && !/\{\{\s*brand\.(logo|logoUrl)\s*\}\}/.test(source)) {
        const override = document.brandOverrides?.imageOverrides?.[layer.id]
        const resolved = resolveTemplateString(source, data)
        const replaceable = /\{\{[^{}]+\}\}/.test(source)
        const url = (replaceable ? override?.url : undefined) ?? resolved
        const rawTint = override?.tint ?? resolveTemplateString(layer.tint ?? '', data)
        const tint = /^#[\da-f]{3}$/i.test(rawTint) ? `#${[...rawTint.slice(1)].map((digit) => digit + digit).join('')}` : rawTint
        result.push({
          id: layer.id, label: layer.name?.trim() || `Imagen ${result.length + 1}`,
          url: safeImageSource(url) ?? '',
          replaceable,
          isSvg: isSvgImage(url),
          ...(/^#[\da-f]{6}$/i.test(tint) ? { tint } : {}),
        })
      }
      if (layer.children) visit(layer.children)
    }
  }
  visit(document.layers)
  return result
}

/** Color/size-only overrides keep the original source binding intact. */
export function applyDesignImageOverrides(document: TemplateDocument): TemplateDocument {
  const visit = (layers: TemplateLayer[]): TemplateLayer[] => layers.map((layer) => {
    const override = document.brandOverrides?.imageOverrides?.[layer.id]
    const updated = override && layer.type === 'image' && !isQrLayer(layer) ? {
      ...layer,
      ...(override.url !== undefined && /\{\{[^{}]+\}\}/.test(layer.src ?? '') ? { src: override.url } : {}),
      ...(override.tint !== undefined ? { tint: override.tint } : {}),
      scaleX: (layer.scaleX ?? 1) * (override.scale ?? 1),
      scaleY: (layer.scaleY ?? 1) * (override.scale ?? 1),
    } : layer
    return updated.children ? { ...updated, children: visit(updated.children) } : updated
  })
  return { ...document, layers: visit(document.layers) }
}
