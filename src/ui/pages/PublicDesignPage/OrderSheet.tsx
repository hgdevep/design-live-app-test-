import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle, Minus, Plus } from 'reicon-react'
import type { Item } from '@/data/entities/Item'
import type { PaymentMethod } from '@/data/entities/PaymentMethod'
import type { CustomerLookup, CustomerOrderSummary, OrderReceipt, RequestOrderInput } from '@/data/entities/Order'
import { calculateOrderTotals, CUSTOMER_NAME_ERROR, formatOrderNumber, isValidCustomerName, validateCustomerIdentification } from '@/helpers/orders'
import { OrderAmount } from '@/ui/components/OrderAmount'
import { BottomSheetMenu } from '@/ui/components/BottomSheetMenu'
import { LoadingBackdrop } from '@/ui/components/LoadingBackdrop'
import { ValidatedInput } from '@/ui/components/ValidatedInput'
import { useDebounce } from '@/ui/hooks/useDebounce'
import { readCustomerIdentity, saveCustomerIdentity } from '@/helpers/customerIdentity'
import { OrderPaymentSheet } from './OrderPaymentSheet'

type Props = {
  open: boolean
  publicCode: string
  products: Item[]
  showExchangeRate?: boolean
  paymentMethods?: PaymentMethod[]
  businessName?: string
  onPaymentMethods?: () => void
  quantities: Record<string, number>
  onQuantities: (quantities: Record<string, number>) => void
  onClose: () => void
  onCustomerLookup: (identification: string) => Promise<CustomerLookup>
  onCustomerOrders: (identification: string) => Promise<CustomerOrderSummary[]>
  onRequest: (input: RequestOrderInput) => Promise<OrderReceipt>
}

export function OrderSheet({ open, publicCode, products, showExchangeRate = true, paymentMethods = [], businessName = '', onPaymentMethods, quantities, onQuantities, onClose, onCustomerLookup, onCustomerOrders, onRequest }: Props) {
  const [step, setStep] = useState<'cart' | 'identification' | 'name' | 'confirm'>('cart')
  const [stepDirection, setStepDirection] = useState<'forward' | 'back'>('forward')
  const [identity, setIdentity] = useState(() => readCustomerIdentity(publicCode))
  const [history, setHistory] = useState<CustomerOrderSummary[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [view, setView] = useState<'history' | 'new'>(() => readCustomerIdentity(publicCode) ? 'history' : 'new')
  const [identification, setIdentification] = useState('')
  const [name, setName] = useState('')
  const [identificationTouched, setIdentificationTouched] = useState(false)
  const [nameTouched, setNameTouched] = useState(false)
  const [customerLookup, setCustomerLookup] = useState<CustomerLookup | null>(null)
  const [customerLookupLoading, setCustomerLookupLoading] = useState(false)
  const [customerLookupError, setCustomerLookupError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null)
  const [paymentOrder, setPaymentOrder] = useState<CustomerOrderSummary | null>(null)
  const debouncedIdentification = useDebounce(identification, 500)
  const inFlight = useRef(false)
  const requestId = useRef<string | null>(null)
  const callbacks = useRef({ onCustomerOrders, onCustomerLookup })
  useEffect(() => { callbacks.current = { onCustomerOrders, onCustomerLookup } }, [onCustomerOrders, onCustomerLookup])
  const changeStep = (next: 'cart' | 'identification' | 'name' | 'confirm', direction: 'forward' | 'back') => {
    setStepDirection(direction)
    setStep(next)
  }
  const startNewOrder = () => {
    setReceipt(null)
    setView('new')
    setError(null)
    setStep('cart')
    setStepDirection('back')
  }
  useEffect(() => {
    if (!open) return
    setPaymentOrder(null)
    const storedIdentity = readCustomerIdentity(publicCode)
    setIdentity(storedIdentity)
    setIdentification(storedIdentity?.identification ?? '')
    setName(storedIdentity?.name ?? '')
    setIdentificationTouched(false)
    setNameTouched(false)
    setHistoryError(null)
    if (!storedIdentity) {
      setHistory([])
      setHistoryLoading(false)
      setView('new')
      return
    }
    let active = true
    setHistoryLoading(true)
    setHistory([])
    setView('history')
    const loadOrders = callbacks.current.onCustomerOrders
    void Promise.resolve().then(() => loadOrders(storedIdentity.identification))
      .then((orders) => {
        if (!active) return
        setHistory(orders)
        const knownName = orders[0]?.customerName?.trim()
        if (knownName && knownName !== storedIdentity.name) {
          const updatedIdentity = { name: knownName, identification: storedIdentity.identification }
          saveCustomerIdentity(publicCode, updatedIdentity)
          setIdentity(updatedIdentity)
          setName(knownName)
        }
        setView(orders.length ? 'history' : 'new')
      })
      .catch((cause) => {
        if (!active) return
        setHistoryError(cause instanceof Error ? cause.message : 'No se pudieron cargar tus pedidos.')
        setView('history')
      })
      .finally(() => { if (active) setHistoryLoading(false) })
    return () => { active = false }
  }, [open, publicCode])
  useEffect(() => {
    if (!open || step !== 'identification' || view !== 'new' || receipt) return
    const normalized = debouncedIdentification.trim().replace(/[.\s-]/g, '')
    const currentIdentification = identification.trim().replace(/[.\s-]/g, '')
    if (!/^\d{5,12}$/.test(normalized) || currentIdentification !== normalized) {
      setCustomerLookup(null)
      setCustomerLookupError(null)
      setCustomerLookupLoading(false)
      return
    }
    let active = true
    setCustomerLookupLoading(true)
    setCustomerLookupError(null)
    setCustomerLookup(null)
    const lookupCustomer = callbacks.current.onCustomerLookup
    void Promise.resolve().then(() => lookupCustomer(normalized))
      .then((result) => {
        if (!active) return
        setCustomerLookup(result)
        if (result.exists && result.name?.trim()) setName(result.name.trim())
      })
      .catch((cause) => {
        if (!active) return
        setCustomerLookup(null)
        setCustomerLookupError(cause instanceof Error ? cause.message : 'No se pudo consultar la cédula.')
      })
      .finally(() => { if (active) setCustomerLookupLoading(false) })
    return () => { active = false }
  }, [open, step, view, receipt, identification, debouncedIdentification])
  const goBack = () => {
    if (step !== 'cart') {
      changeStep(step === 'name' || step === 'confirm' ? 'identification' : 'cart', 'back')
      setError(null)
      return
    }
    if (view === 'new' && history.length) setView('history')
  }
  const selected = products.filter((product) => (quantities[product.id] ?? 0) > 0)
  const count = selected.reduce((sum, product) => sum + quantities[product.id], 0)
  const totals = calculateOrderTotals(products, quantities)
  const historyTotals = history.reduce<Record<string, number>>((total, order) => {
    for (const [currency, amount] of Object.entries(order.totals)) total[currency] = (total[currency] ?? 0) + amount
    return total
  }, {})
  const needsCustomerName = step === 'name' || (step === 'identification' && customerLookup?.exists === false)
  const validCustomerName = isValidCustomerName(name)
  const filteredProducts = products.filter((product) => {
    const query = search.trim().toLocaleLowerCase()
    return !query || `${product.name} ${product.categoria}`.toLocaleLowerCase().includes(query)
  })
  const groups = new Map<string, Item[]>()
  for (const product of filteredProducts) {
    const key = `${product.tipo}:${product.categoriaId}`
    groups.set(key, [...(groups.get(key) ?? []), product])
  }
  const changeQuantity = (itemId: string, delta: number) => {
    const next = Math.max(0, Math.min(999, (quantities[itemId] ?? 0) + delta))
    const updated = { ...quantities, [itemId]: next }
    if (Object.values(updated).filter((quantity) => quantity > 0).length > 100) {
      setError('Puedes incluir hasta 100 productos o servicios por pedido.'); return
    }
    requestId.current = null
    setError(null)
    onQuantities(updated)
  }
  const submit = async () => {
    if (inFlight.current) return
    setError(null)
    try {
      setIdentificationTouched(true)
      let cedula: string
      try {
        cedula = validateCustomerIdentification(identification)
      } catch {
        setError(null)
        return
      }
      if (!selected.length) throw new Error('Selecciona al menos un producto o servicio.')
      const isNewCustomer = needsCustomerName
      if (isNewCustomer) {
        setNameTouched(true)
        if (!validCustomerName) return
      }
      inFlight.current = true
      setBusy(true)
      if (step === 'identification') {
        if (customerLookup?.exists) {
          const knownName = customerLookup.name?.trim() ?? name.trim()
          setIdentity({ name: knownName, identification: cedula })
          setName(knownName)
        } else if (customerLookup?.exists !== false) {
          inFlight.current = false
          setBusy(false)
          return
        }
      }
      requestId.current ??= crypto.randomUUID()
      const result = await onRequest({
        publicCode, identification: cedula, customerName: isNewCustomer ? name.trim() : undefined,
        requestId: requestId.current, items: selected.map((product) => ({ itemId: product.id, quantity: quantities[product.id] })),
      })
      const savedName = isNewCustomer
        ? name.trim()
        : customerLookup?.name?.trim() || identity?.name || name.trim()
      saveCustomerIdentity(publicCode, { name: savedName, identification: cedula })
      setIdentity({ name: savedName, identification: cedula })
      setView('history')
      setReceipt(result)
      onQuantities({})
      requestId.current = null
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el pedido.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  if (!open) return null
  if (paymentOrder) return <OrderPaymentSheet key={paymentOrder.id} order={paymentOrder} methods={paymentMethods} businessName={businessName} showExchangeRate={showExchangeRate} onBack={() => setPaymentOrder(null)} onClose={onClose} />
  if (view === 'history' && !receipt) return <BottomSheetMenu title="Mi pedido" onClose={onClose} busy={busy} className="flex flex-col overflow-hidden">
    <div className="order-list-scroll min-h-0 flex-1 overflow-y-auto pr-1">
      <p className="text-sm text-muted">Tus pedidos recientes en este negocio.</p>
      {historyLoading && <OrderHistorySkeleton />}
      {historyError && <p role="alert" className="py-4 text-sm font-semibold text-red-600">{historyError}</p>}
      {!historyLoading && !historyError && !history.length && <p className="py-8 text-sm text-muted">No tienes pedidos registrados en este negocio.</p>}
      <div className="mt-3 space-y-3">{history.map((order) => <button key={order.id} type="button" onClick={() => { setPaymentOrder(order); onPaymentMethods?.() }} aria-label={`Pagar pedido ${formatOrderNumber(order.number)}`} className="relative block w-full rounded-2xl border border-border p-4 text-left hover:bg-neutral focus-visible:outline-creative-purple">
        <div>
          <h3 className="font-display font-bold">Pedido #{String(order.number).padStart(3, '0')}</h3>
          <p className="mt-1 text-xs text-muted">{new Date(order.createdAt).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' })}</p>
        </div>
        <span className="absolute right-4 top-4 rounded-full bg-purple-soft px-2.5 py-1 text-xs font-semibold">Solicitado</span>
        <ArrowRight size={19} weight="Outline" aria-hidden className="absolute right-4 top-[4.5rem] text-ink" />
        <p className="mt-4 text-sm text-muted">{order.lines.map((line) => `${line.quantity} × ${line.name}`).join(' · ')}</p>
        <div className="mt-3 flex items-end justify-between gap-4">
          <div className="font-display font-bold">{Object.entries(order.totals).map(([currency, amount]) => <p key={currency}><OrderAmount amount={amount} currency={currency} showExchangeRate={showExchangeRate} /></p>)}</div>
        </div>
      </button>)}</div>
     </div>
     {!historyLoading && !historyError && history.length > 0 && <div className="mt-4 flex-shrink-0 border-t border-border pt-4">
       <div className="flex items-start justify-between gap-4">
         <p className="text-sm font-semibold">Total de todos tus pedidos</p>
         <div className="text-right font-display text-lg font-bold">
           {Object.entries(historyTotals).map(([currency, amount]) => <p key={currency}><OrderAmount amount={amount} currency={currency} showExchangeRate={showExchangeRate} prominent /></p>)}
         </div>
       </div>
     </div>}
     <button type="button" onClick={startNewOrder} className="mt-4 flex min-h-12 w-full flex-shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-paper">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-acid-green text-ink"><Plus size={16} weight="Filled" aria-hidden /></span>
      Nuevo pedido
    </button>
  </BottomSheetMenu>
  return <>
    <BottomSheetMenu title={receipt ? 'Pedido solicitado' : 'Mi pedido'} onClose={onClose} onBack={!receipt && (step !== 'cart' || (view === 'new' && history.length)) ? goBack : undefined} busy={busy} className={!receipt ? 'flex flex-col overflow-hidden' : ''}>
      {receipt ? <div className="py-8 text-center" role="status">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-acid-green">
          <CheckCircle size={43} weight="Filled" aria-hidden />
        </span>
        <h3 className="mt-4 font-display text-2xl font-bold">Pedido {formatOrderNumber(receipt.number)}</h3>
        <p className="mt-3 text-sm text-muted">El negocio recibió tu solicitud de pedido.</p>
        <button type="button" onClick={() => { setReceipt(null); onClose() }} className="mt-6 min-h-12 w-full rounded-xl bg-ink px-5 py-3 font-semibold text-paper">De acuerdo, gracias</button>
      </div> : <>
        {step === 'cart' ? <div key={step} className={`order-step-${stepDirection} flex min-h-0 flex-1 flex-col`}>
          <label className="mt-4 block flex-shrink-0">
            <span className="sr-only">Buscar productos o servicios</span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar productos o servicios" aria-label="Buscar productos o servicios"
              className="h-12 w-full rounded-xl border border-border bg-paper px-4 text-sm outline-none focus:border-creative-purple" />
          </label>
          <div className="order-list-scroll min-h-0 flex-1 overflow-y-auto pr-1">
            {!products.length && <p className="py-8 text-sm text-muted">No hay productos o servicios disponibles.</p>}
            {products.length > 0 && !filteredProducts.length && <p className="py-8 text-sm text-muted">No encontramos productos o servicios.</p>}
            {Array.from(groups.entries()).map(([key, items]) => <section key={key} className="mt-6">
              <h3 className="font-display text-sm font-bold">{items[0].categoria || (items[0].tipo === 'PRODUCT' ? 'Productos' : 'Servicios')}</h3>
              <div className="divide-y divide-border">
                {items.map((product) => <div key={product.id} className="flex items-center justify-between gap-4 py-5">
                  <div className="min-w-0"><p className="break-words text-sm font-semibold">{product.name}</p><p className="mt-1 text-sm font-bold text-creative-purple"><OrderAmount amount={product.price} currency={product.currency} showExchangeRate={showExchangeRate} /></p></div>
                  <div className="flex shrink-0 items-center rounded-xl border border-border" aria-label={`Cantidad de ${product.name}`}>
                    <button type="button" aria-label={`Quitar uno de ${product.name}`} disabled={!quantities[product.id]} onClick={() => changeQuantity(product.id, -1)} className="flex h-11 w-10 items-center justify-center rounded-l-xl hover:bg-neutral disabled:opacity-35"><Minus size={16} weight="Outline" aria-hidden /></button>
                    <output className="min-w-6 text-center text-sm font-semibold" aria-live="polite">{quantities[product.id] ?? 0}</output>
                    <button type="button" aria-label={`Agregar uno de ${product.name}`} disabled={quantities[product.id] >= 999} onClick={() => changeQuantity(product.id, 1)} className="flex h-11 w-10 items-center justify-center rounded-r-xl hover:bg-neutral disabled:opacity-35"><Plus size={16} weight="Outline" aria-hidden /></button>
                  </div>
                </div>
              )}
            </div>
          </section>)}
          </div>
          </div>
        : <div key={step} className={`order-step-${stepDirection} min-h-0 flex-1 overflow-y-auto pr-1`}><form id="customer-order-form" className="mt-6 space-y-5" onSubmit={(event) => { event.preventDefault(); void submit() }}>
            <p className="text-sm text-muted">{step === 'name' ? 'Es tu primer pedido. Ingresa tu nombre y apellido para registrarte.' : step === 'confirm' ? 'Verifica tus datos y confirma tu pedido.' : 'Ingresa tu número de cédula para solicitar el pedido.'}</p>
            <label className="block text-sm font-semibold">Número de cédula
              <ValidatedInput autoFocus={!identity && step === 'identification'} type="text" inputMode="numeric" autoComplete="off" maxLength={16} value={identification} readOnly={step === 'name' || step === 'confirm'} placeholder="Ej. 18473629"
                valid={/^\d{5,12}$/.test(identification.trim().replace(/[.\s-]/g, ''))} touched={identificationTouched}
                error="Ingresa una cédula válida de 5 a 12 dígitos."
                onChange={(event) => { setIdentification(event.target.value); setIdentificationTouched(true); setCustomerLookup(null); setCustomerLookupError(null); requestId.current = null; setError(null) }} />
            </label>
            {step === 'identification' && customerLookupLoading && <CustomerLookupSkeleton />}
            {step === 'identification' && customerLookupError && <p role="alert" className="text-sm font-semibold text-red-600">{customerLookupError}</p>}
            {step === 'identification' && customerLookup?.exists && customerLookup.name && <div className="rounded-xl border border-border bg-neutral p-4">
              <p className="text-xs text-muted">Nombre y apellido</p>
              <p className="mt-1 font-semibold">{customerLookup.name}</p>
            </div>}
            {step === 'confirm' && <label className="block text-sm font-semibold">Nombre y apellido
              <input type="text" readOnly value={identity?.name || name} className="mt-2 h-12 w-full rounded-xl border border-border bg-neutral px-4 font-normal text-ink outline-none" />
            </label>}
            {needsCustomerName && <label className="block text-sm font-semibold">Nombre y apellido
              <ValidatedInput autoFocus required type="text" autoComplete="name" minLength={3} maxLength={160} value={name} valid={validCustomerName} touched={nameTouched}
                error={CUSTOMER_NAME_ERROR} onBlur={() => setNameTouched(true)}
                onChange={(event) => { setName(event.target.value); setNameTouched(true) }} placeholder="Tu nombre y apellido" />
            </label>}
          </form></div>}
        {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p>}
        <footer className="relative z-10 mt-4 flex-shrink-0 border-t border-border bg-paper pb-1 pt-4">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><p className="text-sm text-muted">Total estimado</p><p className="mt-1 text-xs text-muted">{count} {count === 1 ? 'unidad' : 'unidades'}</p></div>
            <div className="text-right font-display text-xl font-bold">{Object.entries(totals).map(([currency, amount]) => <p key={currency}><OrderAmount amount={amount} currency={currency} showExchangeRate={showExchangeRate} /></p>)}{!count && <p>—</p>}</div>
          </div>
          {(step !== 'identification' || customerLookup) && <button type={step === 'cart' ? 'button' : 'submit'} form={step === 'cart' ? undefined : 'customer-order-form'} disabled={!count || busy || (step === 'identification' && customerLookupLoading) || (needsCustomerName && !validCustomerName)}
            onClick={step === 'cart' ? () => { setError(null); changeStep('identification', 'forward') } : undefined}
             className="min-h-12 w-full rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-paper disabled:opacity-40">{step === 'identification' ? (customerLookup?.exists ? 'Soy yo, continuar' : 'Solicitar pedido') : 'Solicitar pedido'}</button>}
        </footer>
      </>}
    </BottomSheetMenu>
    {busy && <LoadingBackdrop label="Guardando pedido" />}
  </>
}

function OrderHistorySkeleton() {
  return <div className="space-y-3" role="status" aria-label="Cargando pedidos">
    {[1, 2].map((item) => <div key={item} className="animate-pulse rounded-2xl border border-border p-4">
      <div className="flex items-start justify-between gap-4">
        <span className="h-5 w-32 rounded bg-neutral" />
        <span className="h-6 w-20 rounded-full bg-neutral" />
      </div>
      <span className="mt-3 block h-3 w-44 rounded bg-neutral" />
      <span className="mt-4 block h-4 w-28 rounded bg-neutral" />
    </div>)}
  </div>
}

function CustomerLookupSkeleton() {
  return <div role="status" aria-label="Buscando datos" className="animate-pulse rounded-xl border border-border bg-neutral p-4">
    <span className="block h-3 w-32 rounded bg-border" />
    <span className="mt-2 block h-4 w-48 rounded bg-border" />
  </div>
}
