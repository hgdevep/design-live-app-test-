import type { ExchangeRate } from '../../entities/ExchangeRate.ts'
import type { ExchangeRateRepository, ExchangeRateSource } from '../ExchangeRateRepository.ts'

export const EXCHANGE_RATE_KEY = 'design-app:exchange-rate'
export const EXCHANGE_RATE_CACHE_KEY = 'design-app:exchange-rate:cache'
export const DEVELOPMENT_EXCHANGE_RATE_KEY = 'design-app:exchange-rate:development'
export const EXCHANGE_RATE_TTL = 60 * 60 * 1000

type Cache = { rate: ExchangeRate | null; expiresAt: number }

function parseStored(value: string | null): unknown {
  try { return JSON.parse(value ?? 'null') }
  catch { return null }
}

/** The last valid rate never expires as a fallback; only the request window does. */
export class LocalExchangeRateRepository implements ExchangeRateRepository {
  private pending: Promise<ExchangeRate | null> | null = null
  private memory: Cache = { rate: null, expiresAt: 0 }
  private persistenceFailed = false
  private readonly rateKey: string
  private readonly metadataKey: string

  constructor(
    private readonly source: ExchangeRateSource,
    private readonly storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => window.localStorage,
    private readonly now: () => number = Date.now,
    environment: 'development' | 'production' = 'production',
  ) {
    this.rateKey = environment === 'development' ? DEVELOPMENT_EXCHANGE_RATE_KEY : EXCHANGE_RATE_KEY
    this.metadataKey = `${this.rateKey}:cache`
  }

  private read(): Cache {
    if (this.persistenceFailed) return this.memory
    try {
      const storage = this.storage()
      const raw = parseStored(storage.getItem(this.rateKey))
      const metadata = parseStored(storage.getItem(this.metadataKey))
      const rate: ExchangeRate | null = raw && typeof raw === 'object'
        && 'currency' in raw && raw.currency === 'usd' && 'amount' in raw
        && typeof raw.amount === 'number' && Number.isFinite(raw.amount) && raw.amount > 0
        ? { currency: 'usd', amount: raw.amount } : null
      const validMetadata = metadata && typeof metadata === 'object' && 'expiresAt' in metadata
        && typeof metadata.expiresAt === 'number' && Number.isFinite(metadata.expiresAt)
      // A success marker without its rate is not a usable cache.
      const failed = validMetadata && 'failed' in metadata && metadata.failed === true
      this.memory = { rate, expiresAt: validMetadata && (rate || failed) ? metadata.expiresAt as number : 0 }
    } catch { this.persistenceFailed = true }
    return this.memory
  }

  getCached(): ExchangeRate | null {
    return this.read().rate
  }

  getLatest(): Promise<ExchangeRate | null> {
    if (this.pending) return this.pending
    const cached = this.read()
    if (this.now() < cached.expiresAt) return Promise.resolve(cached.rate)
    this.pending = this.refresh(cached.rate).finally(() => { this.pending = null })
    return this.pending
  }

  private async refresh(fallback: ExchangeRate | null): Promise<ExchangeRate | null> {
    let rate = fallback
    let failed = false
    try { rate = await this.source.getLatest() }
    catch { failed = true }
    const expiresAt = this.now() + EXCHANGE_RATE_TTL
    this.memory = { rate, expiresAt }
    try {
      if (rate) this.storage().setItem(this.rateKey, JSON.stringify(rate))
      this.storage().setItem(this.metadataKey, JSON.stringify({ expiresAt, failed }))
    } catch { this.persistenceFailed = true }
    return rate
  }
}
