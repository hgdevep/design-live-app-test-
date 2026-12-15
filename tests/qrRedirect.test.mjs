import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { Router } from '../src/ui/routers/Router.ts'
import { ResolveQrRedirect } from '../src/data/useCases/ResolveQrRedirect.ts'
import { SupabaseQrRedirectRepository } from '../src/data/repositories/supabase/SupabaseQrRedirectRepository.ts'

const code = '2612150918192001'
test('QR route is reserved and validates numeric codes independently of public design routes', () => {
  const router = new Router()
  assert.equal(router.qrCode(`/q/${code}`), code)
  assert.equal(router.qrCode(`/q/${code}/`), code)
  assert.equal(router.currentRoute(`/q/${code}`), null)
  for (const path of ['/q/menu', '/q/12', `/q/${code}/extra`, `/q/${code}%2F`, `/Q/${code}`]) assert.equal(router.qrCode(path), null)
})

test('public QR resolution uses anonymous RPC only and rejects invalid/unsafe/unavailable destinations', async () => {
  const calls = []
  let destination = 'https://live.luceloo.com/negocio/menu?shared=qr'
  let fail = false
  const client = createClient('https://qr.invalid', 'public-test-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (url, options) => {
      calls.push({ url: new URL(url), body: JSON.parse(options.body), headers: new Headers(options.headers) })
      return fail ? Response.json({ code: '42501', message: 'Denied' }, { status: 403 }) : Response.json(destination)
    } },
  })
  const useCase = new ResolveQrRedirect(new SupabaseQrRedirectRepository(client))
  assert.equal(await useCase.execute(code), destination)
  assert.equal(calls[0].url.pathname, '/rest/v1/rpc/resolverCodigoQR')
  assert.deepEqual(calls[0].body, { p_codigo: code })
  assert.equal(calls[0].headers.get('Authorization'), 'Bearer public-test-key')
  for (const value of ['javascript:alert(1)', 'https://user:pass@example.com', null]) {
    destination = value
    assert.equal(await useCase.execute(code), null)
  }
  destination = 'https://example.com/other'
  assert.equal(await useCase.execute(code), destination)
  const count = calls.length
  assert.equal(await useCase.execute('bad'), null)
  assert.equal(calls.length, count)
  fail = true
  await assert.rejects(useCase.execute(code), /consultar/)
})
