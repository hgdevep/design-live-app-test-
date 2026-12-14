import type { ExchangeRate } from '../../entities/ExchangeRate.ts'
import type { ExchangeRateSource } from '../ExchangeRateRepository.ts'

/** Temporary local-development rate; never requests the external API. */
export class DevelopmentExchangeRateRepository implements ExchangeRateSource {
  getLatest(): Promise<ExchangeRate> {
    return Promise.resolve({ currency: 'usd', amount: 939.55 })
  }
}
