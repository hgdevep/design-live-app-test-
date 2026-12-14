import { useEffect, useRef, useState } from 'react'
import { ArrowRight2, Bank, CardPos, Wallet } from 'reicon-react'
import type { CustomerOrderSummary } from '@/data/entities/Order'
import type { PaymentMethod } from '@/data/entities/PaymentMethod'
import { formatOrderNumber } from '@/helpers/orders'
import { paymentMethodLabels } from '@/helpers/paymentMethods'
import { BottomSheetMenu } from '@/ui/components/BottomSheetMenu'
import { OrderAmount } from '@/ui/components/OrderAmount'
import { PaymentMethodCard } from '@/ui/components/PaymentMethodCard'

type Props = {
  order: CustomerOrderSummary
  methods: PaymentMethod[]
  businessName: string
  showExchangeRate: boolean
  onBack: () => void
  onClose: () => void
}

export function OrderPaymentSheet({ order, methods, businessName, showExchangeRate, onBack, onClose }: Props) {
  const [methodId, setMethodId] = useState<string | null>(null)
  const selected = methods.find((method) => method.id === methodId)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [selected?.id])
  return <BottomSheetMenu title={selected ? 'Total a pagar' : 'Métodos de pago'} onClose={onClose} onBack={selected ? () => setMethodId(null) : onBack}>
    <h3 ref={heading} tabIndex={-1} className="mt-5 font-display font-bold outline-none">Pedido {formatOrderNumber(order.number)}</h3>
    <div key={selected ? `payment-${selected.id}` : 'payment-methods'} className={`mt-4 ${selected ? 'order-step-forward' : 'order-step-back'}`}>
    {selected ? <div className="space-y-4">
      <div className="rounded-2xl bg-neutral p-4">
        <h3 className="text-sm text-muted">Total a pagar · {paymentMethodLabels[selected.type]}</h3>
        <div className="mt-2 space-y-2 font-display text-2xl font-bold">
          {Object.entries(order.totals).map(([currency, amount]) => <p key={currency}><OrderAmount amount={amount} currency={currency} showExchangeRate={showExchangeRate} prominent /></p>)}
        </div>
      </div>
      <PaymentMethodCard key={selected.id} method={selected} businessName={businessName} />
    </div> : <>
      <p className="mt-2 text-sm text-muted">{methods.length ? 'Selecciona cómo quieres pagar este pedido.' : 'Este negocio no tiene métodos de pago disponibles. Consulta con el negocio cómo pagar tu pedido.'}</p>
      <div className="mt-5 space-y-3">
        {methods.map((method) => {
          const Icon = method.type === 'PUNTO_VENTA' ? CardPos : method.type === 'PAGO_MOVIL' ? Wallet : Bank
          return <button key={method.id} type="button" onClick={() => setMethodId(method.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border p-4 text-left hover:bg-neutral focus-visible:outline-creative-purple">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral"><Icon size={21} weight="Outline" aria-hidden /></span>
            <span className="min-w-0 flex-1"><strong className="block text-sm">{paymentMethodLabels[method.type]}</strong><span className="mt-1 block text-xs text-muted">{method.type === 'PUNTO_VENTA' ? 'Paga en la caja del negocio' : `${method.bank.sudebanCode} - ${method.bank.name}`}</span></span>
            <ArrowRight2 size={18} weight="Outline" aria-hidden />
          </button>
        })}
      </div>
    </>}
    </div>
  </BottomSheetMenu>
}
