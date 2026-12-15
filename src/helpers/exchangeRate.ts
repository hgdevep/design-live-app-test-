import type { ExchangeRate } from '../data/entities/ExchangeRate.ts'

export function formatBolivarEquivalent(amount: number | null, currency: string, rate: ExchangeRate | null): string | null {
  if (!rate || rate.currency !== 'usd' || !Number.isFinite(rate.amount) || rate.amount <= 0
    || currency.toLowerCase() !== 'usd' || amount === null || !Number.isFinite(amount)) return null
  const converted = amount * rate.amount
  if (!Number.isFinite(converted)) return null
  return `Bs. ${new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(converted)}`
}
