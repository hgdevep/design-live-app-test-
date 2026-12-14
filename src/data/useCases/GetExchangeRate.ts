import type { ExchangeRateRepository } from '../repositories/ExchangeRateRepository.ts'

export class GetExchangeRate {
  constructor(private readonly repository: ExchangeRateRepository) {}

  getCached() { return this.repository.getCached() }
  execute() { return this.repository.getLatest() }
}
