import type { ExchangeRate } from '../../entities/ExchangeRate.ts'

export class ExchangeRateMapper {
  static toEntity(value: unknown): ExchangeRate {
    if (!value || typeof value !== 'object' || !('moneda' in value) || value.moneda !== 'USD'
      || !('fuente' in value) || value.fuente !== 'oficial' || !('promedio' in value)
      || typeof value.promedio !== 'number' || !Number.isFinite(value.promedio) || value.promedio <= 0) {
      throw new Error('La tasa de cambio recibida no es válida.')
    }
    // Slice decimal digits rather than round (939.5581 -> 939.55).
    const [whole, fraction = ''] = value.promedio.toString().split('.')
    const amount = /e/i.test(value.promedio.toString())
      ? Math.trunc(value.promedio * 100) / 100
      : Number(`${whole}.${fraction.slice(0, 2) || '0'}`)
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('La tasa de cambio recibida no es válida.')
    return { currency: 'usd', amount }
  }
}
