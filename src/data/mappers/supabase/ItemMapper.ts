import type { Item } from '@/data/entities/Item'
import type { ItemCharacteristic, ItemImage } from '@/data/entities/Item'
import type { ItemType, RecordStatus } from '@/data/entities/Category'

export type ItemSupabaseRow = {
  id: string
  negocioId: string
  categoriaId: string
  tipo: ItemType
  nombre: string
  precio: number | null
  moneda: string
  estado: RecordStatus
  fechaCreacion: string
  fechaEliminacion: string | null
}

export type CategorySupabaseRow = {
  id: string
  negocioId: string | null
  tipo: ItemType
  nombre: string
  estado: RecordStatus
  fechaCreacion: string
  fechaEliminacion: string | null
}

export type CharacteristicSupabaseRow = {
  id: string
  productoServicioId: string
  texto: string
  orden: number
  estado: RecordStatus
  fechaCreacion: string
  fechaEliminacion: string | null
}

export type ImageSupabaseRow = {
  id: string
  productoServicioId: string
  url: string
  orden: number
  esPrincipal: boolean
  estado: RecordStatus
  fechaCreacion: string
  fechaEliminacion: string | null
}

export class ItemMapper {
  static toEntity(row: ItemSupabaseRow, category: CategorySupabaseRow | null, characteristics: CharacteristicSupabaseRow[] = [], images: ImageSupabaseRow[] = []): Item {
    return {
      id: row.id,
      negocioId: row.negocioId,
      categoriaId: row.categoriaId,
      tipo: row.tipo,
      categoria: category?.nombre ?? '',
      name: row.nombre,
      price: row.precio,
      currency: row.moneda,
      status: row.estado,
      createdAt: row.fechaCreacion,
      deletedAt: row.fechaEliminacion,
      characteristics: characteristics.map(ItemMapper.toCharacteristic),
      images: images.map(ItemMapper.toImage),
    }
  }

  static toCharacteristic(row: CharacteristicSupabaseRow): ItemCharacteristic {
    return {
      id: row.id,
      productoServicioId: row.productoServicioId,
      text: row.texto,
      order: row.orden,
      status: row.estado,
      createdAt: row.fechaCreacion,
      deletedAt: row.fechaEliminacion,
    }
  }

  static toImage(row: ImageSupabaseRow): ItemImage {
    return {
      id: row.id,
      productoServicioId: row.productoServicioId,
      url: row.url,
      order: row.orden,
      isPrimary: row.esPrincipal,
      status: row.estado,
      createdAt: row.fechaCreacion,
      deletedAt: row.fechaEliminacion,
    }
  }
}
