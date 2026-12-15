export type PublicDesignRoute = { slug: string; code: string }

export class Router {
  qrCode(pathname = window.location.pathname): string | null {
    return /^\/q\/(\d{16,40})\/?$/.exec(pathname)?.[1] ?? null
  }

  currentRoute(pathname = window.location.pathname): PublicDesignRoute | null {
    const match = /^\/([a-z0-9]+)\/([^/]+)\/?$/.exec(pathname)
    if (!match || match[1] === 'q') return null
    try {
      const code = decodeURIComponent(match[2])
      const invalid = /[/\\]/.test(code) || [...code].some((character) => character.charCodeAt(0) < 32)
      return code.trim() && !invalid ? { slug: match[1], code } : null
    } catch { return null }
  }
}
