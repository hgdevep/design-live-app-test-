import type { ItemType, RecordStatus } from '@/data/entities/Category'

export interface ItemCharacteristic {
  id: string
  productoServicioId: string
  text: string
  order: number
  status: RecordStatus
  createdAt: string
  deletedAt: string | null
}

export interface ItemImage {
  id: string
  productoServicioId: string
  url: string
  order: number
  isPrimary: boolean
  status: RecordStatus
  createdAt: string
  deletedAt: string | null
}

export interface Item {
  id: string
  negocioId: string
  categoriaId: string
  tipo: ItemType
  categoria: string
  name: string
  price: number | null
  currency: string
  status: RecordStatus
  createdAt: string
  deletedAt: string | null
  characteristics: ItemCharacteristic[]
  images: ItemImage[]
}
