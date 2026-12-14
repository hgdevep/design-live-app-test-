import { useEffect } from 'react'

export function useEnsureFocusedInputVisible() {
  useEffect(() => {
    let scrollTimer: number | undefined

    const scrollFocusedInput = () => {
      const focusedElement = document.activeElement
      if (!(focusedElement instanceof HTMLInputElement || focusedElement instanceof HTMLTextAreaElement || focusedElement instanceof HTMLSelectElement)) return

      window.clearTimeout(scrollTimer)
      scrollTimer = window.setTimeout(() => {
        focusedElement.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      }, 120)
    }

    const visualViewport = window.visualViewport
    document.addEventListener('focusin', scrollFocusedInput)
    visualViewport?.addEventListener('resize', scrollFocusedInput)
    visualViewport?.addEventListener('scroll', scrollFocusedInput)

    return () => {
      window.clearTimeout(scrollTimer)
      document.removeEventListener('focusin', scrollFocusedInput)
      visualViewport?.removeEventListener('resize', scrollFocusedInput)
      visualViewport?.removeEventListener('scroll', scrollFocusedInput)
    }
  }, [])
}
