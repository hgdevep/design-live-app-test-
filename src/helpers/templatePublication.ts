import type { DesignTemplateInput, PublishedTemplatePreview, TemplateValue, TemplateData, TemplateDocument, TemplateInventoryItem, TemplateInventoryLimits } from '../data/entities/DesignTemplate.ts'
import { expandTemplateLayers, isRecord, parseTemplateData, parseTemplateDocument, parseTemplateInventoryLimits, resolveTemplateString, templateValue } from './templateDocument.ts'
import { hasExportTargets, parseTemplateExportConfiguration } from './templateExportConfiguration.ts'
import { validatePaginationLayers } from './templatePagination.ts'
import type { ExchangeRate } from '../data/entities/ExchangeRate.ts'
import { formatBolivarEquivalent } from './exchangeRate.ts'

function formatInventoryPrice(item: TemplateInventoryItem): string {
  if (item.price === null) return ''
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: item.currency }).format(item.price) }
  catch { return `${item.price.toFixed(2)} ${item.currency}` }
}

/** Copy a category catalog into preview data. Never mutate the shared records. */
export function applyCategoryInventory(data: TemplateData, items: TemplateInventoryItem[], config: Pick<DesignTemplateInput, 'hasInventory' | 'inventoryType' | 'uniqueItemType'>, rate: ExchangeRate | null = null): TemplateData {
  const rows = items.map((item) => {
    return {
      id: item.id ?? '', type: item.type, name: item.name, title: item.name,
      category: item.category, price: formatInventoryPrice(item), priceLocal: formatBolivarEquivalent(item.price, item.currency, rate) ?? '', currency: item.currency,
      characteristics: [...item.characteristics], features: item.characteristics.join('\n'),
      description: item.characteristics.join('. '), images: [...item.images], image: item.images[0] ?? '',
    }
  })
  const next: TemplateData = {
    ...data,
    product: { productList: rows.filter((item) => item.type === 'PRODUCTO') },
    service: { serviceLists: rows.filter((item) => item.type === 'SERVICIO') },
    inventory: { inventoryLists: rows },
  }
  // Legacy flat keys must not shadow data from the newly selected category.
  for (const key of Object.keys(next)) if (/^(product|service|inventory)\./.test(key)) delete next[key]
  return configureTemplateInventory(next, config)
}

/** Ephemeral canvas context. Never persist the current rate or overwrite preview edits. */
export function applyPreviewExchangeRate(data: TemplateData, items: TemplateInventoryItem[], rate: ExchangeRate | null): TemplateData {
  const byId = new Map(items.filter((item) => item.id).map((item) => [item.id, item]))
  const visit = (value: TemplateValue): TemplateValue => {
    if (Array.isArray(value)) return value.map(visit)
    if (!isRecord(value)) return value
    const next: TemplateData = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, visit(child as TemplateValue)]))
    if (value.price !== undefined) {
      const item = typeof value.id === 'string' ? byId.get(value.id) : undefined
      // Use numeric catalog prices, not guesses from arbitrary edited currency text.
      const matches = item && (value.price === item.price || value.price === formatInventoryPrice(item))
      if (value.price === null) next.price = ''
      next.priceLocal = matches ? formatBolivarEquivalent(item.price, item.currency, rate) ?? '' : ''
    }
    return next
  }
  return visit(data) as TemplateData
}

export function configureTemplateInventory(data: TemplateData, config: Pick<DesignTemplateInput, 'hasInventory' | 'inventoryType' | 'uniqueItemType'>, limits?: TemplateInventoryLimits): TemplateData {
  const records = (path: string): TemplateData[] => {
    const value = templateValue(data, path)
    return Array.isArray(value) ? value.filter(isRecord) as TemplateData[] : []
  }
  const groups = records('product.productWithCategories')
  const ungroup = (groups: TemplateData[]) => groups.flatMap((group) => Array.isArray(group.products) ? group.products.flatMap((item) => isRecord(item) ? [{
    ...item, category: item.category ?? group.title ?? group.name ?? 'General',
  } as TemplateData] : []) : [])
  let inventory = Array.isArray(templateValue(data, 'inventory.inventoryList'))
    ? records('inventory.inventoryList') : records('inventory.inventoryLists')
  if (!inventory.length) inventory = ungroup(records('inventory.inventoryWithCategories'))
  let products = records('product.productList')
  if (!products.length) products = records('product.productLists')
  if (!products.length) products = ungroup(groups)
  if (!products.length) products = inventory.filter((item) => item.type !== 'SERVICIO' && item.tipo !== 'SERVICIO')
  let services = records('service.serviceList')
  if (!services.length) services = records('service.serviceLists')
  if (!services.length) services = ungroup(records('service.serviceWithCategories'))
  if (!services.length) services = inventory.filter((item) => item.type === 'SERVICIO' || item.tipo === 'SERVICIO')
  if (!config.hasInventory || config.inventoryType === 'SERVICES' || config.uniqueItemType === 'SERVICE') products = []
  if (!config.hasInventory || config.inventoryType === 'PRODUCTS' || config.uniqueItemType === 'PRODUCT') services = []
  if (config.uniqueItemType) { products = products.slice(0, 1); services = services.slice(0, 1) }
  if (limits !== undefined) {
    const parsed = parseTemplateInventoryLimits(limits)
    if (parsed.products != null) products = products.slice(0, parsed.products)
    if (parsed.services != null) services = services.slice(0, parsed.services)
  }
  // The canonical inventory list may interleave services/products. Never regroup it by type.
  const remaining = new Set([...products, ...services])
  const byId = new Map([...remaining].flatMap((item) => typeof item.id === 'string' && item.id !== '' ? [[item.id, item] as const] : []))
  const combined = inventory.flatMap((row) => {
    const item = remaining.has(row) ? row : typeof row.id === 'string' ? byId.get(row.id) : undefined
    if (!item || !remaining.has(item)) return []
    remaining.delete(item)
    return [item]
  })
  combined.push(...remaining)
  const categorize = (rows: TemplateData[], previous: TemplateData[]) => [...new Set(rows.map((item) => String(item.category ?? item.categoria ?? 'General')))].map((name) => ({
    ...previous.find((group) => (group.title ?? group.name) === name),
    name, title: name, products: rows.filter((item) => String(item.category ?? item.categoria ?? 'General') === name),
  }))
  const next = { ...data }
  const assign = (path: string, value: TemplateValue) => {
    const [namespace, key] = path.split('.')
    next[namespace] = { ...(isRecord(next[namespace]) ? next[namespace] : {}), [key]: value }
    if (Object.hasOwn(next, path)) next[path] = value
  }
  assign('product.productList', products)
  assign('product.productLists', products)
  assign('product.productWithCategories', categorize(products, groups))
  assign('service.serviceList', services)
  assign('service.serviceLists', services)
  assign('service.serviceWithCategories', categorize(services, records('service.serviceWithCategories')))
  assign('inventory.inventoryLists', combined)
  assign('inventory.inventoryList', combined)
  assign('inventory.inventoryWithCategories', categorize(combined, records('inventory.inventoryWithCategories')))
  if (config.uniqueItemType === 'PRODUCT' && products[0]) next.product = { ...(next.product as TemplateData), ...products[0] }
  if (config.uniqueItemType === 'SERVICE' && services[0]) next.service = { ...(next.service as TemplateData), ...services[0] }
  return next
}

export function validateTemplateConfiguration(input: DesignTemplateInput): void {
  if (!input.name.trim()) throw new Error('Escribe un nombre para la plantilla.')
  if (!input.categoryId) throw new Error('Selecciona una categoría del catálogo.')
  if (!['PHYSICAL', 'DIGITAL', 'BOTH'].includes(input.modality)) throw new Error('Selecciona Física, Digital o Física y digital.')
  if (input.exportConfiguration != null) parseTemplateExportConfiguration(input.exportConfiguration)
  if (input.exportConfiguration?.pagination) validatePaginationLayers(input.document, input.exportConfiguration.pagination)
  if (input.document.inventoryLimits !== undefined) parseTemplateInventoryLimits(input.document.inventoryLimits)
  if (!input.hasInventory) {
    if (input.inventoryType || input.uniqueItemType || input.uniqueProductService) throw new Error('Activa Usa inventario antes de configurar productos o servicios.')
    return
  }
  if (!input.inventoryType || !['PRODUCTS', 'SERVICES', 'BOTH'].includes(input.inventoryType)) throw new Error('Selecciona el tipo de inventario.')
  if (input.uniqueProductService !== Boolean(input.uniqueItemType)) throw new Error('Selecciona Producto único o Servicio único.')
  if (input.uniqueItemType && !['PRODUCT', 'SERVICE'].includes(input.uniqueItemType)) throw new Error('Tipo de elemento único no válido.')
  if ((input.uniqueItemType === 'PRODUCT' && input.inventoryType === 'SERVICES')
    || (input.uniqueItemType === 'SERVICE' && input.inventoryType === 'PRODUCTS')) throw new Error('El elemento único no coincide con el tipo de inventario.')
}

export async function createPublishedTemplatePreview(
  input: DesignTemplateInput,
  upload: (file: File) => Promise<string>,
): Promise<PublishedTemplatePreview> {
  validateTemplateConfiguration(input)
  // Old published snapshots remain readable; new publications need explicit capabilities.
  if (!input.exportConfiguration || !hasExportTargets(parseTemplateExportConfiguration(input.exportConfiguration))) {
    throw new Error('Configura al menos una salida de exportación antes de publicar.')
  }
  const uploads = new Map<string, string>()
  const materialize = async (value: TemplateValue): Promise<TemplateValue> => {
    if (typeof value === 'string' && value.startsWith('data:image/')) {
      const cached = uploads.get(value)
      if (cached) return cached
      const response = await fetch(value)
      const blob = await response.blob()
      const url = await upload(new File([blob], 'preview-image', { type: blob.type }))
      uploads.set(value, url)
      return url
    }
    // Sequential traversal limits peak memory while promoting local images.
    if (Array.isArray(value)) {
      const result: TemplateValue[] = []
      for (const child of value) result.push(await materialize(child))
      return result
    }
    if (value !== null && typeof value === 'object') {
      const result: TemplateData = {}
      for (const [key, child] of Object.entries(value)) result[key] = await materialize(child)
      return result
    }
    return value
  }
  const source = parseTemplateDocument(input.document)
  const sampleData = await materialize(configureTemplateInventory(parseTemplateData(input.sampleData), input)) as TemplateData
  const document = await materialize(source as unknown as TemplateData) as unknown as TemplateDocument
  const renderData = configureTemplateInventory(sampleData, input, document.inventoryLimits)
  const layers = expandTemplateLayers(document.layers, renderData, { preserveLogoBindings: false, availableWidth: document.width })
  // Strip authoring aliases from expanded instances: source tags must not
  // cause a future consumer to repeat the already materialized rows again.
  const clean = (entries: typeof layers): typeof layers => entries.map((entry) => {
    const { sourceId: _sourceId, source: _source, itemTemplate: _template, ...layer } = entry
    return { ...layer, ...(entry.children ? { children: clean(entry.children) } : {}) }
  })
  return {
    version: 1,
    templateDocument: document,
    document: { ...document, background: resolveTemplateString(document.background, sampleData), layers: clean(layers) },
    sampleData,
    configuration: {
      name: input.name, description: input.description, categoryId: input.categoryId,
      modality: input.modality, hasInventory: input.hasInventory, inventoryType: input.inventoryType,
      uniqueProductService: input.uniqueProductService, uniqueItemType: input.uniqueItemType,
      exportConfiguration: parseTemplateExportConfiguration(input.exportConfiguration),
    },
  }
}
