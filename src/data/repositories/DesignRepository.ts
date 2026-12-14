import type { Design, DesignDocumentMiniatures } from '@/data/entities/Design'
import type { BusinessFont, BusinessTypography } from '@/data/entities/BusinessFont'
import type { Item } from '@/data/entities/Item'
import type { TemplateExportConfiguration } from '@/data/entities/TemplateExportConfiguration'
import type { PublicDesignEventType, PublicDesignSource } from '@/data/entities/PublicDesignEvent'

export type PublicDesignBranding = {
  fonts: BusinessFont[]
  typography: BusinessTypography
  colors: string[]
  businessName: string
  logoUrl?: string | null
  activity?: string
  slogan?: string
  description?: string
  socialLinks?: { network: 'whatsapp' | 'instagram' | 'facebook' | 'tiktok'; url: string }[]
}

export type DesignInventoryQuery = {
  businessId: string
  designId: string
  itemType: 'PRODUCT' | 'SERVICE' | null
  limit: 1 | null
}

export interface DesignRepository {
  saveDocument(businessId: string, designId: string, document: NonNullable<Design['document']>, documentMiniatures?: DesignDocumentMiniatures): Promise<void>
  getInventory(query: DesignInventoryQuery): Promise<Item[]>
  createFromTemplate(businessId: string, templateId: string, requestId?: string): Promise<Design>
  refreshExportConfiguration(businessId: string, designId: string): Promise<Design>
  getPublishedTemplateExportConfiguration(templateId: string): Promise<TemplateExportConfiguration | null>
  getAll(businessId: string): Promise<Design[]>
  getRecent(businessId: string, limit: number): Promise<Design[]>
  getById(businessId: string, id: string): Promise<Design | null>
  getByPublicCode(code: string): Promise<Design | null>
  getPublicBranding(businessId: string): Promise<PublicDesignBranding>
  recordPublicEvent(code: string, type: PublicDesignEventType, source?: PublicDesignSource, eventId?: string): Promise<void>
  saveInventory(designId: string, businessId: string, items: Item[]): Promise<void>
  savePaymentMethodsVisibility(designId: string, businessId: string, visible: boolean): Promise<void>
  saveOrderRequests(designId: string, businessId: string, enabled: boolean): Promise<void>
  delete(designId: string, businessId: string): Promise<void>
}
