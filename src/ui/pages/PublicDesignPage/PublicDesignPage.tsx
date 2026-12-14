import type { Design } from '@/data/entities/Design'
import type { Item } from '@/data/entities/Item'
import type { PublicDesignBranding } from '@/data/repositories/DesignRepository'
import { buildDesignDocument, buildGoogleFontStylesheetUrl } from '@/helpers/designDocument'
import type { PaymentMethod } from '@/data/entities/PaymentMethod'
import { PaymentMethodsSheet } from '@/ui/pages/DesignPages/DesignCanvasPage'
import { contrastTextColor } from '@/helpers/imageTone'
import { parseTemplateBrandOverrides } from '@/helpers/templateDocument'
import { useState } from 'react'
import { Book, FileText, Shop, Wallet } from 'reicon-react'
import type { CustomerLookup, CustomerOrderSummary, OrderReceipt, RequestOrderInput } from '@/data/entities/Order'
import { BusinessSheet } from './BusinessSheet'
import { OrderSheet } from './OrderSheet'
import { useExchangeRate } from '@/ui/hooks/useExchangeRate'

export function PublicDesignPage({ design, products, branding, paymentMethods, onPaymentMethods, onCustomerLookup, onCustomerOrders, onRequestOrder }: { design: Design; products: Item[]; branding: PublicDesignBranding; paymentMethods: PaymentMethod[]; onPaymentMethods: () => void; onCustomerLookup: (identification: string) => Promise<CustomerLookup>; onCustomerOrders: (identification: string) => Promise<CustomerOrderSummary[]>; onRequestOrder: (input: RequestOrderInput) => Promise<OrderReceipt> }) {
  const exchangeRate = useExchangeRate()
  const [panel, setPanel] = useState<'order' | 'payments' | 'business' | null>(null)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const overrides = design.document?.brandOverrides ? parseTemplateBrandOverrides(design.document.brandOverrides) : null
  const palette = overrides?.colors?.length === 4 ? overrides.colors.slice(1) : overrides?.colors
  const primaryColor = palette?.[0] ?? branding.colors[0] ?? '#A3F52B'
  const titleFontId = overrides?.typography?.title ?? branding.typography.titleFontId
  const titleFont = branding.fonts.find((font) => font.id === titleFontId)
  const fontsUrl = buildGoogleFontStylesheetUrl(branding.fonts)
  const canOrder = design.allowOrderRequests === true && design.hasInventory
  const canPay = design.showPaymentMethods === true && paymentMethods.length > 0
  const navItems = [
    { label: 'Menú', icon: Book, active: panel === null, action: () => setPanel(null) },
    ...(canOrder ? [{ label: 'Mi pedido', icon: FileText, active: panel === 'order', action: () => setPanel('order') }] : []),
    ...(canPay ? [{ label: 'Pagar', icon: Wallet, active: panel === 'payments', action: () => { onPaymentMethods(); setPanel('payments') } }] : []),
    { label: 'Negocio', icon: Shop, active: panel === 'business', action: () => setPanel('business') },
  ]
  const units = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0)

  return (
    <main className="min-h-screen bg-white">
      {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
      <iframe
        title={design.name}
        srcDoc={buildDesignDocument(design, { products, exchangeRate, fonts: branding.fonts, typography: branding.typography, colors: branding.colors, businessName: branding.businessName, logoUrl: branding.logoUrl, useBusinessBranding: true, mobileTypography: true, fitInventoryToContainer: true, hideScroll: true, includePaymentSpace: true })}
        sandbox=""
        className="block h-dvh w-full border-0"
      />
      <nav aria-label="Menú del negocio" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-ink/15 px-2 pt-2" style={{ backgroundColor: primaryColor, color: contrastTextColor(primaryColor), paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))', fontFamily: titleFont?.cssFamily }}>
        {navItems.map(({ label, icon: Icon, active, action }) => <button key={label} type="button" onClick={action} aria-current={active ? 'page' : undefined} className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold outline-offset-2">
          <span className="relative"><Icon size={21} weight={active ? 'Filled' : 'Outline'} aria-hidden />{label === 'Mi pedido' && units > 0 && <span className="absolute -right-4 -top-2 rounded-full bg-ink px-1.5 text-[10px] leading-4 text-paper">{units}</span>}</span>
          <span>{label}</span><span className={`h-0.5 w-5 rounded-full ${active ? 'bg-current' : ''}`} aria-hidden />
        </button>)}
      </nav>
      {panel === 'payments' && <PaymentMethodsSheet methods={paymentMethods} businessName={branding.businessName} onClose={() => setPanel(null)} />}
      {panel === 'business' && <BusinessSheet branding={branding} onClose={() => setPanel(null)} />}
      {canOrder && <OrderSheet open={panel === 'order'} publicCode={design.publicCode} products={products} showExchangeRate={design.document?.showExchangeRate !== false} paymentMethods={canPay ? paymentMethods : []} businessName={branding.businessName} onPaymentMethods={canPay ? onPaymentMethods : undefined} quantities={quantities} onQuantities={setQuantities} onClose={() => setPanel(null)} onCustomerLookup={onCustomerLookup} onCustomerOrders={onCustomerOrders} onRequest={onRequestOrder} />}
    </main>
  )
}
