import type { Design } from '@/data/entities/Design'

export interface PublicDesignReader {
  getByPublicRoute(slug: string, code: string): Promise<Design | null>
}

export class GetPublicDesign {
  constructor(private readonly repository: PublicDesignReader) {}

  execute(slug: string, code: string): Promise<Design | null> {
    if (!/^[a-z0-9]+$/.test(slug) || !code.trim()) return Promise.resolve(null)
    return this.repository.getByPublicRoute(slug, code)
  }
}
