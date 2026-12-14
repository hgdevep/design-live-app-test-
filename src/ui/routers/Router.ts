export type PublicDesignRoute = { slug: string; code: string }

export class Router {
  currentRoute(pathname = window.location.pathname): PublicDesignRoute | null {
    const match = /^\/([a-z0-9]+)\/([^/]+)\/?$/.exec(pathname)
    if (!match) return null
    try {
      const code = decodeURIComponent(match[2])
      const invalid = /[/\\]/.test(code) || [...code].some((character) => character.charCodeAt(0) < 32)
      return code.trim() && !invalid ? { slug: match[1], code } : null
    } catch { return null }
  }
}
