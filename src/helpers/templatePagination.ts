import type { TemplateDocument, TemplateLayer } from '../data/entities/DesignTemplate.ts'
import type { TemplateExportConfiguration } from '../data/entities/TemplateExportConfiguration.ts'

export type PaginationSettings = NonNullable<TemplateExportConfiguration['pagination']>
type Block = { layer: TemplateLayer; top: number; bottom: number; keepNext: boolean }
const n = (value: unknown, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? value : fallback

/** Bounds use the same line estimates as the SVG renderer. Never crop an oversized block. */
function bottom(layer: TemplateLayer): number {
  const own = typeof layer.height === 'number' ? layer.height : layer.type === 'text'
    ? (layer.text ?? '').split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / Math.max(1, Math.floor(n(layer.width, 800) / (n(layer.fontSize, 32) * 0.6 + n(layer.letterSpacing)))))), 0) * n(layer.fontSize, 32) * n(layer.lineHeight, 1.2)
    : layer.type === 'circle' ? n(layer.radius, 100) * 2 : 0
  return layer.y + Math.max(own, ...(layer.children ?? []).map(bottom), 0) * n(layer.scaleY, 1)
}
function assertUpright(layer: TemplateLayer) {
  if (n(layer.rotation) !== 0 || n(layer.scaleX, 1) <= 0 || n(layer.scaleY, 1) <= 0 || layer.overflow === 'clip') {
    throw new Error(`Paginación: la capa «${layer.name ?? layer.id}» debe estar sin rotación, recorte ni escala negativa.`)
  }
}
function hasList(layer: TemplateLayer): boolean {
  return Boolean(layer.source || layer.children?.some(hasList))
}

/** Split at semantic list rows (products), not at pixel slices. Headers stay with the next row. */
function blocksFor(layer: TemplateLayer, x = 0, y = 0, sx = 1, sy = 1, opacity = 1): Block[] {
  if (layer.visible === false) return []
  assertUpright(layer)
  if (!hasList(layer) || layer.paginationRole === 'item') {
    const top = y + layer.y * sy
    return [{
      layer: { id: `block-${layer.id}`, type: 'group', x: 0, y: 0, opacity, children: [{ ...layer, x: x + layer.x * sx, y: 0, scaleX: n(layer.scaleX, 1) * sx, scaleY: n(layer.scaleY, 1) * sy }] },
      top, bottom: y + bottom(layer) * sy, keepNext: false,
    }]
  }
  if (layer.source && n(layer.columns, 1) > 1) throw new Error('Paginación: usa una lista vertical de una columna para el contenido.')
  if (layer.source && n(layer.gap, 16) < 0) throw new Error('Paginación: las listas necesitan separación no negativa entre filas.')
  const children = (layer.children ?? []).filter((child) => child.visible !== false)
  const result: Block[] = []
  for (let index = 0; index < children.length; index++) {
    const child = children[index]
    const parts = blocksFor(child, x + layer.x * sx, y + layer.y * sy, sx * n(layer.scaleX, 1), sy * n(layer.scaleY, 1), opacity * n(layer.opacity, 1))
    // Static category headings are followed by a nested product list. Keep them together.
    if (!hasList(child) && children.slice(index + 1).some(hasList)) {
      for (const part of parts) part.keepNext = true
    }
    result.push(...parts)
  }
  return result
}

export function validatePaginationLayers(document: TemplateDocument, settings: PaginationSettings): void {
  const content = document.layers.find((layer) => layer.id === settings.contentLayerId)
  if (!content || !content.source || content.visible === false) throw new Error('Paginación: selecciona una lista de contenido visible de primer nivel en la plantilla.')
  assertUpright(content)
  const assigned = new Set([settings.contentLayerId, ...settings.headerLayerIds, ...settings.footerLayerIds, 'background'])
  const omitted = document.layers.find((layer) => layer.visible !== false && !assigned.has(layer.id))
  if (omitted) throw new Error(`Paginación: asigna la capa «${omitted.name ?? omitted.id}» al encabezado o al pie para no perder contenido.`)
  for (const id of [...settings.headerLayerIds, ...settings.footerLayerIds]) {
    const layer = document.layers.find((entry) => entry.id === id)
    if (!layer || id === 'background') throw new Error(`Paginación: revisa la asignación de la capa «${id}».`)
    assertUpright(layer)
    if (hasList(layer)) throw new Error('Paginación: el encabezado y pie no pueden contener listas de inventario.')
  }
}

export function paginateTemplate(document: TemplateDocument, settings: PaginationSettings, width: number, height: number, margin: number, { preservePosition = false }: { preservePosition?: boolean } = {}): TemplateDocument[] {
  validatePaginationLayers(document, settings)
  const content = document.layers.find((layer) => layer.id === settings.contentLayerId)!
  const select = (ids: string[]) => ids.map((id) => {
    const layer = document.layers.find((entry) => entry.id === id)
    if (!layer) throw new Error(`Paginación: ya no existe la capa «${id}». Revisa la configuración de la plantilla.`)
    assertUpright(layer)
    if (hasList(layer)) throw new Error('Paginación: el encabezado y pie no pueden contener listas de inventario.')
    return layer
  }).filter((layer) => layer.visible !== false)
  const headers = select(settings.headerLayerIds), footers = select(settings.footerLayerIds)
  // A positioned design is one canvas: a different header/body scale plus
  // another body inset changes the relative positions the customer arranged.
  const contentOffset = preservePosition && !settings.headerInset ? 0 : margin
  const scale = (width - contentOffset * 2) / document.width
  if (!(scale > 0) || width <= margin * 2 || height <= margin * 2) throw new Error('Paginación: los márgenes ocupan toda la página.')
  // Work in reference canvas coordinates. Scale by width only, independently of inventory length.
  const pageHeight = (height - contentOffset - margin) / scale
  // Negative coordinates intentionally crop logos/art against the top edge.
  // They must not push the other header images down.
  const headerTop = !preservePosition && headers.length ? Math.max(0, Math.min(...headers.map((layer) => layer.y))) : 0
  const headerHeight = Math.max(0, ...headers.map(bottom)) - headerTop
  const headerScale = settings.headerInset ? scale : width / document.width
  const headerOffset = settings.headerInset ? margin : 0
  const footerTop = footers.length ? Math.min(...footers.map((layer) => layer.y)) : 0
  const footerHeight = Math.max(footerTop, ...footers.map(bottom)) - footerTop
  const gap = n(content.gap, 16)
  const blocks = blocksFor(content)
  const pages: TemplateDocument[] = []
  let cursor = 0
  do {
    const first = pages.length === 0
    const header = (first || settings.repeatHeader) && headers.length > 0
    const footer = settings.repeatFooter && footers.length > 0
    const automaticStart = header ? Math.max(0, (headerOffset + headerHeight * headerScale - contentOffset) / scale) + gap
      : (margin - contentOffset) / scale
    // Preserve the first block's canvas coordinate, including manual movement
    // of the whole list/category. Only continuation pages rebase at their top.
    const start = preservePosition && first ? blocks[0]?.top ?? content.y : automaticStart
    const end = pageHeight - (footers.length ? footerHeight + gap : 0)
    if (preservePosition && first && (start < -0.001 || start >= end)) {
      throw new Error('Paginación: la posición del contenido queda fuera de la primera página. Ajusta su posición o usa una página mayor; no se recolocará ni recortará automáticamente.')
    }
    if (end <= start) throw new Error('Paginación: el encabezado, pie y márgenes ocupan toda la página.')
    const layers: TemplateLayer[] = []
    let at = start
    const initial = cursor
    while (cursor < blocks.length) {
      let last = cursor
      while (blocks[last].keepNext && last + 1 < blocks.length) last++
      const group = blocks.slice(cursor, last + 1)
      const origin = group[0].top
      const blockHeight = Math.max(...group.map((block) => block.bottom)) - origin
      const sourceSpacing = cursor > initial ? origin - blocks[cursor - 1].bottom : 0
      const spacing = preservePosition ? sourceSpacing : Math.max(0, sourceSpacing)
      if (at + spacing + blockHeight > end + 0.001) {
        if (cursor === initial) throw new Error('Paginación: un producto o encabezado supera el área disponible. Reduce ese bloque, ajusta los márgenes o usa una página mayor; no se recortará ni encogerá automáticamente.')
        break
      }
      layers.push(...group.map((block) => ({ ...block.layer, y: at + spacing + block.top - origin })))
      at += spacing + blockHeight
      cursor = last + 1
    }
    const isLast = cursor >= blocks.length
    if (footer || (isLast && footers.length)) {
      layers.push(...footers.map((layer) => ({ ...layer, y: pageHeight - footerHeight + layer.y - footerTop })))
    }
    pages.push(makePage(layers, header))
    if (pages.length > 100) throw new Error('Paginación: máximo de 100 páginas.')
  } while (cursor < blocks.length)
  return pages

  function makePage(layers: TemplateLayer[], includeHeader: boolean): TemplateDocument {
    const background = document.layers.find((layer) => layer.id === 'background')
    return { ...document, width, height, layers: [
      ...(background ? [{ ...background, x: 0, y: 0, width, height, scaleX: 1, scaleY: 1 }] : []),
      ...(includeHeader ? [{ id: 'page-header', type: 'group' as const, x: headerOffset, y: headerOffset,
        scaleX: headerScale, scaleY: headerScale, width: document.width,
        children: headers.map((layer) => ({ ...layer, y: layer.y - headerTop })) }] : []),
      { id: 'page-content', type: 'group', x: contentOffset, y: contentOffset, scaleX: scale, scaleY: scale, width: document.width, children: layers },
    ] }
  }
}
