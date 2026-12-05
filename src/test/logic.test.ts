import { billTotals, lineAmount, isLowStock } from '../lib/calculations'
import { validateProduct } from '../lib/validation'
import { parseProductRows, planImport, toCsv, productsToRows } from '../lib/importExport'
import { computeDashboardStats } from '../lib/dashboardStats'
import type { Bill, Product } from '../db/types'
import { catalogueProducts } from '../db/productRepo'

const P = (o: Partial<Product> = {}): Product => ({ id: 1, name: 'X', category: 'C', tamilName: '', price: 10, unit: 'BOX', currentStock: 10, lowStockThreshold: 5,
  isActive: true, sourceSerial: null, sourcePage: null, needsReview: false, reviewNote: '', createdAt: '', updatedAt: '', ...o })

describe('calculations', () => {
  it('avoids floating point drift', () => { expect(lineAmount(0.1, 3)).toBe(0.3); expect(billTotals([{ price: 19.99, quantity: 3 }]).total).toBe(59.97) })
  it('clamps discount to the subtotal', () => expect(billTotals([{ price: 100, quantity: 1 }], 500)).toEqual({ subtotal: 100, discount: 100, total: 0 }))
  it('applies a percentage discount', () => expect(billTotals([{ price: 250, quantity: 1 }], 12.5)).toEqual({ subtotal: 250, discount: 31.25, total: 218.75 }))
  it('flags low stock at or below threshold', () => { expect(isLowStock(P({ currentStock: 5 }))).toBe(true); expect(isLowStock(P({ currentStock: 6 }))).toBe(false) })
})

describe('validation', () => {
  it('accepts a valid product', () => expect(validateProduct(P())).toEqual({}))
  it('rejects bad values', () => {
    const e = validateProduct(P({ name: ' ', price: -1, currentStock: 1.5, unit: '' }))
    expect(Object.keys(e).sort()).toEqual(['currentStock', 'name', 'price', 'unit'])
  })
})

describe('import', () => {
  it('maps the prepared Excel headers and keeps units verbatim', () => {
    const [r] = parseProductRows([{ 'Serial No.': 101, 'Category (as printed)': 'FANCY ITEMS', 'Product Name (as printed)': 'Onion Cracker Pop Pop', 'Rate (INR)': 640, 'PER / Selling Unit (as printed)': '50 BOX' }])
    expect(r.errors).toEqual([]); expect(r.product).toMatchObject({ unit: '50 BOX', price: 640, sourceSerial: 101, currentStock: 0 })
  })
  it('reports invalid rows with row numbers', () => expect(parseProductRows([{ 'Product Name': 'A', Rate: 'abc' }])[0].errors.length).toBeGreaterThan(0))
  it('updates price but never stock on re-import', () => {
    const inc = parseProductRows([{ Name: 'X', Category: 'C', Rate: 12, Unit: 'BOX' }])[0].product!
    const plan = planImport([P()], [inc])
    expect(plan.toUpdate).toEqual([{ id: 1, changes: { price: 12 } }]); expect(plan.toAdd).toEqual([])
  })
  it('exports CSV with escaping', () => expect(toCsv(productsToRows([P({ name: 'A, "B"' })]))).toContain('"A, ""B"""'))
})

describe('dashboard stats', () => {
  const now = new Date('2026-11-15T12:00:00')
  const bill = (id: number, iso: string, total: number): Bill => ({ id, billNo: `B${id}`, customerId: null, customerName: '', customerPhone: '', items: [], subtotal: total, discount: 0, total, createdAt: iso })
  it('counts only active products and today\'s bills', () => {
    const s = computeDashboardStats([P({ id: 1 }), P({ id: 2, currentStock: 0 }), P({ id: 3, isActive: false, currentStock: 0 })],
      [bill(1, '2026-11-15T09:00:00', 100), bill(2, '2026-11-14T09:00:00', 50)], 4, now)
    expect(s).toMatchObject({ activeProducts: 2, totalStock: 10, lowStockCount: 1, todaySales: 100, todayBills: 1, totalCustomers: 4 })
  })
})

describe('original catalogue', () => {
  const c = catalogueProducts()
  it('has 122 numbered products + 3 combos', () => { expect(c.filter(p => p.sourceSerial).length).toBe(122); expect(c.length).toBe(125) })
  it('serials are 1..122', () => expect(c.filter(p => p.sourceSerial).map(p => p.sourceSerial)).toEqual(Array.from({ length: 122 }, (_, i) => i + 1)))
  it('keeps Chakakar Big 25 and 10 separate with their prices', () => {
    const a = c.find(p => p.sourceSerial === 9)!, b = c.find(p => p.sourceSerial === 10)!
    expect([a.price, b.price]).toEqual([210, 96]); expect(a.name).not.toBe(b.name)
  })
  it('preserves and flags the "50 BOX" unit', () => { const p = c.find(p => p.sourceSerial === 101)!; expect(p).toMatchObject({ unit: '50 BOX', needsReview: true, price: 640 }) })
  it('has the three combo packs as independent products', () =>
    expect(c.filter(p => p.category === 'COMBO PACKS').map(p => p.price)).toEqual([2000, 3000, 5000]))
  it('has Tamil names for every numbered product', () => expect(c.filter(p => p.sourceSerial && !p.tamilName)).toEqual([]))
  it('starts with zero stock (price list has no stock data)', () => expect(c.every(p => p.currentStock === 0)).toBe(true))
})

describe('sumINR', () => {
  it('adds bill totals without floating-point drift', async () => {
    const { sumINR } = await import('../lib/money')
    expect(sumINR([0.1, 0.2])).toBe(0.3)
    expect(sumINR([59.97, 225, 41.4])).toBe(326.37)
    expect(sumINR([])).toBe(0)
  })
})

describe('Cd.No in import/export', () => {
  it('exports the "Cd.No" header and imports Cd.No, S.No and Serial No. columns', async () => {
    const { EXPORT_HEADERS, parseProductRows } = await import('../lib/importExport')
    expect(EXPORT_HEADERS[1]).toBe('Cd.No')
    const base = { Category: 'A', 'Product Name': 'X', Rate: 10, Unit: 'BOX' }
    for (const h of ['Cd.No', 'S.No', 'Serial No.']) expect(parseProductRows([{ ...base, [h]: 7 }])[0].product?.sourceSerial).toBe(7)
  })
})
