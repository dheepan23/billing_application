import { db } from '../db/db'
import { replaceBillCustomer, saveBill } from '../db/billRepo'
import { seedCatalogueOnce } from '../db/productRepo'
import { searchProducts } from '../lib/search'

beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())); await seedCatalogueOnce(); ids = (await db.products.orderBy('id').limit(3).toArray()).map(p => p.id!) })
let ids: number[] = []
const line = (i: number, quantity: number, price = 10) => ({ productId: ids[i - 1], name: 'Item', unit: 'BOX', price, quantity })

describe('saveBill', () => {
  it('numbers bills sequentially and computes totals', async () => {
    const a = await saveBill({ customerName: '', customerPhone: '', customerCity: '', lines: [line(1, 3, 19.99)], discountPercent: 0 })
    const b = await saveBill({ customerName: 'Ravi', customerPhone: '999', customerCity: 'Madurai', lines: [line(1, 2, 100), line(2, 1, 50)], discountPercent: 10 })
    expect([a.billNo, b.billNo]).toEqual(['B-0001', 'B-0002'])
    expect(a.total).toBe(59.97)
    expect(b).toMatchObject({ subtotal: 250, discount: 25, total: 225 })
    expect(await db.customers.count()).toBe(1)
  })
  it('works with zero stock and deducts only what is available', async () => {
    await db.products.update(ids[0], { currentStock: 4 })
    await saveBill({ customerName: '', customerPhone: '', customerCity: '', lines: [line(1, 6), line(2, 1)], discountPercent: 0 })
    expect((await db.products.get(ids[0]))!.currentStock).toBe(0)
    expect((await db.products.get(ids[1]))!.currentStock).toBe(0)
    expect((await db.stockMovements.toArray()).map(m => m.change)).toEqual([-4])
  })
  it('rejects empty bills and bad quantities', async () => {
    await expect(saveBill({ customerName: '', customerPhone: '', customerCity: '', lines: [], discountPercent: 0 })).rejects.toThrow()
    await expect(saveBill({ customerName: '', customerPhone: '', customerCity: '', lines: [line(1, 1.5)], discountPercent: 0 })).rejects.toThrow()
    expect(await db.bills.count()).toBe(0)
  })
  it('reuses the same customer', async () => {
    for (let i = 0; i < 2; i++) await saveBill({ customerName: 'Ravi', customerPhone: '999', customerCity: 'Madurai', lines: [line(1, 1)], discountPercent: 0 })
    expect(await db.customers.count()).toBe(1)
  })
})

describe('searchProducts', () => {
  it('finds by English and Tamil name, active only, prefix first', async () => {
    const all = await db.products.toArray()
    expect(searchProducts(all, 'lakshmi').length).toBeGreaterThan(2)
    expect(searchProducts(all, 'குருவி')[0].name).toContain('Kuruvi')
    expect(searchProducts(all, 'sparklers')[0].name.toLowerCase()).not.toBe('')
    await db.products.update(all[0].id!, { isActive: false })
    expect(searchProducts(await db.products.toArray(), 'kuruvi')).toEqual([])
    expect(searchProducts(all, '  ')).toEqual([])
  })
})

describe('search by S.No', () => {
  it('exact serial comes first', async () => {
    const all = await db.products.toArray()
    expect(searchProducts(all, '9')[0].sourceSerial).toBe(9)
    expect(searchProducts(all, '122')[0].sourceSerial).toBe(122)
  })
})

describe('city and replace customer', () => {
  it('stores the city on the bill and the customer', async () => {
    const b = await saveBill({ customerName: 'Ravi', customerPhone: '999', customerCity: 'Madurai', lines: [line(1, 1)], discountPercent: 0 })
    expect(b.customerCity).toBe('Madurai'); expect((await db.customers.toArray())[0].city).toBe('Madurai')
  })
  it('replaces the customer but keeps items, totals, est no and stock', async () => {
    await db.products.update(ids[0], { currentStock: 10 })
    const b = await saveBill({ customerName: 'Ravi', customerPhone: '999', customerCity: 'Madurai', lines: [line(1, 3, 100)], discountPercent: 10 })
    const r = await replaceBillCustomer(b.id!, { name: ' Kumar ', phone: '888', city: 'Sivakasi' })
    expect(r).toMatchObject({ billNo: b.billNo, total: 270, customerName: 'Kumar', customerCity: 'Sivakasi', items: b.items })
    expect(r.previousCustomers).toEqual([expect.objectContaining({ name: 'Ravi', city: 'Madurai', phone: '999' })])
    expect((await db.products.get(ids[0]))!.currentStock).toBe(7)       // not restored, not deducted again
    expect(await db.bills.count()).toBe(1); expect(await db.customers.count()).toBe(2)
  })
  it('requires a name', async () => {
    const b = await saveBill({ customerName: '', customerPhone: '', customerCity: '', lines: [line(1, 1)], discountPercent: 0 })
    await expect(replaceBillCustomer(b.id!, { name: ' ', phone: '', city: '' })).rejects.toThrow()
  })
})

describe('address and introducer', () => {
  it('stores both (trimmed) on the estimate and the address on the customer', async () => {
    const b = await saveBill({ customerName: 'Ravi', customerPhone: '999', customerCity: 'Madurai', customerAddress: ' 12, Car St ', introducer: ' Murugan ', lines: [line(1, 1)], discountPercent: 0 })
    expect(b).toMatchObject({ customerAddress: '12, Car St', introducer: 'Murugan' })
    expect((await db.customers.toArray())[0].address).toBe('12, Car St')
  })
  it('works without them (older callers / walk-in)', async () => {
    const b = await saveBill({ customerName: '', customerPhone: '', customerCity: '', lines: [line(1, 1)], discountPercent: 0 })
    expect(b).toMatchObject({ customerAddress: '', introducer: '' })
  })
  it('replace customer swaps the printed address and keeps the introducer', async () => {
    const b = await saveBill({ customerName: 'Ravi', customerPhone: '999', customerCity: 'Madurai', customerAddress: 'Old St', introducer: 'Murugan', lines: [line(1, 1)], discountPercent: 0 })
    const r = await replaceBillCustomer(b.id!, { name: 'Kumar', phone: '', city: '' })
    expect(r).toMatchObject({ customerAddress: '', introducer: 'Murugan' })
    expect(r.previousCustomers![0]).toMatchObject({ name: 'Ravi', address: 'Old St' })
  })
})
