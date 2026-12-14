import type { SupabaseClient } from '@supabase/supabase-js'
import type { DesignInventoryQuery } from '../DesignRepository.ts'
import type { Item } from '../../entities/Item.ts'
import { ItemMapper, type ItemSupabaseRow, type CategorySupabaseRow, type CharacteristicSupabaseRow, type ImageSupabaseRow } from '../../mappers/supabase/ItemMapper.ts'

type InventoryRow = {
  orden: number
  producto: ItemSupabaseRow & {
    categoria: CategorySupabaseRow | null
    caracteristicas: CharacteristicSupabaseRow[]
    imagenes: ImageSupabaseRow[]
  }
}

const inventorySelect = `orden, producto:ProductosServicios!inner(
  *, categoria:CategoriasProductosServicios(*),
  caracteristicas:CaracteristicasProductosServicios(*),
  imagenes:ImagenesProductosServicios(*)
)`
const pageSize = 500

/** Query the enabled relation, not the complete business catalog. Limit at SQL. */
export async function loadDesignInventory(client: Pick<SupabaseClient, 'from'>, input: DesignInventoryQuery): Promise<Item[]> {
  const items: Item[] = []
  for (let offset = 0; ; offset += pageSize) {
    let query = client.from('DisenosInventario').select(inventorySelect)
      .eq('disenoId', input.designId)
      .eq('estado', 'ACTIVE')
      .eq('producto.negocioId', input.businessId)
      .eq('producto.estado', 'ACTIVE')
      .eq('producto.caracteristicas.estado', 'ACTIVE')
      .eq('producto.imagenes.estado', 'ACTIVE')
      .order('orden')
      .order('productoServicioId')
    if (input.itemType) query = query.eq('producto.tipo', input.itemType)
    query = input.limit === 1 ? query.limit(1) : query.range(offset, offset + pageSize - 1)
    const { data, error } = await query
    if (error) throw error
    const rows = (data ?? []) as unknown as InventoryRow[]
    items.push(...rows.map(({ producto }) => ItemMapper.toEntity(
      producto, producto.categoria,
      [...(producto.caracteristicas ?? [])].sort((a, b) => a.orden - b.orden),
      [...(producto.imagenes ?? [])].sort((a, b) => a.orden - b.orden),
    )))
    if (input.limit === 1 || rows.length < pageSize) return items
  }
}
