import type { ExchangeRate } from '../entities/ExchangeRate.ts'

export interface ExchangeRateSource {
  getLatest(): Promise<ExchangeRate>
}

export interface ExchangeRateRepository {
  getCached(): ExchangeRate | null
  getLatest(): Promise<ExchangeRate | null>
}
