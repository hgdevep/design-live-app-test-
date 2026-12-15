import type { Item } from '../data/entities/Item.ts'
import type { Order } from '../data/entities/Order.ts'

export const ORDER_REFRESH_INTERVAL_MS = 60000
export const CUSTOMER_NAME_ERROR = 'Ingresa tu nombre y apellido (3 a 160 caracteres, solo letras).'

export function mergeOrderPages(pages: Order[][]): Order[] {
  const orders = new Map<string, Order>()
  for (const page of pages) for (const order of page) orders.set(order.id, order)
  return [...orders.values()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id.localeCompare(a.id))
}

export function isValidCustomerName(value: string): boolean {
  const name = value.trim()
  const parts = name.split(/\s+/u)
  return name.length >= 3 && name.length <= 160 && parts.length >= 2
    && parts.every((part) => /^\p{L}[\p{L}\p{M}]*(?:['’-]\p{L}[\p{L}\p{M}]*)*$/u.test(part))
}

export function normalizeCustomerIdentification(value: string): string {
  return value.trim().replace(/[.\s-]/g, '')
}

export function validateCustomerIdentification(value: string): string {
  const normalized = normalizeCustomerIdentification(value)
  if (!/^\d{5,12}$/.test(normalized)) throw new Error('Ingresa una cédula válida de 5 a 12 dígitos.')
  return normalized
}

export function calculateOrderTotals(items: Pick<Item, 'id' | 'price' | 'currency'>[], quantities: Record<string, number>): Record<string, number> {
  const cents: Record<string, number> = {}
  for (const item of items) {
    const quantity = quantities[item.id] ?? 0
    if (item.price === null || !Number.isFinite(item.price) || item.price <= 0
      || !Number.isInteger(quantity) || quantity <= 0 || quantity > 999) continue
    cents[item.currency] = (cents[item.currency] ?? 0) + Math.round(item.price * 100) * quantity
  }
  return Object.fromEntries(Object.entries(cents).map(([currency, amount]) => [currency, amount / 100]))
}

export function formatOrderAmount(amount: number, currency: string): string {
  try { return new Intl.NumberFormat('es-VE', { style: 'currency', currency }).format(amount) }
  catch { return `${amount.toFixed(2)} ${currency}` }
}

export function formatOrderNumber(number: number): string {
  return `#${String(number).padStart(3, '0')}`
}
