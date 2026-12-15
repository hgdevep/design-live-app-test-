import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../../src/App'
import '../../src/index.css'

const results = document.getElementById('results')!
const ledger = 'qr-redirect-local-test'
const checks: string[] = []
const check = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message)
  checks.push(message)
}
async function until(condition: () => boolean) {
  const start = performance.now()
  while (!condition()) {
    if (performance.now() - start > 8000) throw new Error('Espera agotada')
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
}

async function run() {
  if (new URLSearchParams(location.search).get('arrived') === '1') {
    const previous = JSON.parse(sessionStorage.getItem(ledger) ?? '[]') as string[]
    if (previous.length !== 4) throw new Error('No se completó el flujo antes de redirigir')
    results.textContent = `PASS ${previous.length + 1}\n${[...previous, 'La ruta /q/código redirige al enlace externo resuelto'].join('\n')}`
    results.dataset.passed = 'true'
    sessionStorage.removeItem(ledger)
    return
  }
  let calls = 0
  let fail = false
  let destination: string | null = null
  // No remote requests or writes: only a local mock of the anonymous resolver.
  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    if (!url.pathname.endsWith('/rpc/resolverCodigoQR')) throw new Error(`Petición inesperada: ${url.pathname}`)
    calls++
    check(JSON.parse(String(options?.body)).p_codigo === '2612150918192001', 'El resolver recibe solamente el código QR')
    checks.pop() // Repeated requests in StrictMode are not separate assertions.
    return fail ? Response.json({ code: '42501', message: 'Prueba local' }, { status: 403 }) : Response.json(destination)
  }
  const route = (path: string) => { history.replaceState(null, '', path); window.dispatchEvent(new PopStateEvent('popstate')) }
  route('/q/2612150918192001')
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
  await until(() => document.body.textContent!.includes('QR no disponible'))
  check(calls > 0, 'Un QR eliminado o inexistente muestra estado no disponible, sin cargar diseños ni métricas')
  const previousCalls = calls
  route('/q/invalido')
  await until(() => document.body.textContent!.includes('QR no disponible'))
  check(calls === previousCalls, 'Un código inválido no consulta la API')
  fail = true
  route('/q/2612150918192001')
  await until(() => document.body.textContent!.includes('No se pudo abrir el QR'))
  check(true, 'Los errores de consulta muestran un estado distinto con reintento')
  destination = `${location.origin}/tests/browser/qrRedirect.html?arrived=1`
  fail = false
  check(true, 'El reintento conserva el código y solo vuelve a consultar el resolver')
  sessionStorage.setItem(ledger, JSON.stringify(checks))
  ;[...document.querySelectorAll('button')].find((button) => button.textContent === 'Reintentar')!.click()
}
void run().catch((cause: unknown) => {
  results.textContent = `FAIL\n${checks.join('\n')}\n${cause instanceof Error ? cause.stack : String(cause)}`
  results.dataset.passed = 'false'
})
