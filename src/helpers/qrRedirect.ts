/** Redirect destinations are data, never executable URLs or credential-bearing links. */
export function isQrRedirectUrl(value: string): boolean {
  if (value.length > 2048 || /[\s\\{}]/.test(value)
    || [...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return false
  if (!/^https?:\/\/[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^\s]*)?$/.test(value)) return false
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && Boolean(url.hostname)
  } catch { return false }
}

export function resolveQrRedirect(value: string): string | null {
  if (isQrRedirectUrl(value)) return value
  if (!value.startsWith('/') || value.startsWith('//')
    || !/^\/[a-z0-9]+\/[^/\s?#]+(?:\?[^#\s]*)?(?:#\S*)?$/.test(value)) return null
  const origin = import.meta.env?.VITE_PUBLIC_APP_URL ?? ''
  try {
    const base = new URL(origin)
    const development = import.meta.env?.VITE_ENVIRONMENT === 'development'
    const local = base.hostname === 'localhost' || base.hostname.endsWith('.localhost')
      || /^127(?:\.\d{1,3}){3}$/.test(base.hostname) || base.hostname === '[::1]'
    if ((base.protocol !== 'https:' && !(development && local && base.protocol === 'http:'))
      || base.username || base.password || base.pathname !== '/' || base.search || base.hash
      || (local && !development) || base.hostname === '0.0.0.0') return null
    const resolved = new URL(value, base)
    return resolved.origin === base.origin ? resolved.href : null
  } catch { return null }
}
