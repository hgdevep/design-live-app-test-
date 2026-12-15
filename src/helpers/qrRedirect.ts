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
