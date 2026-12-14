import { useEffect, useState } from 'react'
import { Bank as BankIcon, CardPos, CheckCircle, Copy } from 'reicon-react'
import type { PaymentMethod } from '@/data/entities/PaymentMethod'
import { pointOfSaleDescription } from '@/helpers/paymentMethods'

export type PaymentMethodsTheme = {
  backgroundColor?: string
  titleColor?: string
  subtitleColor?: string
  textColor?: string
  primaryColor?: string
  titleFontFamily?: string
  subtitleFontFamily?: string
  bodyFontFamily?: string
}

export function PaymentMethodCard({ method, businessName, theme }: { method: PaymentMethod; businessName: string; theme?: PaymentMethodsTheme }) {
  if (method.type === 'PUNTO_VENTA') return <article className="rounded-2xl border border-border p-4" style={{ borderColor: theme?.subtitleColor }}>
    <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral"><CardPos size={20} weight="Outline" aria-hidden /></span><strong style={{ color: theme?.titleColor, fontFamily: theme?.titleFontFamily }}>Punto de venta</strong></div>
    <p className="mt-3 text-sm leading-6" style={{ color: theme?.textColor }}>{pointOfSaleDescription}</p>
  </article>
  const copyText = [
    method.type === 'TRANSFERENCIA' ? method.beneficiary ?? businessName : businessName,
    formatIdentification(method.identification, method.identificationType),
    method.type === 'PAGO_MOVIL' ? formatPhone(method.phone ?? '') : method.accountNumber ?? '',
    `${method.bank.sudebanCode} - ${method.bank.name}`,
  ].join('\n')

  return <article className="rounded-2xl border border-border p-4" style={{ borderColor: theme?.subtitleColor }}>
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral"><BankIcon size={20} weight="Outline" aria-hidden /></span>
      <div><strong className="block" style={{ color: theme?.titleColor, fontFamily: theme?.titleFontFamily }}>{method.type === 'PAGO_MOVIL' ? 'Pago móvil' : 'Transferencia'}</strong><span className="text-sm text-muted" style={{ color: theme?.subtitleColor, fontFamily: theme?.subtitleFontFamily }}>{method.bank.sudebanCode} - {method.bank.name}</span></div>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm" style={{ borderColor: theme?.subtitleColor }}>
      <CopyDetail label={method.identificationType === 'RIF' ? 'RIF' : 'Cédula'} value={formatIdentification(method.identification, method.identificationType)} theme={theme} />
      {method.type === 'PAGO_MOVIL' ? <CopyDetail label="Teléfono" value={formatPhone(method.phone ?? '')} theme={theme} /> : <><CopyDetail label="Beneficiario" value={method.beneficiary ?? ''} theme={theme} /><CopyDetail label="Cuenta" value={method.accountNumber ?? ''} theme={theme} /></>}
    </dl>
    <div className="mt-4"><CopyButton value={copyText} theme={theme} /></div>
  </article>
}

function CopyDetail({ label, value, theme }: { label: string; value: string; theme?: PaymentMethodsTheme }) {
  return <div className="min-w-0">
    <dt className="text-xs text-muted" style={{ color: theme?.subtitleColor, fontFamily: theme?.subtitleFontFamily }}>{label}</dt>
    <dd className="mt-0.5 break-words font-medium" style={{ color: theme?.textColor, fontFamily: theme?.bodyFontFamily }}>{value}</dd>
    <CopyButton value={value} label={label} theme={theme} />
  </div>
}

function CopyButton({ value, label, theme }: { value: string; label?: string; theme?: PaymentMethodsTheme }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  useEffect(() => {
    if (status !== 'copied') return
    const timer = window.setTimeout(() => setStatus('idle'), 1800)
    return () => window.clearTimeout(timer)
  }, [status])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
  }
  return <>
    <button type="button" onClick={() => void copy()} aria-label={label ? `Copiar ${label.toLocaleLowerCase()}` : undefined}
      className={label ? 'mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-ink bg-paper px-3 text-xs font-semibold text-ink transition hover:bg-neutral' : 'flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-paper transition hover:bg-ink/85'}
      style={!label ? { backgroundColor: theme?.primaryColor, color: theme?.backgroundColor, fontFamily: theme?.titleFontFamily } : undefined}>
      {status === 'copied' ? <CheckCircle size={label ? 15 : 18} weight="Filled" aria-hidden /> : <Copy size={label ? 15 : 18} weight="Outline" aria-hidden />}
      <span aria-live="polite">{status === 'copied' ? (label ? 'Copiado' : 'Datos copiados') : (label ? 'Copiar' : 'Copiar datos')}</span>
    </button>
    {status === 'error' && <p role="alert" className="mt-2 text-xs text-muted">No se pudo copiar. Selecciona los datos y cópialos manualmente.</p>}
  </>
}

function formatIdentification(value: string, type: PaymentMethod['identificationType']): string {
  const normalized = value.replace(/[^0-9]/g, '')
  const grouped = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${type === 'RIF' ? value.charAt(0).toUpperCase() : 'V'}-${grouped}`
}

function formatPhone(value: string): string {
  const normalized = value.replace(/\D/g, '')
  if (normalized.length !== 11) return value
  return `${normalized.slice(0, 4)}-${normalized.slice(4, 7)}.${normalized.slice(7, 9)}.${normalized.slice(9)}`
}
