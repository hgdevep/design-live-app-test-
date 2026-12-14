import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/data/config/supabase/SupabaseConfig'
import type { OrderRepository } from '@/data/repositories/OrderRepository'
import type { CustomerLookup, CustomerOrderSummary, RequestOrderInput } from '@/data/entities/Order'
import { OrderMapper, type CustomerOrderSupabaseRow, type OrderSupabaseRow } from '@/data/mappers/supabase/OrderMapper'

const orderSelect = 'id,numero,negocioId,disenoId,clienteNombre,clienteCedula,estado,fechaRegistro,totales,detalle:PedidosDetalle(id,productoServicioId,nombre,tipo,cantidad,precioUnitario,moneda,subtotal,orden)'
const customerOrderSelect = 'id,numero,clienteNombre,clienteCedula,estado,fechaRegistro,totales,detalle:PedidosDetalle(nombre,cantidad,orden)'
const PUBLIC_ORDER_MAX_AGE_MS = 36 * 60 * 60 * 1000
const publicContext = (publicCode: string, identification: string, requestId?: string) =>
  JSON.stringify({ code: publicCode, identification, ...(requestId ? { requestId } : {}) })

export class SupabaseOrderRepository implements OrderRepository {
  constructor(private readonly client: SupabaseClient = supabase) {}

  async customerExists(publicCode: string, identification: string): Promise<boolean> {
    return (await this.lookupCustomer(publicCode, identification)).exists
  }

  async lookupCustomer(publicCode: string, identification: string): Promise<CustomerLookup> {
    const { data, error } = await this.client.from('Clientes').select('nombresApellidos').limit(1).maybeSingle()
      .setHeader('x-order-context', publicContext(publicCode, identification))
    if (error) throw new Error('No se pudo consultar la cédula. Inténtalo de nuevo.', { cause: error })
    return OrderMapper.toCustomerLookup(data as { nombresApellidos: string } | null)
  }

  async request(input: RequestOrderInput) {
    const context = publicContext(input.publicCode, input.identification, input.requestId)
    const { data, error } = await this.client.from('Pedidos').insert(OrderMapper.toRequestRow(input))
      .select('id,numero').maybeSingle()
      .setHeader('x-order-context', context)
    if (error) {
      const messages = [
        'Este diseño no admite pedidos.',
        'Un producto o servicio ya no está disponible. Actualiza el menú.',
        'Ingresa tu nombre y apellido para completar el pedido.',
        'La solicitud ya fue utilizada.',
      ]
      throw new Error(messages.includes(error.message) ? error.message : 'No se pudo guardar el pedido. Inténtalo de nuevo.', { cause: error })
    }
    if (data) return OrderMapper.toReceipt(data as { id: string; numero: number })
    // A BEFORE INSERT trigger skips an already-processed UUID. Read its receipt
    // under the same RLS scope instead of updating or duplicating the order.
    const retry = await this.client.from('Pedidos').select('id,numero').eq('solicitudId', input.requestId).maybeSingle()
      .setHeader('x-order-context', context)
    if (retry.error || !retry.data) throw new Error('No se pudo confirmar el pedido. Inténtalo de nuevo.', { cause: retry.error })
    return OrderMapper.toReceipt(retry.data as { id: string; numero: number })
  }

  async getCustomerOrders(publicCode: string, identification: string): Promise<CustomerOrderSummary[]> {
    const orders: CustomerOrderSummary[] = []
    const pageSize = 100
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await this.client.from('Pedidos').select(customerOrderSelect)
        .gte('fechaRegistro', new Date(Date.now() - PUBLIC_ORDER_MAX_AGE_MS).toISOString())
        .order('fechaRegistro', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize - 1)
        .setHeader('x-order-context', publicContext(publicCode, identification))
      if (error) throw new Error('No se pudieron cargar tus pedidos.', { cause: error })
      const rows = (data ?? []) as CustomerOrderSupabaseRow[]
      orders.push(...rows.map(OrderMapper.toCustomerSummary))
      if (rows.length < pageSize) return orders
    }
  }

  async getPage(businessId: string, page: number, pageSize: number) {
    const { data, error } = await this.client.from('Pedidos').select(orderSelect)
      .eq('negocioId', businessId).order('fechaRegistro', { ascending: false }).order('id', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1)
    if (error) throw new Error('No se pudieron cargar los pedidos.', { cause: error })
    return ((data ?? []) as OrderSupabaseRow[]).map(OrderMapper.toEntity)
  }

  async getById(businessId: string, orderId: string) {
    const { data, error } = await this.client.from('Pedidos').select(orderSelect)
      .eq('negocioId', businessId).eq('id', orderId).maybeSingle()
    if (error) throw new Error('No se pudo cargar el pedido.', { cause: error })
    return data ? OrderMapper.toEntity(data as OrderSupabaseRow) : null
  }
}
