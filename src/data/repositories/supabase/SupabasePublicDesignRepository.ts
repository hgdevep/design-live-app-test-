import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseDesignRepository } from './SupabaseDesignRepository'
import type { Design } from '@/data/entities/Design'

export class SupabasePublicDesignRepository extends SupabaseDesignRepository {
  constructor(private readonly publicClient: SupabaseClient) {
    super(publicClient)
  }

  async getByPublicRoute(slug: string, code: string): Promise<Design | null> {
    // Resolve the business through existing anonymous RLS; never accept a code
    // from another business just because it is globally unique.
    const { data: business, error } = await this.publicClient.from('Negocios')
      .select('id, slug').eq('slug', slug).maybeSingle()
    if (error) throw new Error('No se pudo consultar el negocio.', { cause: error })
    if (!business) return null
    const design = await this.getByPublicCode(code, business.id)
    return design && design.status === 'ACTIVE' && design.businessId === business.id && ['DIGITAL', 'BOTH'].includes(design.modality)
      ? { ...design, businessSlug: business.slug } : null
  }
}
