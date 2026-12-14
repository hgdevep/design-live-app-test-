import type { DesignModality, DesignStatus } from './Design.ts'

export interface DesignQrTarget {
  id: string
  name: string
  publicCode: string
  modality: DesignModality
  status: DesignStatus
}

export interface DesignQrCode {
  targetId: string
  lockedByKit: boolean
  kitId: string | null
  target: DesignQrTarget | null
}
