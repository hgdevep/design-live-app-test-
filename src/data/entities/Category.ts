export type ItemType = 'PRODUCT' | 'SERVICE'
export type RecordStatus = 'ACTIVE' | 'DELETED'

export interface Category {
  id: string
  negocioId: string | null
  tipo: ItemType
  name: string
  status: RecordStatus
  createdAt: string
  deletedAt: string | null
}
