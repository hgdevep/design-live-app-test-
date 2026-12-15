import { useEffect, useState } from 'react'
import { Router } from '@/ui/routers/Router'
import { publicSupabase } from '@/data/config/supabase/SupabaseConfig'
import { SupabasePublicDesignRepository } from '@/data/repositories/supabase/SupabasePublicDesignRepository'
import { SupabasePaymentMethodRepository } from '@/data/repositories/supabase/SupabasePaymentMethodRepository'
import { SupabaseOrderRepository } from '@/data/repositories/supabase/SupabaseOrderRepository'
import { GetPublicDesign } from '@/data/useCases/GetPublicDesign'
import { GetDesignInventory } from '@/data/useCases/GetDesignInventory'
import { GetPaymentMethods } from '@/data/useCases/GetPaymentMethods'
import { ManageOrders } from '@/data/useCases/ManageOrders'
import { GetExchangeRate } from '@/data/useCases/GetExchangeRate'
import { ApiExchangeRateRepository } from '@/data/repositories/api/ApiExchangeRateRepository'
import { LocalExchangeRateRepository } from '@/data/repositories/local/LocalExchangeRateRepository'
import { DevelopmentExchangeRateRepository } from '@/data/repositories/local/DevelopmentExchangeRateRepository'
import { ExchangeRateProvider } from '@/ui/components/ExchangeRateProvider'
import { PublicDesignPage } from '@/ui/pages/PublicDesignPage/PublicDesignPage'
import { DesignsSkeleton } from '@/ui/pages/DesignsPage/DesignsSkeleton'
import { useFetch } from '@/ui/hooks/useFetch'
import { useEnsureFocusedInputVisible } from '@/ui/hooks/useEnsureFocusedInputVisible'
import { publicDesignSource } from '@/helpers/publicDesignSource'
import { SupabaseQrRedirectRepository } from '@/data/repositories/supabase/SupabaseQrRedirectRepository'
import { ResolveQrRedirect } from '@/data/useCases/ResolveQrRedirect'

const router = new Router()
const repository = new SupabasePublicDesignRepository(publicSupabase)
const getDesign = new GetPublicDesign(repository)
const resolveQr = new ResolveQrRedirect(new SupabaseQrRedirectRepository(publicSupabase))
const getInventory = new GetDesignInventory(repository)
const getPayments = new GetPaymentMethods(new SupabasePaymentMethodRepository(publicSupabase))
const orders = new ManageOrders(new SupabaseOrderRepository(publicSupabase))
const metricEvents = new Set<string>()
const metricIds = new Map<string, string>()
const environment = import.meta.env.VITE_ENVIRONMENT === 'development' ? 'development' : 'production'
const source = environment === 'development' ? new DevelopmentExchangeRateRepository() : new ApiExchangeRateRepository()
const getExchangeRate = new GetExchangeRate(new LocalExchangeRateRepository(source, () => window.localStorage, Date.now, environment))

export default function App() {
  return <ExchangeRateProvider useCase={getExchangeRate}><PublicRoutes /></ExchangeRateProvider>
}

function PublicRoutes() {
  useEnsureFocusedInputVisible()
  const [location, setLocation] = useState(() => window.location.pathname + window.location.search)
  useEffect(() => {
    const update = () => setLocation(window.location.pathname + window.location.search)
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  if (/^\/q(?:\/|$)/.test(location.split('?')[0])) {
    const code = router.qrCode(location.split('?')[0])
    return <QrRedirectPage key={code ?? 'invalid'} code={code} />
  }
  return <PublicDesignRoutes location={location} />
}

function QrRedirectPage({ code }: { code: string | null }) {
  const result = useFetch(() => resolveQr.execute(code ?? ''), { enabled: Boolean(code), cacheKey: `qr-redirect:${code}` })
  useEffect(() => {
    if (result.data) window.location.replace(result.data)
  }, [result.data])
  if (result.error) return <DataError title="No se pudo abrir el QR" message="Inténtalo de nuevo en unos momentos." onRetry={result.refetch} />
  if (code && (result.isLoading || result.data)) return <DesignsSkeleton />
  return <DataError title="QR no disponible" message="Este código no existe, fue reemplazado o su destino ya no está disponible." />
}

function PublicDesignRoutes({ location }: { location: string }) {
  const route = router.currentRoute(location.split('?')[0])
  const key = `${route?.slug ?? ''}/${route?.code ?? ''}`
  const visitSource = publicDesignSource(location.split('?')[1] ?? '')
  const designFetch = useFetch(() => getDesign.execute(route?.slug ?? '', route?.code ?? ''), {
    enabled: Boolean(route), cacheKey: `public-design:${key}`,
  })
  const design = designFetch.data?.publicCode === route?.code && designFetch.data?.businessSlug === route?.slug ? designFetch.data : null
  const inventoryFetch = useFetch(async () => ({ designId: design?.id, items: await getInventory.execute(design) }), {
    enabled: Boolean(design?.hasInventory),
    cacheKey: `public-inventory:${key}:${design?.id}:${design?.uniqueProductService}:${design?.inventoryType}:${design?.uniqueItemType}`,
  })
  const brandingFetch = useFetch(() => repository.getPublicBranding(design?.businessId ?? ''), {
    enabled: Boolean(design), cacheKey: `public-branding:${key}:${design?.businessId}`,
  })
  const paymentsFetch = useFetch(() => getPayments.execute(design?.businessId ?? ''), {
    enabled: Boolean(design), cacheKey: `public-payments:${key}:${design?.businessId}`,
  })

  useEffect(() => {
    if (!design) return
    const events: Array<'VIEW' | 'SHARE'> = visitSource === 'APP' ? ['VIEW', 'SHARE'] : ['VIEW']
    void (async () => {
      for (const event of events) {
        const eventKey = `${key}:${event}:${visitSource}`
        if (metricEvents.has(eventKey)) continue
        metricEvents.add(eventKey)
        const id = metricIds.get(eventKey) ?? crypto.randomUUID()
        metricIds.set(eventKey, id)
        try { await repository.recordPublicEvent(design.publicCode, event, visitSource, id) }
        catch { metricEvents.delete(eventKey) }
      }
    })()
  }, [design, key, visitSource])

  if (!route) return <DataError title="Enlace no disponible" message="Abre el enlace de un diseño digital: /negocio/código." />
  if (designFetch.error) return <DataError title="No se pudo cargar el diseño" message="Inténtalo de nuevo en unos momentos." onRetry={designFetch.refetch} />
  if (designFetch.isLoading) return <DesignsSkeleton />
  if (!design) return <DataError title="Diseño no disponible" message="El enlace no existe, no pertenece a este negocio o el diseño no está publicado." />
  const error = brandingFetch.error || paymentsFetch.error || (design.hasInventory && inventoryFetch.error)
  if (error) return <DataError title="No se pudo cargar el diseño" message="No se pudieron cargar todos los datos. Inténtalo de nuevo." onRetry={() => { brandingFetch.refetch(); paymentsFetch.refetch(); inventoryFetch.refetch() }} />
  if (brandingFetch.isLoading || paymentsFetch.isLoading || !brandingFetch.data
    || (design.hasInventory && (inventoryFetch.isLoading || inventoryFetch.data?.designId !== design.id))) return <DesignsSkeleton />
  return <PublicDesignPage key={`${key}:${design.id}`} design={design}
    products={design.hasInventory && inventoryFetch.data?.designId === design.id ? inventoryFetch.data.items : []}
    branding={brandingFetch.data} paymentMethods={paymentsFetch.data ?? []}
    onPaymentMethods={() => void repository.recordPublicEvent(design.publicCode, 'CTA_CLICK', visitSource).catch(() => undefined)}
    onCustomerLookup={(identification) => orders.lookupCustomer(design.publicCode, identification)}
    onCustomerOrders={(identification) => orders.getCustomerOrders(design.publicCode, identification)}
    onRequestOrder={(input) => orders.request(input)} />
}

function DataError({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return <main className="mx-auto max-w-3xl px-6 py-20 text-ink" role="status">
    <h1 className="font-display text-2xl font-bold">{title}</h1>
    <p className="mt-3 text-muted">{message}</p>
    {onRetry && <button type="button" onClick={onRetry} className="mt-5 rounded-xl border border-border px-5 py-3 font-semibold">Reintentar</button>}
  </main>
}
