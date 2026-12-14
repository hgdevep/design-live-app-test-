import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft2, X } from 'reicon-react'

export function BottomSheetMenu({ title, onClose, onBack, children, busy = false, className = '' }: { title: string; onClose: () => void; onBack?: () => void; children: ReactNode; busy?: boolean; className?: string }) {
  const titleId = useId()
  const section = useRef<HTMLElement>(null)
  const closeTimer = useRef<number | null>(null)
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    section.current?.focus()
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [])
  const requestClose = () => {
    if (busy || closing) return
    setClosing(true)
    closeTimer.current = window.setTimeout(onClose, 220)
  }
  return createPortal(
    <div className={`fixed inset-0 z-30 flex items-end bg-ink/40 ${closing ? 'sheet-backdrop-exit' : 'sheet-backdrop-enter'}`} onClick={requestClose} role="presentation">
      <section ref={section} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={busy}
        onClick={(event) => event.stopPropagation()} onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) { event.stopPropagation(); requestClose() }
          if (event.key !== 'Tab') return
          const elements = Array.from(section.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]') ?? [])
          const first = elements[0], last = elements.at(-1)
          if (!first) { event.preventDefault(); return }
          if (event.shiftKey && (document.activeElement === first || document.activeElement === section.current)) { event.preventDefault(); last?.focus() }
          else if (!event.shiftKey && (document.activeElement === last || document.activeElement === section.current)) { event.preventDefault(); first.focus() }
        }}
        className={`${closing ? 'sheet-exit' : 'sheet-enter'} mx-auto max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-paper px-5 pt-3 text-ink outline-none ${className}`}
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden />
        <header className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {onBack && <button type="button" disabled={busy} onClick={onBack} className="rounded-xl border border-ink/30 bg-paper p-2 text-ink transition hover:bg-ink/5 disabled:opacity-50" aria-label="Volver"><ArrowLeft2 size={19} weight="Outline" aria-hidden /></button>}
            <h2 id={titleId} className="font-display text-xl font-bold">{title}</h2>
          </div>
          <button type="button" disabled={busy || closing} onClick={requestClose} aria-label="Cerrar" className="rounded-full border border-ink/30 p-2 disabled:opacity-50"><X size={20} weight="Outline" aria-hidden /></button>
        </header>
        {children}
      </section>
    </div>, document.body,
  )
}
