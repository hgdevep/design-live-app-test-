export type OrderLine = {
  id: string
  itemId: string
  name: string
  type: 'PRODUCT' | 'SERVICE'
  quantity: number
  unitPrice: number
  currency: string
  subtotal: number
  order: number
}

export type Order = {
  id: string
  number: number
  businessId: string
  designId: string
  customerName: string
  customerIdentification: string
  status: 'NEW' | 'CANCELLED' | 'COMPLETED'
  createdAt: string
  totals: Record<string, number>
  lines: OrderLine[]
}

export type OrderReceipt = { id: string; number: number }
export type CustomerOrderSummary = {
  id: string
  number: number
  customerName: string
  customerIdentification: string
  createdAt: string
  status: 'NEW' | 'CANCELLED' | 'COMPLETED'
  lines: { name: string; quantity: number }[]
  totals: Record<string, number>
}
export type CustomerLookup = { exists: boolean; name: string | null }
export type RequestOrderInput = {
  publicCode: string
  identification: string
  customerName?: string
  requestId: string
  items: { itemId: string; quantity: number }[]
}
