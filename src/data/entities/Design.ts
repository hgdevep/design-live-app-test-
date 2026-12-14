import type { PublishedTemplatePreview, TemplateDocument } from './DesignTemplate.ts'
import type { TemplateExportConfiguration } from './TemplateExportConfiguration.ts'
import type { BusinessFont } from './BusinessFont.ts'
import type { DesignQrCode } from './DesignQrCode.ts'

export type DesignModality = 'PHYSICAL' | 'DIGITAL' | 'BOTH'
export type DesignInventoryType = 'PRODUCTS' | 'SERVICES' | 'BOTH'
export type DesignUniqueItemType = 'PRODUCT' | 'SERVICE'
export type DesignStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | 'DELETED'
export type DesignDocumentMiniatures = {
  nineTen?: TemplateDocument
  square?: TemplateDocument
  small?: TemplateDocument
  story?: TemplateDocument
}

export interface DesignStats {
  totalViews: number
  appViews: number
  qrViews: number
  directViews: number
  uniqueVisitors: number
  totalClicks: number
  totalShares: number
  totalDownloads: number
  lastViewedAt: string | null
}

export interface Design {
  id: string
  publicCode: string
  hasInventory: boolean
  uniqueProductService: boolean
  inventoryType: DesignInventoryType | null
  uniqueItemType: DesignUniqueItemType | null
  inventoryProductIds: string[]
  businessId: string
  businessSlug?: string
  categoryId: string
  categoryName: string
  categorySlug: string
  name: string
  description: string
  modality: DesignModality
  status: DesignStatus
  templateId: string | null
  qrCode?: DesignQrCode | null
  publishedTemplateExportConfiguration?: TemplateExportConfiguration | null
  document: TemplateDocument | null
  /** Resolved catalog metadata for per-design font choices; never persisted here. */
  fonts?: BusinessFont[]
  previewDocument: PublishedTemplatePreview | null
  showPaymentMethods: boolean | null
  allowOrderRequests?: boolean
  thumbnailUrl: string | null
  documentMiniatures: DesignDocumentMiniatures
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  stats: DesignStats | null
}
