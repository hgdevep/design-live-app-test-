import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCategoryInventory } from '../src/helpers/templatePublication.ts'
import { expandTemplateLayers, resolveTemplateString } from '../src/helpers/templateDocument.ts'
import { renderTemplateDocument } from '../src/helpers/templateRenderer.ts'
import { formatBolivarEquivalent } from '../src/helpers/exchangeRate.ts'
import { calculateOrderTotals } from '../src/helpers/orders.ts'
import { ItemMapper } from '../src/data/mappers/supabase/ItemMapper.ts'

test('live artwork and aliases leave null prices empty, without losing the item', () => {
  const rate = { currency: 'usd', amount: 939.55 }
  const config = { hasInventory: true, inventoryType: 'BOTH', uniqueItemType: null }
  const item = { id: 'no-price', type: 'PRODUCTO', category: 'General', name: 'Sin importe',
    price: null, currency: 'USD', characteristics: [], images: [], order: 0 }
  const data = applyCategoryInventory({}, [item, { ...item, type: 'SERVICIO' }], config, rate)
  for (const row of data.inventory.inventoryList) {
    assert.equal(row.price, '')
    assert.equal(row.priceLocal, '')
  }
  const layers = [
    { id: 'price', type: 'text', x: 0, y: 0, text: '{{product.price}}', hideIfEmpty: true },
    { id: 'local', type: 'text', x: 0, y: 40, text: '{{product.priceLocal}}', hideIfEmpty: true },
  ]
  const raw = { product: { price: null, priceLocal: 'Stale local price' } }
  assert.deepEqual(expandTemplateLayers(layers, raw), [])
  const svg = renderTemplateDocument({ version: 1, width: 600, height: 800, background: '#FFFFFF', layers }, raw)
  assert.doesNotMatch(svg, /\{\{|Stale local price|\$0|Bs\.|>null</)
  assert.equal(resolveTemplateString('{{item.price}}', { 'item.price': null }), '')
  assert.equal(formatBolivarEquivalent(null, 'USD', rate), null)
  assert.equal(ItemMapper.toEntity({ id: 'item', precio: null }).price, null)
  assert.deepEqual(calculateOrderTotals([{ id: 'unpriced', price: null, currency: 'USD' }], { unpriced: 3 }), {})
})
