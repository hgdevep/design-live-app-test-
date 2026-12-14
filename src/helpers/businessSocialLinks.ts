type Network = 'whatsapp' | 'instagram' | 'facebook' | 'tiktok'

export function businessSocialUrl(network: Network, value: string | null): string | null {
  const text = value?.trim()
  if (!text) return null
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text)
      const hosts = {
        whatsapp: ['wa.me', 'api.whatsapp.com', 'whatsapp.com'],
        instagram: ['instagram.com'], facebook: ['facebook.com', 'fb.com'], tiktok: ['tiktok.com'],
      }
      return hosts[network].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`)) ? url.href : null
    } catch { return null }
  }
  if (network === 'whatsapp') {
    const phone = text.replace(/\D/g, '')
    if (phone.length < 10 || phone.length > 15) return null
    return `https://wa.me/${phone.startsWith('0') && phone.length === 11 ? `58${phone.slice(1)}` : phone}`
  }
  const handle = text.replace(/^@/, '')
  if (!/^[\w.]{1,100}$/.test(handle)) return null
  return `https://${network}.com/${network === 'tiktok' ? '@' : ''}${handle}`
}
