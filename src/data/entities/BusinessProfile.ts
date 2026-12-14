import type { BusinessMode } from '@/data/enums/BusinessMode'
import type { BusinessFont, BusinessTypography } from '@/data/entities/BusinessFont'

export type BusinessDay = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface BusinessSchedule {
  dayOfWeek: BusinessDay
  open: boolean
  openTime: string
  closeTime: string
}

export interface BusinessVisualIdentity {
  colors: BusinessColor[]
  logoUrl: string | null
  typography: BusinessTypography
}

export interface BusinessColor {
  id: string
  value: string
  isPrimary: boolean
  order: number
}

export interface BusinessVisualResource {
  id: string
  type: 'LOGO' | 'FOTOGRAFIA'
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | 'DELETED'
  name: string | null
  url: string
  resourceLocation: string | null
  isPrimary: boolean
  order: number
}

export interface BusinessProfile {
  id: string
  slug: string
  name: string
  activity: string
  slogan: string
  description: string
  businessMode: BusinessMode
  whatsapp: string
  instagram: string
  facebook: string
  tiktok: string
  phone: string
  email: string
  website: string
  address: string
  schedules: BusinessSchedule[]
  visualIdentity: BusinessVisualIdentity
  resources: BusinessVisualResource[]
  availableFonts: BusinessFont[]
  registeredAt: string
}

export type BusinessProfileDraft = Omit<BusinessProfile, 'id' | 'slug' | 'registeredAt' | 'resources' | 'availableFonts' | 'visualIdentity'> & {
  visualIdentity: Omit<BusinessVisualIdentity, 'logoUrl'> & {
    logoUrl: string | null
    logoFiles: File[]
    logoResources: BusinessVisualResource[]
  }
}
