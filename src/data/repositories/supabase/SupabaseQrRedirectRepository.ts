import type { SupabaseClient } from '@supabase/supabase-js'
import type { QrRedirectRepository } from '../QrRedirectRepository.ts'

export class SupabaseQrRedirectRepository implements QrRedirectRepository {
  constructor(private readonly client: SupabaseClient) {}

  async resolve(code: string): Promise<string | null> {
    const { data, error } = await this.client.rpc('resolverCodigoQR', { p_codigo: code })
    if (error) throw new Error('No se pudo consultar el código QR.', { cause: error })
    return typeof data === 'string' ? data : null
  }
}
