import { HttpClient } from '../../http/HttpClient.ts'
import { ExchangeRateMapper } from '../../mappers/api/ExchangeRateMapper.ts'
import type { ExchangeRateSource } from '../ExchangeRateRepository.ts'
import { ApiRoute } from '../../routes/ApiRoute.ts'

export class ApiExchangeRateRepository implements ExchangeRateSource {
  constructor(private readonly http = new HttpClient('https://ve.dolarapi.com')) {}

  async getLatest() {
    return ExchangeRateMapper.toEntity(await this.http.get<unknown>(ApiRoute.OfficialExchangeRate, AbortSignal.timeout(10000)))
  }
}
