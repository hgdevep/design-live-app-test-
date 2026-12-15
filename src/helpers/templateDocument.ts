import type { TemplateBrandOverrides, TemplateData, TemplateDocument, TemplateImageOverride, TemplateInventoryLimits, TemplateLayer, TemplateValue } from '../data/entities/DesignTemplate.ts'
import { fitAdaptiveTextGroup, isAdaptiveTextGroup, type MeasureTemplateText } from './templateText.ts'

const layerTypes = new Set(['text', 'rect', 'circle', 'image', 'qrCode', 'repeat', 'list', 'group', 'polygon', 'line'])
const numericFields = ['x', 'y', 'width', 'height', 'radius', 'rotation', 'scaleX', 'scaleY', 'positionOffsetX', 'positionOffsetY', 'opacity', 'fontSize', 'strokeWidth', 'cornerRadius', 'lineHeight', 'letterSpacing', 'columns', 'gap', 'rowHeight', 'limit', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'contentPaddingX', 'contentPaddingY']
const stringFields = ['id', 'name', 'text', 'src', 'tint', 'fill', 'stroke', 'fontFamily', 'fontStyle', 'fontRole', 'align', 'fit', 'source', 'shadowColor']
const booleanFields = ['visible', 'locked', 'hasShadow', 'listening', 'isLogo', 'fitText', 'hideIfEmpty']
const forbiddenKeys = new Set(['__proto__', 'prototype', 'constructor'])

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isTemplateTextPath(path: string): boolean {
  return /^text\.[\w-]+(?:\.[\w-]+)*$/.test(path) && !path.split('.').some((part) => forbiddenKeys.has(part))
}

export function parseTemplateData(value: unknown): TemplateData {
  if (!isRecord(value)) throw new Error('Los datos de prueba deben ser un objeto JSON.')
  const visit = (entry: unknown, depth: number) => {
    if (depth > 20) throw new Error('El JSON tiene demasiados niveles.')
    if (Array.isArray(entry)) entry.forEach((child) => visit(child, depth + 1))
    else if (isRecord(entry)) Object.entries(entry).forEach(([key, child]) => {
      if (forbiddenKeys.has(key)) throw new Error(`Clave no permitida: ${key}.`)
      visit(child, depth + 1)
    })
    else if (entry !== null && !['string', 'number', 'boolean'].includes(typeof entry)) {
      throw new Error('Solo se permiten valores JSON.')
    }
    else if (typeof entry === 'number' && !Number.isFinite(entry)) throw new Error('Número no válido.')
  }
  visit(value, 0)
  return structuredClone(value) as TemplateData
}

export function parseTemplateBrandOverrides(value: unknown): TemplateBrandOverrides {
  if (!isRecord(value)) throw new Error('La personalización de marca debe ser un objeto.')
  const result: TemplateBrandOverrides = {}
  if (value.backgroundColor !== undefined) {
    if (typeof value.backgroundColor !== 'string' || !/^#[\da-f]{6}$/i.test(value.backgroundColor)) {
      throw new Error('El color de fondo debe estar en formato #RRGGBB.')
    }
    result.backgroundColor = value.backgroundColor
  }
  if (value.colors !== undefined) {
    if (!Array.isArray(value.colors) || !value.colors.length || value.colors.length > 24
      || value.colors.some((color) => typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color))) {
      throw new Error('Usa entre 1 y 24 colores en formato #RRGGBB.')
    }
    result.colors = [...value.colors] as string[]
  }
  if (value.logoUrl !== undefined) {
    if (value.logoUrl !== null && (typeof value.logoUrl !== 'string' || !safeImageSource(value.logoUrl))) {
      throw new Error('La URL del logotipo no es válida.')
    }
    result.logoUrl = value.logoUrl as string | null
  }
  if (value.logoScale !== undefined) {
    if (typeof value.logoScale !== 'number' || !Number.isFinite(value.logoScale) || value.logoScale < 0.5 || value.logoScale > 2) {
      throw new Error('El tamaño del logotipo no es válido.')
    }
    result.logoScale = value.logoScale
  }
  for (const key of ['typography', 'textScales', 'textColors'] as const) {
    if (value[key] === undefined) continue
    if (!isRecord(value[key])) throw new Error(`${key} debe ser un objeto.`)
    const target: Record<string, string | number | null> = {}
    for (const role of ['title', 'subtitle', 'body', 'price']) {
      const entry = value[key][role]
      if (entry === undefined) continue
      if (key === 'typography' && (entry !== null && typeof entry !== 'string')) throw new Error('Tipografía no válida.')
      if (key === 'textColors' && (typeof entry !== 'string' || !/^#[\da-f]{6}$/i.test(entry))) throw new Error('Color de texto no válido.')
      if (key === 'textScales' && (typeof entry !== 'number' || !Number.isFinite(entry) || entry < 0.5 || entry > 2)) throw new Error('Tamaño de texto no válido.')
      target[role] = entry as string | number | null
    }
    result[key] = target as never
  }
  for (const key of ['textWeights', 'textLineHeights'] as const) {
    const raw = value[key]
    if (raw === undefined) continue
    if (!isRecord(raw)) throw new Error(`${key} debe ser un objeto.`)
    const target: Partial<Record<'title' | 'subtitle' | 'body', number>> = {}
    for (const [role, entry] of Object.entries(raw)) {
      if (!['title', 'subtitle', 'body'].includes(role)) throw new Error('Rol de texto no válido.')
      if (typeof entry !== 'number' || !Number.isFinite(entry)) throw new Error('Valor de texto no válido.')
      if (key === 'textWeights' && ![400, 500, 700].includes(entry)) throw new Error('Grosor de texto no válido.')
      if (key === 'textLineHeights' && (entry < 0.8 || entry > 3)) throw new Error('El interlineado debe estar entre 0,8 y 3.')
      target[role as 'title' | 'subtitle' | 'body'] = entry
    }
    if (key === 'textWeights') result.textWeights = target as TemplateBrandOverrides['textWeights']
    else result.textLineHeights = target
  }
  if (value.textVariants !== undefined) {
    if (!isRecord(value.textVariants)) throw new Error('Las variantes de texto deben ser un objeto.')
    const variants: NonNullable<TemplateBrandOverrides['textVariants']> = {}
    for (const [role, id] of Object.entries(value.textVariants)) {
      if (!['title', 'subtitle', 'body'].includes(role) || typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id)) {
        throw new Error('Variante de texto no válida.')
      }
      variants[role as 'title' | 'subtitle' | 'body'] = id
    }
    result.textVariants = variants
  }
  if (value.textValues !== undefined) {
    if (!isRecord(value.textValues)) throw new Error('Los textos personalizados deben ser un objeto.')
    const texts: Record<string, string> = {}
    for (const [path, text] of Object.entries(value.textValues)) {
      if (!isTemplateTextPath(path) || typeof text !== 'string') throw new Error('Texto personalizado no válido.')
      texts[path] = text
    }
    result.textValues = texts
  }
  if (value.imageOverrides !== undefined) {
    if (!isRecord(value.imageOverrides)) throw new Error('Las imágenes personalizadas deben ser un objeto.')
    const images: Record<string, TemplateImageOverride> = {}
    for (const [id, raw] of Object.entries(value.imageOverrides)) {
      if (!isRecord(raw)
        || (raw.url !== undefined && (typeof raw.url !== 'string' || !safeImageSource(raw.url)))
        || (raw.scale !== undefined && (typeof raw.scale !== 'number' || !Number.isFinite(raw.scale) || raw.scale < 0.5 || raw.scale > 2))
        || (raw.tint !== undefined && (typeof raw.tint !== 'string' || !/^#[\da-f]{6}$/i.test(raw.tint)))) {
        throw new Error('La personalización de imagen no es válida.')
      }
      images[id] = {
        ...(raw.url !== undefined ? { url: raw.url as string } : {}),
        ...(raw.scale !== undefined ? { scale: raw.scale as number } : {}),
        ...(raw.tint !== undefined ? { tint: raw.tint as string } : {}),
      }
    }
    result.imageOverrides = images
  }
  return result
}

export function parseTemplateInventoryLimits(value: unknown): TemplateInventoryLimits {
  if (!isRecord(value)) throw new Error('inventoryLimits debe ser un objeto.')
  const limits: TemplateInventoryLimits = {}
  for (const key of ['products', 'services'] as const) {
    const limit = value[key]
    if (limit === undefined) continue
    if (limit !== null && (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 1000)) {
      throw new Error(`El máximo de ${key === 'products' ? 'productos' : 'servicios'} debe ser un entero entre 1 y 1000, o null para no limitar.`)
    }
    limits[key] = limit as number | null
  }
  return limits
}

export function parseTemplateDocument(value: unknown): TemplateDocument {
  if (!isRecord(value)) throw new Error('El documento debe ser un objeto con width, height y layers.')
  if (value.version !== undefined && value.version !== 1) throw new Error('Versión de documento no soportada.')
  for (const key of ['width', 'height']) {
    if (typeof value[key] !== 'number' || !Number.isFinite(value[key]) || value[key] < 1 || value[key] > 8192) {
      throw new Error(`${key} debe estar entre 1 y 8192 píxeles.`)
    }
  }
  if (value.background !== undefined && typeof value.background !== 'string') throw new Error('background debe ser un color o metatag.')
  if (value.showExchangeRate !== undefined && typeof value.showExchangeRate !== 'boolean') throw new Error('showExchangeRate debe ser booleano.')
  const ids = new Set<string>()
  let count = 0
  const parseLayers = (layers: unknown, depth: number, scopeIds = ids): TemplateLayer[] => {
    if (!Array.isArray(layers)) throw new Error('layers/children debe ser un arreglo.')
    if (depth > 8) throw new Error('Máximo 8 niveles de grupos/listados.')
    return layers.map((raw) => {
      if (++count > 500) throw new Error('Máximo 500 capas por plantilla.')
      if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) throw new Error('Cada capa necesita un id.')
      const sourceId = raw.id.trim()
      let normalizedId = sourceId
      let duplicateIndex = 2
      while (scopeIds.has(normalizedId)) normalizedId = `${sourceId}__${duplicateIndex++}`
      scopeIds.add(normalizedId)
      if (typeof raw.type !== 'string' || !layerTypes.has(raw.type)) throw new Error(`Tipo de capa no soportado en ${raw.id}.`)
      const clean = parseTemplateData({ ...raw, id: normalizedId }) as unknown as TemplateLayer
      // Existing image slots are accepted but become reserved QR layers.
      if (raw.type === 'qrCode' || (raw.type === 'image' && typeof raw.src === 'string' && /^\{\{\s*design\.qrCode\s*\}\}$/.test(raw.src))) {
        clean.type = 'qrCode'
        clean.src = '{{design.qrCode}}'
        if (typeof raw.width !== 'number' || typeof raw.height !== 'number' || raw.width !== raw.height
          || (raw.scaleX ?? 1) !== (raw.scaleY ?? 1)) throw new Error('El código QR debe ser cuadrado, con ancho y alto iguales y escala uniforme.')
        delete clean.tint
        delete clean.clipPath
        if (raw.qrBackgroundColor !== undefined && raw.qrBackgroundColor !== ''
          && (typeof raw.qrBackgroundColor !== 'string' || !/^#[\da-f]{6}$/i.test(raw.qrBackgroundColor))) {
          throw new Error('El fondo del QR debe ser un color hexadecimal de seis dígitos o vacío para transparente.')
        }
      }
      for (const key of numericFields) {
        if (key === 'height' && raw[key] === 'auto') continue
        if (key === 'limit' && raw[key] === null) continue
        if (raw[key] !== undefined && (typeof raw[key] !== 'number' || !Number.isFinite(raw[key]) || Math.abs(raw[key]) > 100000)) {
          throw new Error(`${raw.id}.${key} debe ser un número finito (máximo 100000).`)
        }
      }
      for (const key of stringFields) {
        if (raw[key] !== undefined && typeof raw[key] !== 'string') throw new Error(`${raw.id}.${key} debe ser texto.`)
      }
      for (const key of booleanFields) {
        if (raw[key] !== undefined && typeof raw[key] !== 'boolean') throw new Error(`${raw.id}.${key} debe ser booleano.`)
      }
      for (const key of ['width', 'height', 'radius', 'fontSize', 'lineHeight', 'rowHeight', 'scaleX', 'scaleY']) {
        if (typeof raw[key] === 'number' && raw[key] <= 0) throw new Error(`${raw.id}.${key} debe ser positivo.`)
      }
      if (typeof raw.opacity === 'number' && (raw.opacity < 0 || raw.opacity > 1)) throw new Error(`${raw.id}.opacity debe estar entre 0 y 1.`)
      for (const key of ['contentPaddingX', 'contentPaddingY']) {
        if (typeof raw[key] === 'number' && raw[key] < 0) throw new Error(`${raw.id}.${key} no puede ser negativo.`)
      }
      if (raw.type === 'repeat' || raw.type === 'list') {
        if (typeof raw.source !== 'string' || !raw.source.trim()) throw new Error(`${raw.id} necesita source.`)
        for (const key of ['limit', 'columns']) {
          const max = key === 'limit' ? 1000 : 100
          if (raw[key] != null && (!Number.isInteger(raw[key]) || Number(raw[key]) < 1 || Number(raw[key]) > max)) {
            throw new Error(`${raw.id}.${key} debe ser un entero entre 1 y ${max}.`)
          }
        }
      }
      clean.x = Number(raw.x ?? 0)
      clean.y = Number(raw.y ?? 0)
      if (raw.type === 'list' && raw.source === undefined) throw new Error(`${raw.id} necesita source.`)
      if (raw.children !== undefined) {
        if (!['repeat', 'list', 'group'].includes(raw.type as string)) throw new Error(`${raw.id}: solo grupos/listados admiten children.`)
        clean.children = parseLayers(raw.children, depth + 1, raw.type === 'repeat' || raw.type === 'list' ? new Set<string>() : scopeIds)
      }
      if (raw.layers !== undefined && raw.children === undefined) {
        if (!['group'].includes(raw.type as string)) throw new Error(`${raw.id}: layers solo está permitido en group.`)
        clean.children = parseLayers(raw.layers, depth + 1, scopeIds)
      }
      if (raw.itemTemplate !== undefined && raw.children === undefined) {
        if (!['list', 'repeat'].includes(raw.type as string) || !isRecord(raw.itemTemplate)) throw new Error(`${raw.id}: itemTemplate solo está permitido en list.`)
        const templateLayers = raw.itemTemplate.layers
        // itemTemplate is an instance blueprint. Its IDs are intentionally
        // reused for every item, but must still be unique inside that blueprint.
        clean.children = parseLayers(templateLayers, depth + 1, new Set<string>())
        if (typeof raw.itemTemplate.layout === 'string') clean.layout = raw.itemTemplate.layout as TemplateLayer['layout']
        if (typeof raw.itemTemplate.direction === 'string') clean.direction = raw.itemTemplate.direction as TemplateLayer['direction']
        if (typeof raw.itemTemplate.gap === 'number') clean.itemTemplateGap = raw.itemTemplate.gap
      }
      // `children` is canonical. Never retain stale duplicate blueprints that
      // could overwrite inspector edits on the next save/import.
      delete clean.layers
      delete clean.itemTemplate
      return clean
    })
  }
  return fitTemplateBackground({
    version: 1, width: Number(value.width), height: Number(value.height),
    background: typeof value.background === 'string' ? value.background : '#FFFFFF',
    layers: parseLayers(value.layers, 0),
    ...(value.inventoryLimits !== undefined ? { inventoryLimits: parseTemplateInventoryLimits(value.inventoryLimits) } : {}),
    ...(value.brandOverrides !== undefined ? { brandOverrides: parseTemplateBrandOverrides(value.brandOverrides) } : {}),
    ...(value.showExchangeRate !== undefined ? { showExchangeRate: value.showExchangeRate } : {}),
  })
}

/** The root background is sized by the sheet, not by manual transforms. */
export function fitTemplateBackground(document: TemplateDocument): TemplateDocument {
  return {
    ...document,
    layers: document.layers.map((layer) => layer.id === 'background' && ['rect', 'image'].includes(layer.type)
      ? { ...layer, x: 0, y: 0, width: document.width, height: document.height, scaleX: 1, scaleY: 1, rotation: 0 }
      : layer),
  }
}

/** Supports both home.html's flat keys and nested account data; never evaluates JS. */
export function templateValue(data: TemplateData, path: string): TemplateValue | undefined {
  const parts = path.trim().split('.')
  if (parts.some((part) => forbiddenKeys.has(part))) return undefined
  if (Object.hasOwn(data, path.trim())) return data[path.trim()]
  let current: TemplateValue = data
  for (const part of parts) {
    if (Array.isArray(current)) current = current[Number(part)]
    else if (isRecord(current) && Object.hasOwn(current, part)) current = current[part] as TemplateValue
    else return undefined
  }
  return current
}

export function resolveTemplateString(value: string, data: TemplateData): string {
  return value.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (tag, key: string) => {
    const found = templateValue(data, key)
    if (found === null && /^(?:product|service|item|inventory)\.(?:price|priceLocal)$/.test(key.trim())) return ''
    return found !== undefined && found !== null && typeof found !== 'object' ? String(found) : tag
  })
}

export function repeatItems(source: string, data: TemplateData): TemplateValue[] {
  const key = source.replace(/^\s*\{\{\s*|\s*\}\}\s*$/g, '').trim()
  const value = templateValue(data, key)
  return Array.isArray(value) ? value : []
}

export interface RenderTemplateLayer extends TemplateLayer {
  children?: RenderTemplateLayer[]
  /** Original document id. Expanded list instances keep a unique `id`. */
  sourceId?: string
  /** Original fixed container height, before content expansion (render-only). */
  containerHeight?: number
}

/** Adapt inventory records to template aliases without changing stored data. */
function inventoryContext(data: TemplateData): TemplateData {
  const normalize = (value: TemplateValue): TemplateValue => {
    if (Array.isArray(value)) return value.map(normalize)
    if (!isRecord(value)) return value
    const record: TemplateData = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, normalize(child as TemplateValue)]))
    if (record.title === undefined && typeof record.name === 'string') record.title = record.name
    // A missing catalog price must not resurrect a local-price reference.
    if (record.price === null) { record.price = ''; record.priceLocal = '' }
    // Optional runtime price: never show a raw metatag when no rate is available.
    if (record.price !== undefined && record.priceLocal === undefined) record.priceLocal = ''
    const characteristics = record.characteristics ?? record.caracteristicas
    if (record.features === undefined && Array.isArray(characteristics)) {
      record.features = characteristics.map((entry) => typeof entry === 'string'
        ? entry
        : isRecord(entry) ? String(entry.text ?? entry.texto ?? '') : '').filter(Boolean).join('\n')
    }
    return record
  }
  const context = normalize(data) as TemplateData
  // A standalone category heading can use the inventory category only when
  // there is exactly one product category. Explicit values always win.
  const products = templateValue(context, 'product.productList') ?? templateValue(context, 'product.productLists')
  const groups = templateValue(context, 'product.productWithCategories')
  const categories = Array.isArray(products) ? [...new Set(products.flatMap((item) => {
    if (!isRecord(item)) return []
    const category = item.category ?? item.categoria
    return typeof category === 'string' && category ? [category] : []
  }))] : []
  const inferred = categories.length === 1 ? categories[0]
    : Array.isArray(groups) && groups.length === 1 && isRecord(groups[0]) ? groups[0].title : undefined
  if (typeof inferred === 'string' && templateValue(context, 'category.title') === undefined) {
    context.category = { ...(isRecord(context.category) ? context.category : {}), title: inferred }
  }
  return context
}

/** Bounds expansion so a large inventory cannot freeze the editor. */
export function expandTemplateLayers(layers: TemplateLayer[], data: TemplateData, options: { preserveLogoBindings?: boolean; preserveTextBindings?: boolean; preserveImageBindings?: boolean; measureTextHeight?: (layer: TemplateLayer, availableWidth: number) => number; measureTextSize?: MeasureTemplateText; availableWidth?: number; strictInventory?: boolean; fitInventoryToContainer?: boolean; compactInventoryText?: string; deferPositionOffsets?: boolean } = {}): RenderTemplateLayer[] {
  let budget = options.strictInventory ? 20000 : 2000
  const spend = () => {
    if (--budget >= 0) return true
    if (options.strictInventory) throw new Error('Paginación: el inventario supera el límite de complejidad. Divide la exportación.')
    return false
  }
  const expand = (entries: TemplateLayer[], context: TemplateData, prefix: string, availableWidth: number, compactText = false): RenderTemplateLayer[] => {
    const result: RenderTemplateLayer[] = []
    for (const entry of entries) {
      if (!spend()) break
      const layer = { ...entry, id: prefix + entry.id, sourceId: entry.id } as RenderTemplateLayer
      const compact = compactText || entry.id === options.compactInventoryText
      if (options.fitInventoryToContainer && entry.children && typeof entry.height === 'number') layer.containerHeight = entry.height
      for (const [key, value] of Object.entries(entry)) {
        // Keep logo bindings visible in the authoring canvas. A customer logo
        // is account data, not an editor demo asset; the final renderer will
        // resolve {{brand.logoUrl}} when the account context is available.
        const keepBinding = (options.preserveLogoBindings !== false && entry.type === 'image' && entry.isLogo === true && key === 'src')
          || (options.preserveImageBindings === true && ['image', 'qrCode'].includes(entry.type) && key === 'src')
          || (options.preserveTextBindings === true && entry.type === 'text' && key === 'text')
        if (typeof value === 'string' && !['id', 'type', 'source'].includes(key) && !keepBinding) layer[key] = resolveTemplateString(value, context)
      }
      if (entry.fontRole && entry.fontRole !== 'custom') {
        layer.fontFamily = String(templateValue(context, `brand.${entry.fontRole}Font`) ?? entry.fontFamily ?? 'Inter')
      }
      // Print-only reflow, before measuring: keep all details and the chosen
      // font size, but do not reserve a widely spaced line per characteristic.
      // Match semantic bindings, never template IDs, names or business/category.
      if (compact && entry.type === 'text' && !options.preserveTextBindings
        && /\{\{\s*(?:product|service|item)\.(?:features|description|characteristics|caracteristicas)\s*\}\}/.test(entry.text ?? '')) {
        layer.text = (layer.text ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).join('; ')
        layer.lineHeight = Math.min(layer.lineHeight ?? 1.2, 1.2)
        layer.height = 'auto'
      }
      if (entry.type === 'text' && entry.hideIfEmpty && !options.preserveTextBindings && !layer.text?.trim()) continue
      if (entry.type === 'text' && options.measureTextHeight) {
        layer.height = Math.max(typeof layer.height === 'number' ? layer.height : 0, options.measureTextHeight(layer, availableWidth))
      }
      if (entry.type === 'repeat' || entry.type === 'list') {
        const sourceItems = repeatItems(entry.source ?? '', context)
        if (options.strictInventory && sourceItems.length > 1000) throw new Error('Paginación: máximo de 1.000 filas por lista.')
        const items = options.strictInventory || entry.limit == null ? sourceItems : sourceItems.slice(0, entry.limit)
        const columns = entry.type === 'list' ? 1 : Math.max(1, entry.columns ?? 1)
        const gap = Math.max(0, entry.gap ?? 16)
        const listWidth = typeof entry.width === 'number' ? entry.width : 800
        const cellWidth = (listWidth - gap * (columns - 1)) / columns
        layer.type = 'group'
        layer.width = listWidth
        layer.children = []
        let rowY = 0
        let currentRowHeight = 0
        for (const [index, item] of items.entries()) {
          if (!spend()) break
          const scoped: TemplateData = {
            ...Object.fromEntries(Object.entries(context).filter(([key]) => !/^(item|product|service)\./.test(key))), item, index,
            product: item, service: item,
            category: isRecord(item) && Array.isArray(item.products) ? item : context.category ?? null,
          }
          const children = expand(entry.children ?? [], scoped, `${layer.id}:${index}:`, cellWidth, compact)
          if (entry.layout === 'flow') layoutFlow(children, entry.direction ?? 'vertical', Number(entry.itemTemplateGap ?? 8))
          // A saved row height is a minimum, never permission to overlap the
          // following item when real text, nested groups or lists grow.
          const rowHeight = Math.max(entry.rowHeight ?? 0, contentHeight(children))
          if (index % columns === 0 && index > 0) {
            rowY += currentRowHeight + gap
            currentRowHeight = 0
          }
          currentRowHeight = Math.max(currentRowHeight, rowHeight)
          layer.children.push({
            id: `${layer.id}:row:${index}`, type: 'group',
            ...(options.strictInventory ? { paginationRole: isRecord(item) && Array.isArray(item.products) ? 'section' : 'item' } : {}),
            x: (index % columns) * (cellWidth + gap),
            y: rowY,
            width: cellWidth, height: rowHeight,
            children,
          })
        }
        if (entry.height === 'auto') layer.height = items.length ? rowY + currentRowHeight : 0
      } else if (entry.children) {
        layer.children = expand(entry.children, context, `${layer.id}:`, typeof entry.width === 'number' ? entry.width : availableWidth, compact)
        // Detect against the original blueprint (whose category tag is intact).
        if (isAdaptiveTextGroup(entry)) {
          layer.fitText = true
          fitAdaptiveTextGroup(layer, availableWidth, options.measureTextSize)
        } else if (entry.layout === 'flow') layoutFlow(layer.children, entry.direction ?? 'vertical', entry.gap ?? 0)
        if (entry.height === 'auto') layer.height = contentHeight(layer.children)
      }
      if (layer.children && (options.measureTextHeight || hasAdaptiveText(layer.children)) && typeof layer.height === 'number' && layer.overflow !== 'clip') {
        layer.height = Math.max(layer.height, contentHeight(layer.children))
      }
      result.push(layer)
    }
    return result
  }
  const expanded = expand(layers, inventoryContext(data), '', options.availableWidth ?? 8192)
  if (!options.deferPositionOffsets) applyTemplatePositionOffsets(expanded)
  return expanded
}

/** Manual translations happen once, after automatic layout and mobile policy. */
export function applyTemplatePositionOffsets(layers: TemplateLayer[]): void {
  for (const layer of layers) {
    layer.x += layer.positionOffsetX ?? 0
    layer.y += layer.positionOffsetY ?? 0
    delete layer.positionOffsetX
    delete layer.positionOffsetY
    if (layer.children) applyTemplatePositionOffsets(layer.children)
  }
}

function layerHeight(layer: TemplateLayer): number {
  if (typeof layer.height === 'number') return layer.height
  if (layer.type === 'text') {
    const size = layer.fontSize ?? 32
    const chars = typeof layer.width === 'number' ? Math.max(1, Math.floor(layer.width / (size * 0.6))) : Infinity
    const lines = (layer.text ?? '').split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / chars)), 0)
    return lines * size * (layer.lineHeight ?? 1.2)
  }
  if (layer.children) return contentHeight(layer.children)
  return layer.type === 'line' ? Math.max(1, layer.strokeWidth ?? 1) : 42
}

function hasAdaptiveText(layers: TemplateLayer[]): boolean {
  return layers.some((layer) => isAdaptiveTextGroup(layer) || Boolean(layer.children && hasAdaptiveText(layer.children)))
}

function contentHeight(layers: TemplateLayer[]): number {
  return layers.reduce((max, layer) => Math.max(max, layer.y + layerHeight(layer) * (layer.scaleY ?? 1)), 0)
}

function layoutFlow(layers: TemplateLayer[], direction: string, gap: number): void {
  let offset = 0
  for (const layer of layers) {
    if (direction === 'horizontal') {
      layer.x = offset
      offset += (typeof layer.width === 'number' ? layer.width : 0) * (layer.scaleX ?? 1) + gap
    } else {
      layer.y = offset
      offset += layerHeight(layer) * (layer.scaleY ?? 1) + gap
    }
  }
}

export function collectTemplateTags(document: TemplateDocument): string[] {
  const tags = new Set<string>()
  JSON.stringify(document).replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) => {
    tags.add(key.trim())
    return ''
  })
  return [...tags].sort()
}

/** Only image source bindings represent upload slots, including nested blueprints. */
export function collectTemplateImageBindings(document: TemplateDocument): string[] {
  const paths = new Set<string>()
  const visit = (layers: TemplateLayer[]) => {
    for (const layer of layers) {
      if (layer.type === 'image') {
        for (const match of (layer.src ?? '').matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
          const path = match[1].trim()
          if (/^assets\.[\w.-]+$/.test(path) || /^brand\.logo(?:Url)?$/.test(path)) paths.add(path)
        }
      }
      if (layer.children) visit(layer.children)
    }
  }
  visit(document.layers)
  return [...paths].sort()
}

/** Only reserved bindings used by text layers become preview text fields. */
export function collectTemplateTextBindings(document: TemplateDocument): string[] {
  const paths = new Set<string>()
  const visit = (layers: TemplateLayer[]) => {
    for (const layer of layers) {
      if (layer.type === 'text') {
        for (const match of (layer.text ?? '').matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
          const path = match[1].trim()
          if (/^text\.(?:title|subtitle|paragraph(?:0|[1-9]\d*))$/.test(path)) paths.add(path)
        }
      }
      if (layer.children) visit(layer.children)
    }
  }
  visit(document.layers)
  const order = (path: string) => path === 'text.title' ? 0 : path === 'text.subtitle' ? 1 : 2
  return [...paths].sort((a, b) => order(a) - order(b) || a.localeCompare(b, 'en', { numeric: true }))
}

export function mapTemplateLayer(layers: TemplateLayer[], id: string, patch: Partial<TemplateLayer>): TemplateLayer[] {
  return layers.map((layer) => layer.id === id
    ? { ...layer, ...patch }
    : layer.children ? { ...layer, children: mapTemplateLayer(layer.children, id, patch) } : layer)
}

/** Move only among siblings; reparenting would require coordinate conversion. */
export function moveTemplateLayer(layers: TemplateLayer[], id: string, targetId: string, placement: 'above' | 'below', root = true): TemplateLayer[] {
  if (id === targetId) return layers
  const index = layers.findIndex((layer) => layer.id === id)
  if (index >= 0) {
    const targetIndex = layers.findIndex((layer) => layer.id === targetId)
    if (targetIndex < 0 || layers[index].locked || (root && (id === 'background' || (targetId === 'background' && placement === 'below')))) return layers
    const next = layers.filter((_, position) => position !== index)
    const destination = next.findIndex((layer) => layer.id === targetId) + (placement === 'above' ? 1 : 0)
    next.splice(destination, 0, layers[index])
    return next.every((layer, position) => layer === layers[position]) ? layers : next
  }
  let changed = false
  const next = layers.map((layer) => {
    if (!layer.children || layer.locked) return layer
    const children = moveTemplateLayer(layer.children, id, targetId, placement, false)
    if (children === layer.children) return layer
    changed = true
    return { ...layer, children }
  })
  return changed ? next : layers
}

export function reorderTemplateLayer(layers: TemplateLayer[], id: string, delta: 1 | -1, root = true): TemplateLayer[] {
  const index = layers.findIndex((layer) => layer.id === id)
  if (index >= 0) {
    const target = layers[index + delta]
    return target ? moveTemplateLayer(layers, id, target.id, delta === 1 ? 'above' : 'below', root) : layers
  }
  let changed = false
  const next = layers.map((layer) => {
    if (!layer.children || layer.locked) return layer
    const children = reorderTemplateLayer(layer.children, id, delta, false)
    if (children === layer.children) return layer
    changed = true
    return { ...layer, children }
  })
  return changed ? next : layers
}

export function safeImageSource(source: string): string | undefined {
  // Relative URLs, frozen image data, and http(s). No javascript/file/blob URLs.
  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(source)) return source
  if (/^https?:\/\//i.test(source) || /^\/(?!\/)/.test(source) || /^\.\.?\//.test(source)) return source
  return undefined
}
