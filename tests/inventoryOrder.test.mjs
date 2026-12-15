import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCategoryInventory, configureTemplateInventory } from '../src/helpers/templatePublication.ts'
import { renderTemplateDocument } from '../src/helpers/templateRenderer.ts'

test('live respects saved order in mixed lists and category groups, rather than regrouping by item type', () => {
  const items = [
    { id: 's2', type: 'SERVICIO', name: 'Entrega rápida', category: 'Entrega' },
    { id: 'p2', type: 'PRODUCTO', name: 'Perro especial', category: 'Perros' },
    { id: 's1', type: 'SERVICIO', name: 'Entrega normal', category: 'Entrega' },
    { id: 'p1', type: 'PRODUCTO', name: 'Hamburguesa doble', category: 'Hamburguesas' },
  ].map((item) => ({ ...item, price: null, currency: 'USD', images: [], characteristics: [] }))
  const config = { hasInventory: true, inventoryType: 'BOTH', uniqueItemType: null }
  const data = applyCategoryInventory({}, items, config)
  for (const value of [data, configureTemplateInventory(structuredClone(data), config)]) {
    assert.deepEqual(value.inventory.inventoryList.map((item) => item.id), ['s2', 'p2', 's1', 'p1'])
    assert.deepEqual(value.product.productWithCategories.map((group) => group.name), ['Perros', 'Hamburguesas'])
    assert.deepEqual(value.service.serviceWithCategories[0].products.map((item) => item.id), ['s2', 's1'])
  }
  const document = { version: 1, width: 600, height: 1000, background: '#fff', layers: [
    { id: 'list', type: 'list', x: 0, y: 0, width: 600, height: 'auto', source: 'inventory.inventoryList', children: [
      { id: 'name', type: 'text', x: 0, y: 0, width: 600, text: '{{item.name}}' },
    ] },
  ] }
  const svg = renderTemplateDocument(document, data)
  const positions = items.map((item) => svg.indexOf(item.name))
  assert.ok(positions.every((value, index) => value >= 0 && (!index || value > positions[index - 1])))
  for (const source of ['service.serviceWithCategories', 'inventory.inventoryWithCategories']) {
    const grouped = renderTemplateDocument({ ...document, layers: [
      { id: 'categories', type: 'list', x: 0, y: 0, width: 600, height: 'auto', source, children: [
        { id: 'heading', type: 'text', x: 0, y: 0, width: 600, text: '{{category.name}}' },
        { id: 'rows', type: 'list', x: 0, y: 40, width: 600, height: 'auto', source: 'item.products', children: [
          { id: 'name', type: 'text', x: 0, y: 0, width: 600, text: '{{item.name}}' },
        ] },
      ] },
    ] }, data)
    assert.doesNotMatch(grouped, /\{\{/)
    assert.ok(grouped.indexOf('Entrega rápida') < grouped.indexOf('Entrega normal'))
    if (source.startsWith('inventory.')) assert.ok(grouped.indexOf('Perro especial') < grouped.indexOf('Hamburguesa doble'))
  }
})
