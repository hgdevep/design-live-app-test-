export type ImageTone = 'light' | 'dark' | 'mixed'

const toneCache = new Map<string, Promise<ImageTone>>()
export async function detectImageTone(source: string): Promise<ImageTone> {
  if (!source) return 'mixed'
  const cached = toneCache.get(source)
  if (cached) return cached
  const pending = readImageTone(source)
  if (toneCache.size >= 100) toneCache.delete(toneCache.keys().next().value!)
  toneCache.set(source, pending)
  return pending
}

async function readImageTone(source: string): Promise<ImageTone> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        const size = 64
        canvas.width = size
        canvas.height = size
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) {
          resolve('mixed')
          return
        }

        context.drawImage(image, 0, 0, size, size)
        const pixels = context.getImageData(0, 0, size, size).data
        let visiblePixels = 0
        let lightPixels = 0
        let darkPixels = 0

        for (let index = 0; index < pixels.length; index += 4) {
          const alpha = pixels[index + 3]
          if (alpha < 32) continue
          const red = pixels[index], green = pixels[index + 1], blue = pixels[index + 2]
          const luminance = (0.299 * red) + (0.587 * green) + (0.114 * blue)
          visiblePixels += 1
          const neutral = Math.max(red, green, blue) - Math.min(red, green, blue) <= 15
          if (neutral && luminance >= 235) lightPixels += 1
          if (neutral && luminance <= 25) darkPixels += 1
        }

        if (visiblePixels === 0) {
          resolve('mixed')
          return
        }
        if (lightPixels / visiblePixels >= 0.72) {
          resolve('light')
          return
        }
        if (darkPixels / visiblePixels >= 0.72) {
          resolve('dark')
          return
        }
        resolve('mixed')
      } catch {
        resolve('mixed')
      }
    }
    image.onerror = () => resolve('mixed')
    image.src = source
  })
}

/** A tinted SVG is classified by its displayed tint, not its original pixels. */
export function tintedImageTone(tint: string): ImageTone {
  let hex = tint.replace('#', '')
  if (/^[\da-f]{3}$/i.test(hex)) hex = [...hex].map((digit) => digit + digit).join('')
  if (!/^[\da-f]{6}$/i.test(hex)) return 'mixed'
  const rgb = [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
  if (Math.max(...rgb) - Math.min(...rgb) > 15) return 'mixed'
  if (Math.min(...rgb) >= 235) return 'light'
  if (Math.max(...rgb) <= 25) return 'dark'
  return 'mixed'
}

export function contrastTextColor(hex: string): '#111111' | '#FFFFFF' {
  let normalized = hex.replace('#', '')
  if (/^[\da-f]{3}$/i.test(normalized)) normalized = [...normalized].map((digit) => digit + digit).join('')
  if (!/^[\da-f]{6}$/i.test(normalized)) return '#111111'
  const red = Number.parseInt(normalized.slice(0, 2), 16) / 255
  const green = Number.parseInt(normalized.slice(2, 4), 16) / 255
  const blue = Number.parseInt(normalized.slice(4, 6), 16) / 255
  const luminance = [red, green, blue].map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0)
  return luminance > 0.179 ? '#111111' : '#FFFFFF'
}
