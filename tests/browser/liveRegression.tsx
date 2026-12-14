import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import '../../src/index.css'

const original = window.fetch
const requests: { table: string; method: string; url: URL; body?: { tipo?: string; origen?: string; id?: string } }[] = []
const design = {
  id: 'design', codigoPublico: 'menu01', negocioId: 'business', negocio: { slug: 'crispapas' },
  nombre: 'Menú de prueba', estado: 'ACTIVE', modalidad: 'DIGITAL', tieneInventario: false,
  documento: { version: 1, width: 400, height: 600, background: '#FFFFFF', layers: [
    { id: 'title', type: 'text', x: 20, y: 20, width: 350, text: 'Menú público', fontSize: 30, fill: '#111111' },
  ] }, categoria: null, estadisticas: null, mostrarMetodosPagos: true,
}
window.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input.toString(), window.location.origin)
  if (!url.pathname.startsWith('/rest/v1/')) return original(input, init)
  const table = url.pathname.split('/').at(-1)!
  const method = init?.method ?? 'GET'
  requests.push({ table, method, url, body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined })
  const business = { id: 'business', slug: 'crispapas', nombre: 'Cris-papas', actividadComercial: 'Comida rápida', eslogan: 'Hecho al momento' }
  const data = {
    Negocios: url.searchParams.has('slug') && url.searchParams.get('slug') !== 'eq.crispapas' ? [] : [business],
    Disenos: url.searchParams.get('codigoPublico') === 'eq.menu01' ? [design] : [],
    IdentidadesVisualesNegocios: [], ColoresIdentidadVisualNegocios: [{ color: '#A3F52B', orden: 0 }],
    RecursosVisualesNegocios: [], MetodosPagoNegocios: [], EstadisticasDisenos: [],
  }[table] ?? []
  return Response.json(data)
}
history.replaceState(null, '', '/crispapas/menu01?shared=app')
const { default: App } = await import('../../src/App')
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
const until = async (check: () => boolean) => {
  const deadline = Date.now() + 8000
  while (!check()) {
    if (Date.now() > deadline) throw new Error('Timeout: ' + document.body.innerText)
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}
const check = (value: unknown, message: string) => { if (!value) throw new Error(message) }
const events = () => requests.filter((request) => request.table === 'EventosDisenos' && request.method === 'POST')
try {
  await until(() => Boolean(document.querySelector('nav[aria-label="Menú del negocio"]')))
  await until(() => events().some((event) => event.body?.tipo === 'SHARE'))
  check(events().filter((event) => event.body?.tipo === 'VIEW' && event.body.origen === 'APP').length === 1, 'APP view must count once, also in StrictMode')
  check(events().filter((event) => event.body?.tipo === 'SHARE' && event.body.origen === 'APP').length === 1, 'APP must keep the shared-link metric')
  check(document.querySelector('iframe')?.getAttribute('sandbox') === '', 'Artwork must remain sandboxed')
  check(!document.body.textContent?.includes('Mi pedido'), 'No inventory must not offer orders')
  const business = [...document.querySelectorAll('button')].find((node) => node.textContent?.includes('Negocio'))!
  business.click()
  await until(() => document.body.textContent?.includes('Cris-papas') === true)
  check(document.body.textContent?.includes('Hecho al momento'), 'Business profile was not migrated')
  history.pushState(null, '', '/crispapas/menu01?shared=qr')
  window.dispatchEvent(new PopStateEvent('popstate'))
  await until(() => events().some((event) => event.body?.tipo === 'VIEW' && event.body.origen === 'QR'))
  check(!events().some((event) => event.body?.tipo === 'SHARE' && event.body.origen === 'QR'), 'QR scans are not app shares')
  history.pushState(null, '', '/crispapas/menu01')
  window.dispatchEvent(new PopStateEvent('popstate'))
  await until(() => events().some((event) => event.body?.tipo === 'VIEW' && event.body.origen === 'DIRECT'))
  check(events().filter((event) => event.body?.tipo === 'VIEW').length === 3, 'APP, QR and DIRECT must be independent')
  check(events().every((event) => Boolean(event.body?.id)), 'Visits must have stable IDs for retry')
  check(!requests.some((request) => request.table === 'EstadisticasDisenos' && request.method !== 'GET'), 'Browser must not overwrite aggregate counters')
  const before = events().length
  history.pushState(null, '', '/otro/menu01')
  window.dispatchEvent(new PopStateEvent('popstate'))
  await until(() => document.body.textContent?.includes('Diseño no disponible') === true)
  check(!document.querySelector('iframe'), 'Wrong business must not display the previous artwork')
  check(events().length === before, 'Wrong slug recorded metrics')
  history.pushState(null, '', '/crispapas/noexiste')
  window.dispatchEvent(new PopStateEvent('popstate'))
  await until(() => requests.some((request) => request.url.searchParams.get('codigoPublico') === 'eq.noexiste'))
  await until(() => document.body.textContent?.includes('Diseño no disponible') === true)
  check(requests.filter((request) => request.table === 'Disenos' && request.url.searchParams.get('select') !== 'id').every((request) => request.url.searchParams.get('negocioId') === 'eq.business'), 'Designs must be scoped at the server')
  document.getElementById('result')!.textContent = 'PASS: visor, perfil, sandbox, slug/código, métricas APP/QR/DIRECT y deduplicación StrictMode.';
  document.documentElement.dataset.result = 'passed'
} catch (cause) {
  document.getElementById('result')!.textContent = String(cause)
  document.documentElement.dataset.result = 'failed'
  console.error(cause)
}
