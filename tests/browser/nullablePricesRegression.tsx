import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Item } from '../../src/data/entities/Item'
import type { Design } from '../../src/data/entities/Design'
import { OrderSheet } from '../../src/ui/pages/PublicDesignPage/OrderSheet'
import { buildDesignArtwork } from '../../src/helpers/designDocument'
import '../../src/index.css'

const item: Item = { id: 'unpriced', negocioId: 'business', categoriaId: 'general', tipo: 'PRODUCT',
  categoria: 'General', name: 'Sin precio', price: null, currency: 'USD',
  status: 'ACTIVE', createdAt: '', deletedAt: null, characteristics: [], images: [] }
const products = [item, { ...item, id: 'priced', name: 'Con precio', price: 5 }]
const design = { hasInventory: true, inventoryType: 'PRODUCTS', uniqueItemType: 'PRODUCT',
  document: { version: 1, width: 600, height: 300, background: '#FFFFFF', layers: [
    { id: 'name', type: 'text', x: 10, y: 10, width: 500, text: '{{product.name}}' },
    { id: 'price', type: 'text', x: 10, y: 50, text: '{{product.price}}' },
    { id: 'local', type: 'text', x: 10, y: 90, text: '{{product.priceLocal}}', hideIfEmpty: true },
  ] } } as Design
document.getElementById('artwork')!.innerHTML = buildDesignArtwork(design, {
  products: [item], exchangeRate: { currency: 'usd', amount: 939.55 },
})
export function Fixture() {
  const [quantities, setQuantities] = useState<Record<string, number>>({ unpriced: 4 })
  return <OrderSheet open publicCode="nullable-price-local-regression" products={products} quantities={quantities} onQuantities={setQuantities} onClose={() => {}}
    onCustomerLookup={async () => ({ exists: false })} onCustomerOrders={async () => []} onRequest={async () => { throw new Error('No remote requests allowed') }} />
}
createRoot(document.getElementById('fixture')!).render(<Fixture />)
const until = async (predicate: () => boolean) => {
  const deadline = Date.now() + 5000
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('Timeout')
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}
const checks: string[] = []
const check = (condition: unknown, message: string) => { if (!condition) throw new Error(message); checks.push(message) }
void (async () => {
  await until(() => Boolean(document.querySelector('[aria-label="Agregar uno de Sin precio"]')))
  const art = document.getElementById('artwork')!
  check(art.textContent?.includes('Sin precio') && !/\$0|Bs\.|\{\{|null/.test(art.textContent ?? ''), 'El arte conserva el artículo sin precio, cero, Bs. ni metatags')
  const add = document.querySelector<HTMLButtonElement>('[aria-label="Agregar uno de Sin precio"]')!
  check(add.disabled, 'No permite agregar al pedido un artículo sin precio')
  check(!document.querySelector('[role="dialog"]')?.textContent?.includes('$0'), 'El pedido no muestra un importe cero para el artículo sin precio')
  check(document.querySelector('[role="dialog"]')?.textContent?.includes('0 unidades'), 'Una selección antigua sin precio no cuenta como unidades gratuitas')
  document.querySelector<HTMLButtonElement>('[aria-label="Agregar uno de Con precio"]')!.click()
  await until(() => document.querySelector('[role="dialog"]')?.textContent?.includes('1 unidad') === true)
  check(true, 'Los artículos con precio siguen disponibles para pedidos')
  document.getElementById('results')!.textContent = `${checks.length}/${checks.length} correctos\n${checks.join('\n')}`
  document.getElementById('results')!.dataset.passed = 'true'
})().catch((error: unknown) => {
  document.getElementById('results')!.textContent = String(error)
  document.getElementById('results')!.dataset.passed = 'false'
})
