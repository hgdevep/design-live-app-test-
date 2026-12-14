import type { CustomerLookup, CustomerOrderSummary, Order, OrderReceipt, RequestOrderInput } from '@/data/entities/Order'

export type OrderSupabaseRow = {
  id: string
  numero: number
  negocioId: string
  disenoId: string
  clienteNombre: string
  clienteCedula: string
  estado: Order['status']
  fechaRegistro: string
  totales: Record<string, number | string>
  detalle: {
    id: string; productoServicioId: string; nombre: string; tipo: 'PRODUCT' | 'SERVICE'
    cantidad: number; precioUnitario: number | string; moneda: string; subtotal: number | string; orden: number
  }[]
}

export type CustomerOrderSupabaseRow = Pick<OrderSupabaseRow, 'id' | 'numero' | 'clienteNombre' | 'clienteCedula' | 'fechaRegistro' | 'estado' | 'totales'> & {
  detalle: { nombre: string; cantidad: number; orden: number }[]
}

export class OrderMapper {
  static toRequestRow(input: RequestOrderInput) {
    return {
      clienteCedula: input.identification, clienteNombre: input.customerName ?? null,
      solicitudId: input.requestId,
      solicitudItems: input.items.map((item) => ({ productoServicioId: item.itemId, cantidad: item.quantity })),
    }
  }

  static toCustomerLookup(row: { nombresApellidos: string } | null): CustomerLookup {
    return { exists: row !== null, name: row?.nombresApellidos ?? null }
  }

  static toCustomerSummary(row: CustomerOrderSupabaseRow): CustomerOrderSummary {
    return {
      id: row.id, number: row.numero, customerName: row.clienteNombre, customerIdentification: row.clienteCedula,
      createdAt: row.fechaRegistro, status: row.estado,
      totals: Object.fromEntries(Object.entries(row.totales).map(([currency, value]) => [currency, Number(value)])),
      lines: [...(row.detalle ?? [])].sort((a, b) => a.orden - b.orden)
        .map((line) => ({ name: line.nombre, quantity: line.cantidad })),
    }
  }

  static toEntity(row: OrderSupabaseRow): Order {
    return {
      id: row.id, number: row.numero, businessId: row.negocioId, designId: row.disenoId,
      customerName: row.clienteNombre, customerIdentification: row.clienteCedula,
      status: row.estado, createdAt: row.fechaRegistro,
      totals: Object.fromEntries(Object.entries(row.totales).map(([currency, value]) => [currency, Number(value)])),
      lines: (row.detalle ?? []).map((line) => ({
        id: line.id, itemId: line.productoServicioId, name: line.nombre, type: line.tipo,
        quantity: line.cantidad, unitPrice: Number(line.precioUnitario), currency: line.moneda,
        subtotal: Number(line.subtotal), order: line.orden,
      })).sort((a, b) => a.order - b.order),
    }
  }

  static toReceipt(row: { id: string; numero: number }): OrderReceipt {
    return { id: row.id, number: row.numero }
  }
}
