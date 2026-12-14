import { useState } from 'react'
import { ArrowLeft2 } from 'reicon-react'
import type { Design } from '@/data/entities/Design'
import type { Item } from '@/data/entities/Item'
import type { PaymentMethod } from '@/data/entities/PaymentMethod'
import type { BusinessFont, BusinessTypography } from '@/data/entities/BusinessFont'
import { contrastTextColor } from '@/helpers/imageTone'
import { buildDesignDocument } from '@/helpers/designDocument'
import { BottomSheetMenu } from '@/ui/components/BottomSheetMenu'
import { PaymentMethodCard, type PaymentMethodsTheme } from '@/ui/components/PaymentMethodCard'
export type { PaymentMethodsTheme } from '@/ui/components/PaymentMethodCard'

type DesignCanvasPageProps = {
  design: Design
  products: Item[]
  paymentMethods: PaymentMethod[]
  businessName: string
  logoUrl?: string | null
  primaryColor: string
  secondaryColor: string
  fonts: BusinessFont[]
  typography: BusinessTypography
  colors: string[]
  onBack: () => void
}

export function DesignCanvasPage({ design, products, paymentMethods, businessName, logoUrl, primaryColor, secondaryColor, fonts, typography, colors, onBack }: DesignCanvasPageProps) {
  const [showPaymentMethods, setShowPaymentMethods] = useState(false)
  const canShowPaymentMethods = design.showPaymentMethods === true && paymentMethods.length > 0

  return (
    <main className="relative h-[100dvh] overflow-hidden bg-paper">
      <iframe title={`Diseño completo: ${design.name}`} srcDoc={buildDesignDocument(design, { products, fonts, typography, colors, businessName, logoUrl, useBusinessBranding: true, mobileTypography: true, fitInventoryToContainer: true, hideScroll: true, includePaymentSpace: canShowPaymentMethods })} sandbox="" className="h-full w-full border-0 bg-paper" />
      <button type="button" onClick={onBack} aria-label="Volver al detalle" title="Volver al detalle" className="absolute left-4 top-4 z-10 rounded-xl border border-ink/20 bg-paper/90 p-3 text-ink shadow-sm backdrop-blur transition hover:bg-paper sm:left-8 sm:top-8">
        <ArrowLeft2 size={18} weight="Outline" aria-hidden />
      </button>
      {canShowPaymentMethods && <button type="button" onClick={() => setShowPaymentMethods(true)} className="fixed inset-x-0 bottom-0 z-20 flex min-h-14 w-full items-center justify-center px-5 py-3 text-sm font-bold transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-creative-purple focus:ring-offset-2" style={{ backgroundColor: primaryColor, color: contrastTextColor(primaryColor), boxShadow: `0 -4px 16px ${secondaryColor}33`, paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}>Métodos de pago</button>}
      {showPaymentMethods && <PaymentMethodsSheet methods={paymentMethods} businessName={businessName} onClose={() => setShowPaymentMethods(false)} />}
    </main>
  )
}

export function PaymentMethodsSheet({ methods, businessName, onClose, theme }: { methods: PaymentMethod[]; businessName: string; onClose: () => void; theme?: PaymentMethodsTheme }) {
  return <BottomSheetMenu title="Métodos de pago" onClose={onClose} className="text-ink" >
    <div className="mt-5 space-y-3" style={{ backgroundColor: theme?.backgroundColor, color: theme?.textColor, fontFamily: theme?.bodyFontFamily }}>
      {methods.map((method) => <PaymentMethodCard key={method.id} method={method} businessName={businessName} theme={theme} />)}
    </div>
  </BottomSheetMenu>
}
