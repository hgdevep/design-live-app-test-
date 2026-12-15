import type { DesignModality, DesignInventoryType, DesignUniqueItemType } from './Design.ts'
import type { TemplateExportConfiguration } from './TemplateExportConfiguration.ts'

export type TemplateValue = string | number | boolean | null | TemplateValue[] | { [key: string]: TemplateValue }
export type TemplateData = { [key: string]: TemplateValue }
export type TemplateLayerType = 'text' | 'rect' | 'circle' | 'image' | 'qrCode' | 'repeat' | 'list' | 'group' | 'polygon' | 'line'

/** Portable, declarative document. Never store Konva's serialized scene graph. */
export interface TemplateLayer {
  [key: string]: unknown
  id: string
  type: TemplateLayerType
  name?: string
  x: number
  y: number
  width?: number | 'auto'
  height?: number | 'auto'
  radius?: number
  text?: string
  /** Omit an empty resolved text layer from flow, but keep it in authoring mode. */
  hideIfEmpty?: boolean
  src?: string
  /** Optional solid backing for QR only. Empty/omitted means transparent, with no margin. */
  qrBackgroundColor?: string
  /** Solid color applied to the image alpha, including SVG artwork. */
  tint?: string
  fill?: string
  stroke?: string
  strokeWidth?: number
  cornerRadius?: number
  rotation?: number
  scaleX?: number
  scaleY?: number
  /** User translation after automatic layout; never baked into reusable geometry. */
  positionOffsetX?: number
  positionOffsetY?: number
  opacity?: number
  visible?: boolean
  locked?: boolean
  fontSize?: number
  fontFamily?: string
  fontStyle?: string
  fontRole?: 'title' | 'subtitle' | 'body' | 'custom'
  align?: string
  lineHeight?: number
  letterSpacing?: number
  fit?: 'contain' | 'cover' | 'stretch'
  hasShadow?: boolean
  source?: string
  columns?: number
  gap?: number
  rowHeight?: number
  limit?: number | null
  children?: TemplateLayer[]
  layers?: TemplateLayer[]
  itemTemplate?: TemplateLayer | { width?: number | 'auto'; height?: number | 'auto'; layout?: string; direction?: string; gap?: number; layers: TemplateLayer[] }
  itemTemplateGap?: number
  points?: number[][] | number[]
  clipPath?: { type?: string; cx?: number; cy?: number; rx?: number; ry?: number; [key: string]: TemplateValue | undefined }
  objectFit?: 'contain' | 'cover' | 'fill' | 'stretch'
  direction?: 'vertical' | 'horizontal'
  overflow?: 'paginate' | 'clip' | 'visible'
  layout?: 'flow' | 'absolute'
  fitText?: boolean
  contentPaddingX?: number
  contentPaddingY?: number
  textTransform?: 'uppercase' | 'lowercase' | 'capitalize'
  whiteSpace?: 'normal' | 'pre-wrap'
  productSlot?: number
}

export type TemplateImageOverride = { url?: string; scale?: number; tint?: string }
export type TemplateTextRole = 'title' | 'subtitle' | 'body'
export type TemplateTextWeight = 400 | 500 | 700

export interface TemplateBrandOverrides {
  backgroundColor?: string
  colors?: string[]
  logoUrl?: string | null
  logoScale?: number
  typography?: Partial<Record<'title' | 'subtitle' | 'body', string | null>>
  textScales?: Partial<Record<'title' | 'subtitle' | 'body', number>>
  textWeights?: Partial<Record<TemplateTextRole, TemplateTextWeight>>
  textVariants?: Partial<Record<TemplateTextRole, string>>
  textLineHeights?: Partial<Record<TemplateTextRole, number>>
  textColors?: Partial<Record<'title' | 'subtitle' | 'body' | 'price', string>>
  /** Per-design content keyed by the complete text.* binding; empty strings are intentional. */
  textValues?: Record<string, string>
  imageOverrides?: Record<string, TemplateImageOverride>
}

/** Omitted/null means no business limit; source data is never truncated in storage. */
export interface TemplateInventoryLimits {
  products?: number | null
  services?: number | null
}

export interface TemplateDocument {
  version: 1
  width: number
  height: number
  background: string
  layers: TemplateLayer[]
  inventoryLimits?: TemplateInventoryLimits
  brandOverrides?: TemplateBrandOverrides
  /** Artwork and public order amounts show the USD/Bs. reference unless disabled. */
  showExchangeRate?: boolean
}

export interface TemplateCategory {
  id: string
  name: string
  slug: string
}

export interface DesignTemplateInput {
  name: string
  description: string
  categoryId: string
  hasInventory: boolean
  uniqueProductService: boolean
  modality: DesignModality
  inventoryType: DesignInventoryType | null
  uniqueItemType: DesignUniqueItemType | null
  document: TemplateDocument
  sampleData: TemplateData
  exportConfiguration: TemplateExportConfiguration | null
}

export interface TemplateInventoryItem {
  id?: string
  designCategoryId: string
  type: 'PRODUCTO' | 'SERVICIO'
  category: string
  name: string
  price: number | null
  currency: string
  characteristics: string[]
  images: string[]
  order: number
}

export interface DesignTemplate extends DesignTemplateInput {
  id: string
  revision: number
  createdAt: string
  updatedAt: string
  published: boolean
  previewDocument: PublishedTemplatePreview | null
}

/** Frozen public preview. Draft document and local sampleData remain separate. */
export interface PublishedTemplatePreview {
  version: 1
  templateDocument: TemplateDocument
  document: TemplateDocument
  sampleData: TemplateData
  configuration: Pick<DesignTemplateInput, 'name' | 'description' | 'categoryId' | 'modality' | 'hasInventory' | 'inventoryType' | 'uniqueProductService' | 'uniqueItemType'> & {
    exportConfiguration?: TemplateExportConfiguration | null
  }
}
