import type { TemplateBrandOverrides, TemplateData, TemplateDocument, TemplateLayer } from '../data/entities/DesignTemplate.ts'
import { applyTemplatePositionOffsets, expandTemplateLayers, parseTemplateDocument, resolveTemplateString, safeImageSource, type RenderTemplateLayer } from './templateDocument.ts'
import { estimateTemplateText, templateTextContent } from './templateText.ts'
import { configureTemplateInventory } from './templatePublication.ts'
import { getTemplateTextRole as textRole } from './designText.ts'
import type { BusinessFontVariant } from '../data/entities/BusinessFont.ts'
import { isQrCodeUrl, qrSvgContent, resolveQrBackgroundColor } from './designQrCode.ts'

export function escapeMarkup(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character)
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function isPriceLayer(layer: TemplateLayer): boolean {
  const hint = `${layer.id} ${layer.name ?? ''}`.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return /\b(price|precio|cost|valor)\b/.test(hint)
}

function textColorRole(layer: TemplateLayer): 'title' | 'subtitle' | 'body' | 'price' | null {
  if (isPriceLayer(layer)) return 'price'
  return textRole(layer)
}

function annotateTextRoles(layers: TemplateLayer[]): void {
  for (const layer of layers) {
    if (layer.type === 'text' && !layer.fontRole) {
      const role = textRole(layer)
      if (role) layer.fontRole = role
    }
    if (layer.children) annotateTextRoles(layer.children)
  }
}

// No CSS declarations, paint-server URLs, or unresolved bindings from JSON.
function paint(value: unknown, fallback = 'none'): string {
  return typeof value === 'string' && /^(#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d.,%\s/-]+\))$/i.test(value)
    ? escapeMarkup(value) : fallback
}

function textLines(layer: TemplateLayer, parentWidth: number): string[] {
  const text = templateTextContent(layer)
  if (String(layer.whiteSpace) === 'nowrap') return text.split('\n')
  const width = number(layer.width, parentWidth)
  const size = number(layer.fontSize, 32)
  const limit = Math.max(1, Math.floor(width / (size * 0.6 + number(layer.letterSpacing))))
  return text.split('\n').flatMap((paragraph) => {
    if (!paragraph) return ['']
    const lines: string[] = []
    let line = ''
    for (const word of paragraph.split(/\s+/)) {
      if (line && line.length + word.length + 1 > limit) { lines.push(line); line = '' }
      let remaining = word
      while (remaining.length > limit) {
        if (line) { lines.push(line); line = '' }
        lines.push(remaining.slice(0, limit))
        remaining = remaining.slice(limit)
      }
      line += (line ? ' ' : '') + remaining
    }
    if (line) lines.push(line)
    return lines
  })
}

function height(layer: TemplateLayer, parentWidth: number): number {
  if (typeof layer.height === 'number') return layer.height
  if (layer.type === 'text') return textLines(layer, parentWidth).length * number(layer.fontSize, 32) * number(layer.lineHeight, 1.2)
  if (layer.children) return bottom(layer.children, number(layer.width, parentWidth))
  return layer.type === 'circle' ? number(layer.radius, 100) * 2 : 0
}

function bottom(layers: TemplateLayer[], width: number): number {
  return layers.reduce((max, layer) => {
    if (layer.visible === false) return max
    const nested = layer.children && layer.overflow !== 'clip'
      ? bottom(layer.children, number(layer.width, width)) : 0
    return Math.max(max, layer.y + Math.max(height(layer, width), nested) * number(layer.scaleY, 1))
  }, 0)
}

/** Safe, script-free SVG. Shared by device, thumbnails, inline and print previews. */
export function renderTemplateDocument(input: TemplateDocument, data: TemplateData, { fontScale = 1, logoScale = 1, textScales = {}, textWeights = {}, textVariants = {}, textLineHeights = {}, textColors = {}, idPrefix = 'design', mobileResponsive = false, fitInventoryToContainer = false, canvasSize, pageLayout, compactInventoryText, includeLayerMetadata = false, alignInventoryToHeader = false, fixedCanvas = false, printBleed = 0 }: { fontScale?: number; logoScale?: number; textScales?: Partial<Record<'title' | 'subtitle' | 'body', number>>; textWeights?: TemplateBrandOverrides['textWeights']; textVariants?: Partial<Record<'title' | 'subtitle' | 'body', Pick<BusinessFontVariant, 'weight' | 'style'>>>; textLineHeights?: TemplateBrandOverrides['textLineHeights']; textColors?: Partial<Record<'title' | 'subtitle' | 'body' | 'price', string>>; idPrefix?: string; mobileResponsive?: boolean; fitInventoryToContainer?: boolean; canvasSize?: { width: number; height: number }; pageLayout?: (document: TemplateDocument) => TemplateDocument[]; compactInventoryText?: string; includeLayerMetadata?: boolean; alignInventoryToHeader?: boolean; fixedCanvas?: boolean; printBleed?: number } = {}): string {
  const document = parseTemplateDocument(input)
  // Work only on the parsed copy, before expansion, so auto-height lists and
  // flow groups reserve space for the larger text instead of merely zooming it.
  const scale = Number.isFinite(fontScale) ? Math.min(1.5, Math.max(1, fontScale)) : 1
  const mediaScale = Number.isFinite(logoScale) ? Math.min(1.2, Math.max(1, logoScale)) : 1
  const hasTextScale = Object.values(textScales).some((value) => value !== 1)
  const hasTextStyle = Object.keys(textWeights).length > 0 || Object.keys(textVariants).length > 0 || Object.keys(textLineHeights).length > 0
  annotateTextRoles(document.layers)
  const enlarge = (layers: TemplateLayer[]): void => {
    for (const layer of layers) {
      if (layer.type === 'text') {
        const role = textRole(layer)
        if (role && textWeights[role] !== undefined) {
          layer.fontStyle = `${textWeights[role]}${layer.fontStyle?.includes('italic') ? ' italic' : ''}`
        }
        if (role && textVariants[role]) layer.fontStyle = `${textVariants[role].weight} ${textVariants[role].style}`
        if (role && textLineHeights[role] !== undefined) layer.lineHeight = textLineHeights[role]
      }
      if (layer.type === 'text' && scale !== 1) {
        const role = textRole(layer)
        const roleScale = role ? textScales[role] ?? 1 : 1
        const combinedScale = scale * roleScale
        layer.fontSize = Number((number(layer.fontSize, 32) * combinedScale).toFixed(2))
        if (typeof layer.letterSpacing === 'number') layer.letterSpacing *= combinedScale
      } else if (layer.type === 'text' && textRole(layer) && textScales[textRole(layer)!] !== undefined) {
        const role = textRole(layer)!
        layer.fontSize = Number((number(layer.fontSize, 32) * (textScales[role] ?? 1)).toFixed(2))
        if (typeof layer.letterSpacing === 'number') layer.letterSpacing *= textScales[role] ?? 1
      }
      const isLogo = layer.isLogo === true || /\{\{\s*brand\.(logo|logoUrl)\s*\}\}/.test(layer.src ?? '')
      if (layer.type === 'image' && isLogo && layer.id !== 'background' && mediaScale !== 1) {
        // Enlarge only logos around their center, retaining crop, aspect ratio
        // and rotation. Flow layouts then reserve the scaled dimensions.
        const scaleX = number(layer.scaleX, 1)
        const scaleY = number(layer.scaleY, 1)
        const dx = number(layer.width, 300) * scaleX * (mediaScale - 1) / 2
        const dy = number(layer.height, 300) * scaleY * (mediaScale - 1) / 2
        const angle = number(layer.rotation) * Math.PI / 180
        layer.x = Number((layer.x - dx * Math.cos(angle) + dy * Math.sin(angle)).toFixed(4))
        layer.y = Number((layer.y - dx * Math.sin(angle) - dy * Math.cos(angle)).toFixed(4))
        layer.scaleX = Number((scaleX * mediaScale).toFixed(6))
        layer.scaleY = Number((scaleY * mediaScale).toFixed(6))
      }
      if (layer.children) enlarge(layer.children)
    }
  }
  if (scale !== 1 || mediaScale !== 1 || hasTextScale || hasTextStyle) enlarge(document.layers)
  if (mobileResponsive) fitMobileInventoryWidth(document.layers, document.width)
  const renderData = configureTemplateInventory(data, { hasInventory: true, inventoryType: 'BOTH', uniqueItemType: null }, document.inventoryLimits)
  const layers = expandTemplateLayers(document.layers, renderData, {
    preserveLogoBindings: false,
    availableWidth: document.width,
    strictInventory: Boolean(pageLayout),
    fitInventoryToContainer: fitInventoryToContainer && !pageLayout,
    compactInventoryText,
    deferPositionOffsets: true,
    measureTextSize: (layer) => ({
      width: estimateTemplateText(layer).width,
      height: textLines(layer, document.width).length * number(layer.fontSize, 32) * number(layer.lineHeight, 1.2),
    }),
    // Use the same wrapping as the SVG even at reference size. Fixed text boxes
    // and item rows must reserve all visible lines, including inherited widths.
    // Leave room for font ink outside its nominal line box (display fonts can
    // have tall ascenders/descenders), even when a template requests gap: 0.
    measureTextHeight: (layer, parentWidth) => textLines(layer, parentWidth).length
      * number(layer.fontSize, 32) * number(layer.lineHeight, 1.2) + number(layer.fontSize, 32) * 0.35,
  })
  if (mobileResponsive || alignInventoryToHeader) reserveInventoryHeaderSpace(layers, document.width, document.height)
  if (fitInventoryToContainer && !pageLayout) fitInventoryListsToContainers(layers, document.width, document.height)
  applyTemplatePositionOffsets(layers)
  const expanded = { ...document, background: resolveTemplateString(document.background, data), layers }
  const pages = pageLayout ? pageLayout(expanded) : [expanded]
  return pages.map((page, index) => renderExpandedTemplate(page, `${idPrefix}${pageLayout ? `-page-${index}` : ''}`, textColors, Boolean(pageLayout) || fixedCanvas, pageLayout ? undefined : canvasSize, mobileResponsive, includeLayerMetadata, printBleed)).join('')
}

function renderExpandedTemplate(document: TemplateDocument, idPrefix: string, textColors: Partial<Record<'title' | 'subtitle' | 'body' | 'price', string>>, fixedHeight: boolean, canvasSize?: { width: number; height: number }, fitTextWidth = false, includeLayerMetadata = false, printBleed = 0): string {
  const layers = document.layers
  const prefix = `clip-${idPrefix.replace(/[^a-zA-Z0-9_-]/g, '-')}`
  const contentHeight = fixedHeight ? document.height : Math.max(document.height, bottom(layers, document.width))
  if (canvasSize && (![canvasSize.width, canvasSize.height].every((value) => Number.isFinite(value) && value > 0))) {
    throw new Error('El lienzo de exportación debe tener dimensiones positivas.')
  }
  // Expand only the backdrop/viewport to the destination aspect ratio. Artwork
  // stays centered at a uniform scale; no crop, stretch or transparent gutters.
  const aspect = canvasSize ? canvasSize.width / canvasSize.height : document.width / contentHeight
  const bleed = Number.isFinite(printBleed) ? Math.max(0, printBleed) : 0
  const viewportWidth = (canvasSize ? Math.max(document.width, contentHeight * aspect) : document.width) + 2 * bleed
  const viewportHeight = (canvasSize ? Math.max(contentHeight, document.width / aspect) : contentHeight) + 2 * bleed
  const viewportX = (document.width - viewportWidth) / 2
  const viewportY = (contentHeight - viewportHeight) / 2
  let serial = 0
  const render = (layer: TemplateLayer, parentWidth: number): string => {
    if (layer.visible === false) return ''
    const fullBleed = Boolean((canvasSize || bleed) && layer.id === 'background' && ['rect', 'image'].includes(layer.type))
    const width = fullBleed ? viewportWidth : number(layer.width, parentWidth)
    const h = fullBleed ? viewportHeight : height(layer, parentWidth)
    const role = layer.type === 'text' ? textColorRole(layer) : null
    const textColor = role ? textColors[role] : undefined
    const fill = textColor ?? paint(layer.fill, layer.type === 'text' ? '#111111' : 'none')
    const stroke = `stroke="${paint(layer.stroke)}" stroke-width="${number(layer.strokeWidth)}"`
    const transform = `translate(${fullBleed ? viewportX : number(layer.x)} ${fullBleed ? viewportY : number(layer.y)}) rotate(${number(layer.rotation)}) scale(${number(layer.scaleX, 1)} ${number(layer.scaleY, 1)})`
    let content = ''
    switch (layer.type) {
      case 'qrCode': {
        const url = layer.src ?? ''
        const qr = isQrCodeUrl(url) ? qrSvgContent(url, layer.qrBackgroundColor) : null
        content = qr
          ? `<g data-qr-code="" data-qr-payload="${escapeMarkup(url)}" transform="translate(${(width - Math.min(width, h)) / 2} ${(h - Math.min(width, h)) / 2}) scale(${Math.min(width, h) / qr.size})">${qr.content}</g>`
          : `<g data-qr-placeholder=""><rect width="${width}" height="${h}" fill="${resolveQrBackgroundColor(layer.qrBackgroundColor) ?? 'none'}" stroke="#111111"/><text x="${width / 2}" y="${h / 2}" text-anchor="middle" fill="#111111" font-size="${Math.min(width / 12, 24)}">Selecciona diseño QR</text></g>`
        break
      }
      case 'rect':
        content = `<rect width="${width}" height="${h}" rx="${number(layer.cornerRadius)}" fill="${fill}" ${stroke}/>`
        break
      case 'circle':
        content = `<circle r="${number(layer.radius, 100)}" fill="${fill}" ${stroke}/>`
        break
      case 'polygon':
      case 'line': {
        const points = (layer.points ?? []).flat().filter((point) => typeof point === 'number' && Number.isFinite(point)).join(' ')
        const tag = layer.type === 'polygon' ? 'polygon' : 'polyline'
        content = `<${tag} points="${points}" fill="${layer.type === 'polygon' ? fill : 'none'}" ${stroke}/>`
        if (layer.type === 'line' && includeLayerMetadata && typeof layer.sourceId === 'string') {
          // Screen-sized touch target, independent of artwork zoom or saved
          // scales. Keep the painted stroke and exported artwork unchanged.
          content = `<polyline data-position-line-hit-area="" points="${points}" fill="none" stroke="transparent" stroke-width="24" vector-effect="non-scaling-stroke"/>${content}`
        }
        break
      }
      case 'text': {
        const size = number(layer.fontSize, 32)
        const lineHeight = size * number(layer.lineHeight, 1.2)
        const lines = textLines(layer, parentWidth)
        const offset = layer.verticalAlign === 'middle' ? Math.max(0, (h - lines.length * lineHeight) / 2)
          : layer.verticalAlign === 'bottom' ? Math.max(0, h - lines.length * lineHeight) : 0
        const align = layer.align === 'center' ? 'middle' : layer.align === 'right' ? 'end' : 'start'
        const x = align === 'middle' ? width / 2 : align === 'end' ? width : 0
        const style = layer.fontStyle ?? 'normal'
        const weight = style.match(/\b[1-9]00\b/)?.[0] ?? (style.includes('bold') ? '700' : '400')
        const family = layer.fontFamily?.includes('{{') ? 'Inter' : layer.fontFamily || 'Inter'
        const spans = lines.map((line, index) => {
          // Keep every digit of nowrap prices visible at mobile font sizes.
          // Compress only an overlong line's width, never its height or content.
          const lineWidth = Array.from(line).length * Math.max(1, size * 0.6 + number(layer.letterSpacing))
          const fit = fitTextWidth && width > 0 && lineWidth > width
            ? ` textLength="${width}" lengthAdjust="spacingAndGlyphs"` : ''
          return `<tspan x="${x}" y="${offset + index * lineHeight + (lineHeight - size) / 2 + size * 0.8}"${fit}>${escapeMarkup(line)}</tspan>`
        }).join('')
        content = `<text fill="${fill}" ${stroke} font-family="${escapeMarkup(family)}" font-size="${size}" font-weight="${weight}" font-style="${style.includes('italic') ? 'italic' : style.includes('oblique') ? 'oblique' : 'normal'}" letter-spacing="${number(layer.letterSpacing)}" text-anchor="${align}" xml:space="preserve">${spans}</text>`
        break
      }
      case 'image': {
        const source = safeImageSource(layer.src ?? '')
        if (!source) break
        const clipId = `${prefix}-image-${serial++}`
        const clip = layer.clipPath
        const shape = clip?.type === 'ellipse'
          ? `<ellipse cx="${number(clip.cx, width / 2)}" cy="${number(clip.cy, h / 2)}" rx="${number(clip.rx, width / 2)}" ry="${number(clip.ry, h / 2)}"/>`
          : `<rect width="${width}" height="${h}" rx="${number(layer.cornerRadius)}"/>`
        const fit = fullBleed ? 'cover' : layer.fit ?? layer.objectFit
        const aspect = fit === 'cover' ? 'xMidYMid slice' : fit === 'stretch' || fit === 'fill' ? 'none' : 'xMidYMid meet'
        const tint = paint(layer.tint)
        const filterId = `${clipId}-tint`
        const filter = tint !== 'none'
          ? `<filter id="${filterId}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feFlood flood-color="${tint}"/><feComposite in2="SourceAlpha" operator="in"/></filter>` : ''
        content = `<defs><clipPath id="${clipId}">${shape}</clipPath>${filter}</defs><image href="${escapeMarkup(source)}" width="${width}" height="${h}" preserveAspectRatio="${aspect}" clip-path="url(#${clipId})"${filter ? ` filter="url(#${filterId})"` : ''}/>`
        break
      }
      case 'group': {
        content = (layer.children ?? []).map((child) => render(child, width)).join('')
        if (includeLayerMetadata && typeof layer.sourceId === 'string' && width > 0 && h > 0) {
          content = `<rect data-position-hit-area="" width="${width}" height="${h}" fill="transparent"/>${content}`
        }
        if (layer.overflow === 'clip') {
          const clipId = `${prefix}-group-${serial++}`
          content = `<defs><clipPath id="${clipId}"><rect width="${width}" height="${h}"/></clipPath></defs><g clip-path="url(#${clipId})">${content}</g>`
        }
        break
      }
    }
    // A background follows the content when a device view extends beyond a sheet.
    if (layer.id === 'background' && layer.type === 'rect') content = `<rect width="${fullBleed ? viewportWidth : document.width}" height="${fullBleed ? viewportHeight : contentHeight}" fill="${fill}"/>`
    const metadata = includeLayerMetadata && typeof layer.sourceId === 'string'
      ? ` data-layer-id="${escapeMarkup(layer.id)}" data-source-id="${escapeMarkup(layer.sourceId)}" data-position-scale-x="${number(layer.positionScaleX, 1)}"` : ''
    return `<g${metadata} transform="${transform}" opacity="${number(layer.opacity, 1)}">${content}</g>`
  }
  const sourceSize = canvasSize ? ` data-artwork-width="${document.width}" data-artwork-height="${contentHeight}"` : ''
  // Own typography inside the artwork: an iframe cannot inherit the app's
  // font-synthesis:none, otherwise single-weight fonts acquire fake bold/italic.
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewportX} ${viewportY} ${viewportWidth} ${viewportHeight}" width="${canvasSize?.width ?? document.width}" height="${canvasSize?.height ?? contentHeight}"${sourceSize} role="img" aria-label="Diseño" style="display:block;width:100%;height:auto;font-synthesis:none;text-rendering:optimizeLegibility"><rect x="${viewportX}" y="${viewportY}" width="${viewportWidth}" height="${viewportHeight}" fill="${paint(document.background, '#FFFFFF')}"/>${layers.map((layer) => render(layer, document.width)).join('')}</svg>`
}

function fitMobileInventoryWidth(layers: TemplateLayer[], documentWidth: number): void {
  for (const layer of layers) {
    if (typeof layer.width !== 'number' || layer.width <= 0 || (!layer.source && layer.id !== 'product-categories')) continue
    const scaleX = number(layer.scaleX, 1)
    if (scaleX <= 0) continue
    const isMenu = layer.id === 'product-categories'
    const margin = isMenu ? Math.max(24, documentWidth * 0.045) : Math.max(0, layer.x)
    // Width is local geometry. Its rendered extent also includes the saved scale.
    const availableWidth = (documentWidth - margin - (isMenu ? margin : 0)) / scaleX
    const targetWidth = isMenu ? availableWidth : Math.min(layer.width, availableWidth)
    if (targetWidth <= 0) continue
    const ratio = targetWidth / layer.width
    scaleHorizontalGeometry([layer], ratio)
    layer.x = margin
  }
}

/** Establish the shared header baseline; deliberate translations are applied afterwards. */
function reserveInventoryHeaderSpace(layers: TemplateLayer[], documentWidth: number, documentHeight: number): void {
  for (let index = 0; index < layers.length; index++) {
    const content = layers[index]
    if (!content.source || content.visible === false) continue
    const left = content.x, right = left + number(content.width, documentWidth) * number(content.scaleX, 1)
    const headers = layers.slice(0, index).filter((layer) => {
      if (layer.id === 'background' || layer.source || layer.visible === false) return false
      const width = number(layer.width, documentWidth) * number(layer.scaleX, 1)
      // A full-canvas backdrop is not a header.
      if (layer.y <= 0 && layer.x <= 0 && width >= documentWidth && height(layer, documentWidth) * number(layer.scaleY, 1) >= documentHeight) return false
      return layer.y <= content.y && layer.x < right && layer.x + width > left
    })
    if (headers.length) content.y = Math.max(content.y, bottom(headers, documentWidth) + 24)
  }
}

function scaleHorizontalGeometry(layers: TemplateLayer[], ratio: number): void {
  for (const layer of layers) {
    layer.x *= ratio
    if (typeof layer.positionOffsetX === 'number') layer.positionOffsetX *= ratio
    layer.positionScaleX = number(layer.positionScaleX, 1) * ratio
    if (typeof layer.width === 'number') layer.width *= ratio
    if (layer.layout === 'flow' && layer.direction === 'horizontal') {
      if (typeof layer.gap === 'number') layer.gap *= ratio
      if (typeof layer.itemTemplateGap === 'number') layer.itemTemplateGap *= ratio
    }
    if (Array.isArray(layer.points)) {
      layer.points = layer.points.map((point, index) => Array.isArray(point)
        ? [point[0] * ratio, ...point.slice(1)] : index % 2 === 0 ? point * ratio : point) as number[][] | number[]
    }
    if (layer.children) scaleHorizontalGeometry(layer.children, ratio)
  }
}

/** Device/editor policy: keep an ordered prefix of whole inventory rows. Exports paginate instead. */
function fitInventoryListsToContainers(layers: RenderTemplateLayer[], parentWidth: number, parentHeight: number): void {
  for (const layer of layers) {
    if (!layer.children || layer.visible === false) continue
    const width = number(layer.width, parentWidth)
    const availableHeight = Math.max(0, (parentHeight - layer.y) / number(layer.scaleY, 1))
    const containerHeight = Math.min(layer.containerHeight ?? Infinity, availableHeight)
    fitInventoryListsToContainers(layer.children, width, containerHeight)
    const source = (layer.source ?? '').replace(/[{}\s]/g, '')
    if (!/^(?:(?:product\.product|service\.service|inventory\.inventory)Lists?|item\.products)$/i.test(source)) continue
    const end = Math.max(0, containerHeight - number(layer.contentPaddingY))
    let count = 0
    while (count < layer.children.length) {
      // Repeaters may have several columns: retain or omit a complete grid row.
      let next = count + 1
      while (next < layer.children.length && layer.children[next].y === layer.children[count].y) next++
      if (bottom(layer.children.slice(count, next), width) > end + 0.001) break
      count = next
    }
    layer.children = layer.children.slice(0, count)
    layer.height = layer.containerHeight !== undefined
      ? containerHeight : Math.min(containerHeight, bottom(layer.children, width))
  }
}
