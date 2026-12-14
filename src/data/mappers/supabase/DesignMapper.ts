import type { Design, DesignDocumentMiniatures, DesignStats } from '@/data/entities/Design'
import type { TemplateDocument } from '@/data/entities/DesignTemplate'
import { parseTemplateExportConfiguration } from '@/helpers/templateExportConfiguration'
import { DesignQrMapper, type DesignQrRow } from './DesignQrMapper'

export type DesignCategorySupabaseRow = {
  id: string
  codigoPublico: string
  slug: string
  nombre: string
}

export type DesignStatsSupabaseRow = {
  visualizacionesTotal: number
  visualizacionesApp?: number
  visualizacionesQR?: number
  visualizacionesDirectas?: number
  visitantesUnicos: number
  clicsTotal: number
  compartidosTotal: number
  descargasTotal: number
  ultimaVisualizacion: string | null
}

export type DesignInventorySupabaseRow = {
  productoServicioId: string
  orden: number
  estado: 'ACTIVE' | 'DELETED'
}

export type DesignSupabaseRow = {
  id: string
  codigoPublico: string
  tieneInventario: boolean
  unicoProductoServicio: boolean
  tipoInventario: Design['inventoryType']
  tipoElementoUnico: Design['uniqueItemType']
  negocioId: string
  negocio?: { slug: string } | { slug: string }[] | null
  categoriaId: string
  nombre: string
  descripcion: string | null
  modalidad: Design['modality']
  estado: Design['status']
  disenoPlantillaId: string | null
  documento: Design['document']
  documentoVistaPrevia: Design['previewDocument']
  mostrarMetodosPagos: boolean | null
  solicitarPedidos?: boolean
  miniaturaUrl: string | null
  documentoMiniaturas: DesignDocumentMiniatures | null
  fechaPublicacion: string | null
  fechaCreacion: string
  fechaActualizacion: string
  categoria: DesignCategorySupabaseRow | DesignCategorySupabaseRow[] | null
  estadisticas: DesignStatsSupabaseRow | DesignStatsSupabaseRow[] | null
  inventario?: DesignInventorySupabaseRow[] | null
  qr?: DesignQrRow | DesignQrRow[] | null
  plantilla?: { documentoVistaPrevia: { configuration?: { exportConfiguration?: unknown } } | null } | { documentoVistaPrevia: { configuration?: { exportConfiguration?: unknown } } | null }[] | null
}

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

function miniatures(value: DesignDocumentMiniatures | null): DesignDocumentMiniatures {
  if (!value || typeof value !== 'object') return {}
  const result: DesignDocumentMiniatures = {}
  for (const key of ['nineTen', 'square', 'small', 'story'] as const) {
    const document = value[key]
    if (document && typeof document === 'object' && document.version === 1 && Array.isArray(document.layers)) {
      result[key] = document as TemplateDocument
    }
  }
  return result
}

export class DesignMapper {
  static toEntity(row: DesignSupabaseRow): Design {
    const category = one(row.categoria)
    const stats = one(row.estadisticas)
    const template = one(row.plantilla ?? null)
    let publishedTemplateExportConfiguration = null
    try {
      const candidate = template?.documentoVistaPrevia?.configuration?.exportConfiguration
      publishedTemplateExportConfiguration = candidate ? parseTemplateExportConfiguration(candidate) : null
    } catch {
      publishedTemplateExportConfiguration = null
    }
    const mappedStats: DesignStats | null = stats
      ? {
          totalViews: stats.visualizacionesTotal,
          appViews: Number(stats.visualizacionesApp ?? 0),
          qrViews: Number(stats.visualizacionesQR ?? 0),
          directViews: Number(stats.visualizacionesDirectas ?? 0),
          uniqueVisitors: stats.visitantesUnicos,
          totalClicks: stats.clicsTotal,
          totalShares: stats.compartidosTotal,
          totalDownloads: stats.descargasTotal,
          lastViewedAt: stats.ultimaVisualizacion,
        }
      : null

    return {
      id: row.id,
      publicCode: row.codigoPublico,
      hasInventory: row.tieneInventario,
      uniqueProductService: row.unicoProductoServicio,
      inventoryType: row.tieneInventario ? row.tipoInventario ?? 'BOTH' : null,
      uniqueItemType: row.unicoProductoServicio ? row.tipoElementoUnico ?? 'PRODUCT' : null,
      inventoryProductIds: (row.inventario ?? []).filter((item) => item.estado === 'ACTIVE').sort((left, right) => left.orden - right.orden).map((item) => item.productoServicioId),
      businessId: row.negocioId,
      businessSlug: one(row.negocio ?? null)?.slug,
      categoryId: row.categoriaId,
      categoryName: category?.nombre ?? 'Sin categoría',
      categorySlug: category?.slug ?? '',
      name: row.nombre,
      description: row.descripcion ?? '',
      modality: row.modalidad,
      status: row.estado,
      templateId: row.disenoPlantillaId,
      qrCode: one(row.qr ?? null) ? DesignQrMapper.toEntity(one(row.qr ?? null)!) : null,
      publishedTemplateExportConfiguration,
      document: row.documento,
      previewDocument: row.documentoVistaPrevia,
      showPaymentMethods: row.mostrarMetodosPagos,
      allowOrderRequests: row.solicitarPedidos === true,
      thumbnailUrl: row.miniaturaUrl,
      documentMiniatures: miniatures(row.documentoMiniaturas),
      publishedAt: row.fechaPublicacion,
      createdAt: row.fechaCreacion,
      updatedAt: row.fechaActualizacion,
      stats: mappedStats,
    }
  }
}
