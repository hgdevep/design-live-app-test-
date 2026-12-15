import type { QrRedirectRepository } from '../repositories/QrRedirectRepository.ts'
import { isQrRedirectUrl } from '../../helpers/qrRedirect.ts'

export class ResolveQrRedirect {
  constructor(private readonly repository: QrRedirectRepository) {}

  async execute(code: string): Promise<string | null> {
    if (!/^\d{16,}$/.test(code) || code.length > 40) return null
    const url = await this.repository.resolve(code)
    return url && isQrRedirectUrl(url) ? url : null
  }
}
