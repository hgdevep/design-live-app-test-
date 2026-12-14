import type { PublicDesignSource } from '../data/entities/PublicDesignEvent.ts'

export function publicDesignSource(search: string): PublicDesignSource {
  const shared = new URLSearchParams(search).get('shared')
  // Legacy shared=true links do not distinguish their original delivery method.
  if (shared === 'app' || shared === 'true') return 'APP'
  return shared === 'qr' ? 'QR' : 'DIRECT'
}

export function withPublicDesignSource(url: string, source: 'app' | 'qr'): string {
  const result = new URL(url)
  result.searchParams.set('shared', source)
  return result.toString()
}
