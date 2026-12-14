export function LoadingBackdrop({ label = 'Cargando', onCancel }: { label?: string; onCancel?: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/85" role="status" aria-live="polite" aria-label={label}>
      <span className="h-11 w-11 animate-spin rounded-full border-4 border-white/25 border-t-acid-green" aria-hidden />
      <p className="text-sm text-paper">{label}</p>
      {onCancel && <button type="button" onClick={onCancel} className="rounded-xl border border-paper bg-paper px-5 py-3 text-sm font-semibold text-ink">Cancelar exportación</button>}
    </div>
  )
}
