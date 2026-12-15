import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Router } from '../src/ui/routers/Router.ts'
import { publicDesignUrl, designQrUrl } from '../src/helpers/designQrCode.ts'
import { publicDesignSource, withPublicDesignSource } from '../src/helpers/publicDesignSource.ts'

const config = new URL('../src/data/config/supabase/SupabaseConfig.ts', import.meta.url).href
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context)
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier) && context.parentURL?.includes('/src/')) return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
  load(url, context, next) {
    const result = next(url, context)
    return url === config ? { ...result, source: result.source.toString()
      .replace('import.meta.env.VITE_SUPABASE_URL', "'https://live.example.test'")
      .replace('import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY', "'public-test-key'") } : result
  },
})
const { publicSupabase, supabase } = await import(config)
const { SupabasePublicDesignRepository } = await import('../src/data/repositories/supabase/SupabasePublicDesignRepository.ts')
const { GetPublicDesign } = await import('../src/data/useCases/GetPublicDesign.ts')
const { SupabaseOrderRepository } = await import('../src/data/repositories/supabase/SupabaseOrderRepository.ts')
const { DesignMapper } = await import('../src/data/mappers/supabase/DesignMapper.ts')
const { buildDesignArtwork } = await import('../src/helpers/designDocument.ts')
const { parseTemplateDocument } = await import('../src/helpers/templateDocument.ts')
hooks.deregister()

test('public renderer respects saved text values, including empty text, without changing the template preview', () => {
  const source = { version: 1, width: 600, height: 800, background: '#FFFFFF', layers: [
    { id: 'title', type: 'text', x: 0, y: 0, width: 600, text: '{{text.title}}' },
    { id: 'subtitle', type: 'text', x: 0, y: 40, text: '{{text.subtitle}}' },
  ] }
  const previewDocument = { templateDocument: source, sampleData: { 'text.title': 'Ejemplo', text: { subtitle: 'Subtítulo demo' } } }
  const original = structuredClone(previewDocument)
  const document = parseTemplateDocument({ ...source, brandOverrides: { textValues: { 'text.title': 'Texto <nuevo>', 'text.subtitle': '' } } })
  const design = { document, previewDocument }
  const html = buildDesignArtwork(design, { useBusinessBranding: true, products: [] })
  assert.match(html, /Texto &lt;nuevo&gt;/)
  assert.doesNotMatch(html, /Ejemplo|Subtítulo demo|\{\{text\./)
  assert.match(buildDesignArtwork(design, { preview: true }), /Ejemplo/)
  assert.deepEqual(previewDocument, original)
})

test('router accepts only /slug/code and rejects malformed and legacy URLs', () => {
  const router = new Router()
  assert.deepEqual(router.currentRoute('/crispapas/menu01'), { slug: 'crispapas', code: 'menu01' })
  assert.deepEqual(router.currentRoute('/crispapas02/men%C3%BA/'), { slug: 'crispapas02', code: 'menú' })
  for (const path of ['/', '/v/', '/cris-papas/menu', '/Cris/menu', '/negocio/menu/extra', '/negocio/%', '/negocio/%2F', '/negocio/%00']) {
    assert.equal(router.currentRoute(path), null, path)
  }
})

test('public URLs, sharing and linked QR use the business slug without inferring the private host', () => {
  assert.equal(publicDesignUrl('menu01', 'crispapas', 'https://live.luceloo.com'), 'https://live.luceloo.com/crispapas/menu01')
  assert.equal(publicDesignUrl('menu01', 'crispapas02', 'http://localhost:5174', 'development'), 'http://localhost:5174/crispapas02/menu01')
  for (const slug of ['', 'Cris', 'cris-papas', '../cris', 'cris papas']) assert.equal(publicDesignUrl('menu', slug, 'https://live.luceloo.com'), null)
  assert.equal(publicDesignUrl('menu', 'cris', 'http://localhost:5174', 'production'), null)
  const design = { businessSlug: 'crispapas', qrCode: { code: '2612150918192001', targetId: 'menu', target: { publicCode: 'menu01', status: 'ACTIVE', modality: 'DIGITAL' } } }
  assert.equal(designQrUrl(design, 'https://live.luceloo.com'), 'https://live.luceloo.com/q/2612150918192001')
  assert.equal(designQrUrl({ ...design, businessSlug: undefined }, 'https://live.luceloo.com'), 'https://live.luceloo.com/q/2612150918192001')
})

test('all migrated sources use one anonymous, non-persistent client', () => {
  assert.equal(supabase, publicSupabase)
  assert.equal(publicSupabase.auth.persistSession, false)
  assert.equal(publicSupabase.auth.autoRefreshToken, false)
  assert.equal(publicSupabase.auth.detectSessionInUrl, false)
})

test('public lookup verifies business/code ownership, state and digital modality', async () => {
  const original = globalThis.fetch
  const calls = []
  let business = { id: 'business', slug: 'crispapas' }
  let design = { id: 'design', negocioId: 'business', codigoPublico: 'menu', nombre: 'Menú',
    estado: 'ACTIVE', modalidad: 'DIGITAL', tieneInventario: false, categoria: null, estadisticas: null }
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input)
    calls.push({ url, headers: new Headers(init?.headers) })
    return Response.json(url.pathname.endsWith('/Negocios') ? (business ? [business] : []) : (design ? [design] : []))
  }
  try {
    const getDesign = new GetPublicDesign(new SupabasePublicDesignRepository(publicSupabase))
    assert.equal((await getDesign.execute('crispapas', 'menu')).businessSlug, 'crispapas')
    assert.equal(calls[0].url.searchParams.get('slug'), 'eq.crispapas')
    assert.equal(calls[1].url.searchParams.get('codigoPublico'), 'eq.menu')
    assert.equal(calls[1].url.searchParams.get('estado'), 'eq.ACTIVE')
    assert.equal(calls[1].url.searchParams.get('negocioId'), 'eq.business')
    assert.equal(calls[1].url.searchParams.get('modalidad'), 'in.(DIGITAL,BOTH)')
    design = { ...design, negocioId: 'other-business' }
    assert.equal(await getDesign.execute('crispapas', 'menu'), null)
    design = { ...design, negocioId: 'business', modalidad: 'PHYSICAL' }
    assert.equal(await getDesign.execute('crispapas', 'menu'), null)
    design = { ...design, modalidad: 'BOTH', estado: 'INACTIVE' }
    assert.equal(await getDesign.execute('crispapas', 'menu'), null)
    business = null
    const count = calls.length
    assert.equal(await getDesign.execute('missing', 'menu'), null)
    assert.equal(calls.length, count + 1, 'Missing business must not download any design')
    assert.equal(await getDesign.execute('invalid-slug', 'menu'), null)
    assert.equal(calls.length, count + 1)
    assert.ok(calls.every(({ headers }) => headers.get('Authorization') === 'Bearer public-test-key'))
  } finally { globalThis.fetch = original }
})

test('migrated orders preserve atomic POST, idempotency and per-request context', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input)
    calls.push({ url, headers: new Headers(init?.headers), body: init?.body && JSON.parse(init.body), method: init?.method ?? 'GET' })
    return Response.json(init?.method === 'POST' ? [{ id: 'order', numero: 2 }] : [])
  }
  try {
    const repo = new SupabaseOrderRepository(publicSupabase)
    assert.deepEqual(await repo.request({ publicCode: 'menu', identification: '12345678', requestId: 'same-request', items: [{ itemId: 'item', quantity: 2 }] }), { id: 'order', number: 2 })
    assert.deepEqual(calls[0].body, { clienteCedula: '12345678', clienteNombre: null, solicitudId: 'same-request', solicitudItems: [{ productoServicioId: 'item', cantidad: 2 }] })
    assert.deepEqual(JSON.parse(calls[0].headers.get('x-order-context')), { code: 'menu', identification: '12345678', requestId: 'same-request' })
    await publicSupabase.from('Disenos').select('id')
    assert.equal(calls[1].headers.get('x-order-context'), null)
    assert.ok(calls.every(({ headers }) => headers.get('Authorization') === 'Bearer public-test-key'))
  } finally { globalThis.fetch = original }
})

test('renderer and URL contracts remain identical in editor and live app', async () => {
  for (const name of ['designDocument.ts', 'templateRenderer.ts', 'templateDocument.ts', 'designQrCode.ts', 'qrRedirect.ts', 'publicDesignSource.ts']) {
    assert.equal(await readFile(new URL(`../src/helpers/${name}`, import.meta.url), 'utf8'),
      await readFile(new URL(`../../design-app-pwaapp/src/helpers/${name}`, import.meta.url), 'utf8'), name)
  }
})

test('copy/share uses shared=app, QR uses shared=qr, and plain/unknown links stay DIRECT', () => {
  const url = 'https://live.luceloo.com/crispapas/menu01'
  assert.equal(withPublicDesignSource(url, 'app'), `${url}?shared=app`)
  assert.equal(withPublicDesignSource(url, 'qr'), `${url}?shared=qr`)
  assert.equal(withPublicDesignSource(`${url}?utm_campaign=menu&shared=true#top`, 'qr'), `${url}?utm_campaign=menu&shared=qr#top`)
  assert.equal(publicDesignSource('?shared=app'), 'APP')
  assert.equal(publicDesignSource('shared=qr'), 'QR')
  assert.equal(publicDesignSource('?shared=true'), 'APP', 'Previously distributed links remain recognized')
  for (const search of ['', '?shared=false', '?shared=evil', '?shared=QR', '?q=shared%3Dqr']) assert.equal(publicDesignSource(search), 'DIRECT')
})

test('metric events append source/id without reading or overwriting shared counters', async () => {
  const original = globalThis.fetch
  const calls = []
  let duplicate = false
  let unavailable = false
  let denied = false
  const id = '99999999-9999-4999-b999-999999999999'
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input)
    calls.push({ url, method: init?.method ?? 'GET', body: init?.body && JSON.parse(init.body), headers: new Headers(init?.headers) })
    if (url.pathname.endsWith('/Disenos')) return Response.json(unavailable ? [] : [{ id: 'design' }])
    assert.ok(url.pathname.endsWith('/EventosDisenos'))
    if (denied) return Response.json({ code: '42501', message: 'Denied' }, { status: 403 })
    if (duplicate) return Response.json({ code: '23505', message: 'duplicate key value violates unique constraint "EventosDisenos_pkey"' }, { status: 409 })
    return new Response(null, { status: 201 })
  }
  try {
    const repo = new SupabasePublicDesignRepository(publicSupabase)
    await repo.recordPublicEvent('menu', 'VIEW', 'QR', id)
    assert.deepEqual(calls.map(({ method }) => method), ['GET', 'POST'])
    assert.deepEqual(calls[1].body, { id, disenoId: 'design', tipo: 'VIEW', origen: 'QR' })
    assert.equal(calls[0].url.searchParams.get('estado'), 'eq.ACTIVE')
    await repo.recordPublicEvent('menu', 'SHARE', 'APP')
    assert.equal(calls.at(-1).body.origen, 'APP')
    await repo.recordPublicEvent('menu', 'VIEW')
    assert.equal(calls.at(-1).body.origen, 'DIRECT')
    duplicate = true
    await repo.recordPublicEvent('menu', 'VIEW', 'QR', id)
    denied = true
    await assert.rejects(repo.recordPublicEvent('menu', 'VIEW', 'QR', id))
    unavailable = true
    const count = calls.length
    await repo.recordPublicEvent('private', 'VIEW', 'APP')
    assert.equal(calls.length, count + 1, 'Unavailable designs cannot post events')
    assert.ok(calls.every(({ url, headers }) => !url.pathname.endsWith('/EstadisticasDisenos') && headers.get('Authorization') === 'Bearer public-test-key'))
  } finally { globalThis.fetch = original }
})

test('design mapper exposes independent source counts and defaults missing historic columns to zero', () => {
  const row = { id: 'design', negocioId: 'business', codigoPublico: 'menu', categoria: null,
    estadisticas: { visualizacionesTotal: 100, visualizacionesApp: '12', visualizacionesQR: 8, visualizacionesDirectas: 3 } }
  const stats = DesignMapper.toEntity(row).stats
  assert.deepEqual([stats.totalViews, stats.appViews, stats.qrViews, stats.directViews], [100, 12, 8, 3])
  assert.equal(DesignMapper.toEntity({ ...row, estadisticas: { visualizacionesTotal: 100 } }).stats.qrViews, 0)
})
