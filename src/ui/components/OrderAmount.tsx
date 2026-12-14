import { formatOrderAmount } from '@/helpers/orders'
import { formatBolivarEquivalent } from '@/helpers/exchangeRate'
import { useExchangeRate } from '@/ui/hooks/useExchangeRate'

export function OrderAmount({ amount, currency, showExchangeRate = true, prominent = false }: { amount: number; currency: string; showExchangeRate?: boolean; prominent?: boolean }) {
  const rate = useExchangeRate()
  const bolivars = showExchangeRate ? formatBolivarEquivalent(amount, currency, rate) : null
  return <span>
    {formatOrderAmount(amount, currency)}
    {bolivars !== null && <span className={prominent ? 'block font-display text-xl font-bold leading-tight text-creative-purple' : 'block font-body text-xs font-normal leading-5 text-muted'}>{bolivars}</span>}
  </span>
}
