import type { DesignModality, DesignStatus } from './Design.ts'

export interface DesignQrTarget {
  id: string
  name: string
  publicCode: string
  modality: DesignModality
  status: DesignStatus
}

export interface DesignQrCode {
  id?: string
  code?: string
  redirectUrl?: string
  status?: 'ACTIVE' | 'DELETED'
  targetId: string | null
  lockedByKit: boolean
  kitId: string | null
  target: DesignQrTarget | null
}
