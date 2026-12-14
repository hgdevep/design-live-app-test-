export type ExportLayout = 'SINGLE_PAGE' | 'REPEATED_GRID' | 'PAGINATED' | 'TABLE_TENT'
export type ExportOrientation = 'ORIGINAL' | 'PORTRAIT' | 'LANDSCAPE'
export type ExportShape = 'RECTANGLE' | 'SQUARE' | 'CIRCLE' | 'ROUNDED'
export type ImageExportFormat = 'PNG' | 'JPG' | 'WEBP'
export type CropMarksPolicy = 'OFF' | 'OPTIONAL' | 'REQUIRED'

/** Dimensions are mm for print and px for images, never canvas coordinates. */
export interface ExportSize {
  id: string
  name: string
  width: number
  height: number
}

export interface ExportSizeOptions {
  presets: ExportSize[]
  allowCustom: boolean
  min: number
  max: number
}

export interface TemplatePrintConfiguration {
  /** A single editable face composed into a triangular table tent at export. */
  tableTent?: {
    base: { value: number; min: number; max: number; allowCustom: boolean }
    glueTab: { value: number; min: number; max: number; allowCustom: boolean }
    foldMarks: CropMarksPolicy
  }
  layouts: ExportLayout[]
  sizes: ExportSizeOptions
  orientations: ExportOrientation[]
  shapes: ExportShape[]
  cropMarks: CropMarksPolicy
  bleedMm: number
  safeZoneMm: number
  rasterDpi: number
  sheet: {
    sizes: ExportSize[]
    marginMm: number
    gapMm: number
  }
}

/** Capabilities/defaults of a template, not the choices of one export job. */
export interface TemplateExportConfiguration {
  version: 1
  print: TemplatePrintConfiguration | null
  image: { formats: ImageExportFormat[]; sizes: ExportSizeOptions } | null
  social: { story: boolean; post: boolean }
  /** Explicit authoring contract, shared across output formats. Not inferred by category or aspect ratio. */
  pagination?: {
    contentLayerId: string
    headerLayerIds: string[]
    footerLayerIds: string[]
    repeatHeader: boolean
    /** Default: artwork at the page edge. Opt in for a letterhead inside the content margin. */
    headerInset?: boolean
    repeatFooter: boolean
    marginMm: number
    marginPx: number
    image: boolean
    social: boolean
  }
}
