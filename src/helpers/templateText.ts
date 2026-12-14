import type { TemplateLayer } from '../data/entities/DesignTemplate.ts'

export type TemplateTextSize = { width: number; height: number }
export type MeasureTemplateText = (layer: TemplateLayer) => TemplateTextSize

export function templateTextContent(layer: TemplateLayer): string {
  return (layer.text ?? '').split(/(\{\{[^{}]*\}\})/g).map((part) => part.startsWith('{{') ? part
    : layer.textTransform === 'uppercase' ? part.toUpperCase()
      : layer.textTransform === 'lowercase' ? part.toLowerCase()
        : layer.textTransform === 'capitalize' ? part.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase()) : part).join('')
}

export function supportsTextFit(layer: TemplateLayer): boolean {
  return layer.type === 'group' && layer.children?.length === 2
    && layer.children.filter((child) => child.type === 'text').length === 1
    && layer.children.filter((child) => child.type === 'rect' || child.type === 'polygon').length === 1
}

export function isAdaptiveTextGroup(layer: TemplateLayer): boolean {
  if (!supportsTextFit(layer) || layer.fitText === false) return false
  const id = typeof layer.sourceId === 'string' ? layer.sourceId : layer.id
  // Legacy category banners also benefit, including already-generated designs.
  return layer.fitText === true || /(^|:)category-header(?:__\d+)?$/.test(id)
    || Boolean(layer.children?.some((child) => child.type === 'text' && /\{\{\s*category\.(title|name)\s*\}\}/.test(child.text ?? '')))
}

/** Safe deterministic fallback for publication/SSR without a loaded font. */
export const estimateTemplateText: MeasureTemplateText = (layer) => {
  const unit = (layer.fontSize ?? 32) * 0.6 + (layer.letterSpacing ?? 0)
  const width = typeof layer.width === 'number' ? layer.width : Infinity
  const maxChars = Math.max(1, Math.floor(width / Math.max(1, unit)))
  const paragraphs = templateTextContent(layer).split('\n')
  return {
    width: Math.max(0, ...paragraphs.map((line) => Array.from(line).length * unit)),
    height: paragraphs.reduce((lines, line) => lines + Math.max(1, Math.ceil(Array.from(line).length / maxChars)), 0)
      * (layer.fontSize ?? 32) * (layer.lineHeight ?? 1.2),
  }
}

/** Resizes expanded copies only; authoring geometry and bindings stay intact. */
export function fitAdaptiveTextGroup(group: TemplateLayer, availableWidth: number, measure: MeasureTemplateText = estimateTemplateText): void {
  if (!isAdaptiveTextGroup(group)) return
  const label = group.children!.find((child) => child.type === 'text')!
  const background = group.children!.find((child) => child.type !== 'text')!
  if (background.visible === false || label.visible === false) return
  const sx = label.scaleX ?? 1, sy = label.scaleY ?? 1
  const bx = background.scaleX ?? 1, by = background.scaleY ?? 1
  const points = (background.points ?? []).flat().filter((point) => typeof point === 'number' && Number.isFinite(point)) as number[]
  const xs = points.filter((_, index) => index % 2 === 0)
  const ys = points.filter((_, index) => index % 2 === 1)
  const minX = background.type === 'polygon' && xs.length ? Math.min(...xs) : 0
  const minY = background.type === 'polygon' && ys.length ? Math.min(...ys) : 0
  const originalWidth = background.type === 'polygon' && xs.length
    ? Math.max(1, Math.max(...xs) - minX) : typeof background.width === 'number' ? background.width : 1
  const originalHeight = background.type === 'polygon' && ys.length
    ? Math.max(1, Math.max(...ys) - minY) : typeof background.height === 'number' ? background.height : 1
  const originalX = background.x + minX * bx
  const originalY = background.y + minY * by
  const maxWidth = Math.max(1, Math.min(availableWidth, typeof group.width === 'number' ? group.width : availableWidth))
  const paddingX = Math.min(group.contentPaddingX ?? Math.max(20, label.x - originalX), Math.max(0, (maxWidth - 1) / 2))
  // Display fonts can have ascenders above their nominal em box (e.g. Anton).
  // Keep breathing room even when the client's mobile typography is enlarged.
  const paddingY = Math.max(group.contentPaddingY ?? 8, Math.ceil((label.fontSize ?? 32) * 0.35))
  const natural = measure({ ...label, width: 'auto', height: 'auto' })
  const width = Math.min(maxWidth, Math.max(originalWidth * bx, natural.width * sx + paddingX * 2))
  const textWidth = Math.max(1, (width - paddingX * 2) / sx)
  // Once width is bounded, allow wrapping and make the background taller.
  const textSize = measure({ ...label, width: textWidth, height: 'auto', whiteSpace: 'pre-wrap' })
  const height = Math.max(originalHeight * by, textSize.height * sy + paddingY * 2)
  const center = Math.min(maxWidth - width / 2, Math.max(width / 2, originalX + originalWidth * bx / 2))
  background.x = center - width / 2
  background.y = originalY
  background.width = width / bx
  background.height = height / by
  if (background.type === 'polygon' && points.length) {
    background.points = points.map((point, index) => (point - (index % 2 === 0 ? minX : minY)) * (index % 2 === 0
      ? (width / bx) / originalWidth : (height / by) / originalHeight))
  }
  label.x = background.x + paddingX
  label.y = background.y + (height - textSize.height * sy) / 2
  label.width = textWidth
  label.height = textSize.height
  label.whiteSpace = 'pre-wrap'
  group.height = Math.max(typeof group.height === 'number' ? group.height : 0, background.y + height)
}
