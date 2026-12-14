import type { ExportSize, ExportSizeOptions, TemplateExportConfiguration } from '../data/entities/TemplateExportConfiguration.ts'

export const PAPER_SIZES: ExportSize[] = [
  { id: 'A4', name: 'A4', width: 210, height: 297 },
  { id: 'A5', name: 'A5', width: 148, height: 210 },
  { id: 'A3', name: 'A3', width: 297, height: 420 },
  { id: 'LETTER', name: 'Carta', width: 215.9, height: 279.4 },
  { id: 'TABLOID', name: 'Tabloide', width: 279.4, height: 431.8 },
]

export function createTemplateExportConfiguration(): TemplateExportConfiguration {
  return { version: 1, print: null, image: null, social: { story: false, post: false } }
}

export function createPrintConfiguration(): NonNullable<TemplateExportConfiguration['print']> {
  return {
    layouts: ['SINGLE_PAGE'],
    sizes: { presets: [structuredClone(PAPER_SIZES[0])], allowCustom: false, min: 10, max: 1500 },
    orientations: ['ORIGINAL'], shapes: ['RECTANGLE'], cropMarks: 'OFF',
    bleedMm: 0, safeZoneMm: 3, rasterDpi: 300,
    sheet: { sizes: [structuredClone(PAPER_SIZES[0])], marginMm: 5, gapMm: 3 },
  }
}

export function createImageConfiguration(): NonNullable<TemplateExportConfiguration['image']> {
  return {
    formats: ['PNG', 'JPG', 'WEBP'],
    sizes: { presets: [{ id: 'IMAGE_1080', name: 'Cuadrada', width: 1080, height: 1080 }], allowCustom: false, min: 16, max: 8192 },
  }
}

export function createTableTentConfiguration(): NonNullable<NonNullable<TemplateExportConfiguration['print']>['tableTent']> {
  return {
    base: { value: 65, min: 20, max: 150, allowCustom: true },
    glueTab: { value: 15, min: 10, max: 30, allowCustom: false },
    foldMarks: 'REQUIRED',
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Exportación: ${message}`)
}
function numeric(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}
function choices(value: unknown, allowed: readonly string[]) {
  return Array.isArray(value) && value.length > 0 && value.length <= allowed.length
    && new Set(value).size === value.length && value.every((item) => typeof item === 'string' && allowed.includes(item))
}
function sizes(value: unknown, min: number, max: number, integer: boolean, allowEmpty = false): asserts value is ExportSize[] {
  requireValue(Array.isArray(value) && value.length >= (allowEmpty ? 0 : 1) && value.length <= 30, 'define entre 1 y 30 tamaños (o activa medidas personalizadas).')
  const ids = new Set<string>()
  for (const size of value) {
    requireValue(record(size), 'tamaño inválido.')
    requireValue(typeof size.id === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(size.id) && size.id !== 'CUSTOM' && !ids.has(size.id), 'los tamaños necesitan identificadores únicos.')
    ids.add(size.id)
    requireValue(typeof size.name === 'string' && size.name.trim().length > 0 && size.name.length <= 80, 'escribe un nombre para cada tamaño.')
    requireValue(numeric(size.width, min, max) && numeric(size.height, min, max), `las medidas deben estar entre ${min} y ${max}.`)
    requireValue(!integer || (Number.isInteger(size.width) && Number.isInteger(size.height)), 'las dimensiones en píxeles deben ser enteras.')
  }
}
function sizeOptions(value: unknown, min: number, max: number, integer = false): asserts value is ExportSizeOptions {
  requireValue(record(value) && typeof value.allowCustom === 'boolean', 'opciones de tamaño inválidas.')
  requireValue(numeric(value.min, min, max) && numeric(value.max, min, max) && value.max >= value.min, 'límites de tamaño inválidos.')
  requireValue(!integer || (Number.isInteger(value.min) && Number.isInteger(value.max)), 'los límites en píxeles deben ser enteros.')
  sizes(value.presets, value.min, value.max, integer, value.allowCustom)
}

/** Validate untrusted imports/provider JSON. Return a detached, typed copy. */
export function parseTemplateExportConfiguration(value: unknown): TemplateExportConfiguration {
  requireValue(record(value) && value.version === 1, 'versión de configuración no compatible.')
  requireValue(value.print === null || record(value.print), 'configuración imprimible inválida.')
  requireValue(value.image === null || record(value.image), 'configuración de imagen inválida.')
  requireValue(record(value.social) && typeof value.social.story === 'boolean' && typeof value.social.post === 'boolean', 'selecciona historia y/o publicación.')
  if (value.print) {
    const print = value.print
    requireValue(choices(print.layouts, ['SINGLE_PAGE', 'REPEATED_GRID', 'PAGINATED', 'TABLE_TENT']), 'selecciona una composición de impresión.')
    sizeOptions(print.sizes, 1, 2000)
    requireValue(choices(print.orientations, ['ORIGINAL', 'PORTRAIT', 'LANDSCAPE']), 'selecciona al menos una orientación.')
    requireValue(choices(print.shapes, ['RECTANGLE', 'SQUARE', 'CIRCLE', 'ROUNDED']), 'selecciona al menos una forma.')
    requireValue(!(print.layouts as string[]).includes('PAGINATED') || (print.shapes as string[]).includes('RECTANGLE'), 'el documento paginado requiere forma rectangular.')
    if ((print.layouts as string[]).includes('TABLE_TENT')) {
      requireValue(record(print.tableTent) && (print.shapes as string[]).includes('RECTANGLE')
        && (print.orientations as string[]).includes('ORIGINAL'), 'el hablador requiere configuración triangular, forma rectangular y orientación original.')
    }
    if (print.tableTent !== undefined) {
      const tent = print.tableTent
      requireValue(record(tent) && (print.shapes as string[]).includes('RECTANGLE')
        && (print.orientations as string[]).includes('ORIGINAL'), 'el hablador requiere forma rectangular y orientación original.')
      for (const key of ['base', 'glueTab']) {
        const field = tent[key]
        requireValue(record(field) && numeric(field.min, 1, 500) && numeric(field.max, field.min, 500)
          && numeric(field.value, field.min, field.max) && typeof field.allowCustom === 'boolean', 'límites de base/pestaña inválidos.')
      }
      requireValue(['OFF', 'OPTIONAL', 'REQUIRED'].includes(String(tent.foldMarks)), 'marcas de hendido inválidas.')
    }
    requireValue(['OFF', 'OPTIONAL', 'REQUIRED'].includes(String(print.cropMarks)), 'política de marcas de corte inválida.')
    requireValue(numeric(print.bleedMm, 0, 20) && numeric(print.safeZoneMm, 0, 50), 'sangrado o zona segura fuera de rango.')
    requireValue(numeric(print.rasterDpi, 72, 1200) && Number.isInteger(print.rasterDpi), 'resolución entre 72 y 1200 ppp.')
    requireValue(record(print.sheet), 'configura la hoja para repetición.')
    sizes(print.sheet.sizes, 10, 2000, false)
    requireValue(numeric(print.sheet.marginMm, 0, 100) && numeric(print.sheet.gapMm, 0, 100), 'margen o separación de hoja fuera de rango.')
    requireValue(print.sizes.presets.every((size) => Number(print.safeZoneMm) < Math.min(size.width, size.height) / 2), 'la zona segura ocupa toda la pieza.')
    if (!(print.shapes as string[]).some((shape) => shape === 'RECTANGLE' || shape === 'ROUNDED')) {
      requireValue(print.sizes.presets.every((size) => size.width === size.height), 'formas circulares/cuadradas requieren ancho y alto iguales.')
    }
  }
  if (value.image) {
    requireValue(choices(value.image.formats, ['PNG', 'JPG', 'WEBP']), 'selecciona al menos un tipo de imagen.')
    sizeOptions(value.image.sizes, 1, 8192, true)
  }
  if (value.pagination !== undefined) {
    const p = value.pagination
    requireValue(record(p), 'configuración paginada inválida.')
    const id = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 160
    requireValue(id(p.contentLayerId), 'selecciona la lista de contenido paginado.')
    for (const key of ['headerLayerIds', 'footerLayerIds']) {
      const ids = p[key]
      requireValue(Array.isArray(ids) && ids.length <= 100 && ids.every(id) && new Set(ids).size === ids.length, 'capas repetidas inválidas.')
    }
    const assigned = [p.contentLayerId, ...(p.headerLayerIds as string[]), ...(p.footerLayerIds as string[])]
    requireValue(new Set(assigned).size === assigned.length, 'una capa no puede ser contenido, encabezado y pie a la vez.')
    requireValue(['repeatHeader', 'repeatFooter', 'image', 'social'].every((key) => typeof p[key] === 'boolean'), 'opciones paginadas inválidas.')
    requireValue(p.headerInset === undefined || typeof p.headerInset === 'boolean', 'margen del encabezado inválido.')
    requireValue(numeric(p.marginMm, 0, 100) && numeric(p.marginPx, 0, 1000), 'márgenes paginados fuera de rango.')
  }
  requireValue(!value.print || !(value.print.layouts as string[]).includes('PAGINATED') || value.pagination, 'define el contenido del documento paginado.')
  return structuredClone(value) as unknown as TemplateExportConfiguration
}

export function hasExportTargets(configuration: TemplateExportConfiguration): boolean {
  return Boolean(configuration.print || configuration.image || configuration.social.story || configuration.social.post)
}
