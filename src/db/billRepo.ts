import { db } from './db'
import type { Bill, BillItem } from './types'
import { billTotals, lineAmount } from '../lib/calculations'

export interface BillDraftLine { productId: number; name: string; unit: string; price: number; quantity: number }
export interface BillDraft { customerName: string; customerPhone: string; customerCity: string; lines: BillDraftLine[]; discountPercent: number }

export const formatBillNo = (n: number) => `B-${String(n).padStart(4, '0')}`

async function upsertCustomer(name: string, phone: string, city: string, now: string): Promise<number | null> {
  if (!name) return null
  const found = (await db.customers.where('name').equals(name).toArray()).find(c => c.phone === phone)
  if (found) { if (city && found.city !== city) await db.customers.update(found.id!, { city, updatedAt: now }); return found.id! }
  return db.customers.add({ name, phone, city, address: '', notes: '', createdAt: now, updatedAt: now })
}

/** Saves the bill, numbers it, and deducts stock (never below 0, since stock may not have been entered yet). */
export async function saveBill(d: BillDraft): Promise<Bill> {
  if (d.lines.length === 0) throw new Error('Add at least one item.')
  for (const l of d.lines) {
    if (!Number.isInteger(l.quantity) || l.quantity < 1) throw new Error(`Quantity for "${l.name}" must be a whole number, 1 or more.`)
    if (!Number.isFinite(l.price) || l.price < 0) throw new Error(`Rate for "${l.name}" is invalid.`)
  }
  if (!Number.isFinite(d.discountPercent) || d.discountPercent < 0 || d.discountPercent > 100) throw new Error('Discount must be between 0% and 100%.')
  const t = billTotals(d.lines, d.discountPercent)
  const items: BillItem[] = d.lines.map(l => ({ ...l, amount: lineAmount(l.price, l.quantity) }))

  return db.transaction('rw', [db.bills, db.products, db.stockMovements, db.settings, db.customers], async () => {
    const seq = ((await db.settings.get('billSeq'))?.value as number | undefined ?? 0) + 1
    await db.settings.put({ key: 'billSeq', value: seq })
    const now = new Date().toISOString()
    const name = d.customerName.trim(), phone = d.customerPhone.trim()

    const customerId = await upsertCustomer(name, phone, d.customerCity.trim(), now)
    const bill: Bill = { billNo: formatBillNo(seq), customerId, customerName: name, customerPhone: phone, customerCity: d.customerCity.trim(), items,
      subtotal: t.subtotal, discountPercent: d.discountPercent, discount: t.discount, total: t.total, createdAt: now }
    bill.id = await db.bills.add(bill)

    for (const it of items) {
      const p = await db.products.get(it.productId)
      if (!p) continue
      const deducted = Math.min(p.currentStock, it.quantity)
      if (deducted > 0) {
        await db.products.update(p.id!, { currentStock: p.currentStock - deducted, updatedAt: now })
        await db.stockMovements.add({ productId: p.id!, change: -deducted, reason: `Sale ${bill.billNo}`, createdAt: now })
      }
    }
    return bill
  })
}

/** Re-assigns a saved estimate to another customer (e.g. the first customer cancelled).
 *  Items, totals, est no and stock are untouched; the previous customer is kept in the bill's history. */
export async function replaceBillCustomer(id: number, c: { name: string; phone: string; city: string }): Promise<Bill> {
  const name = c.name.trim()
  if (!name) throw new Error('Enter the new customer name.')
  return db.transaction('rw', [db.bills, db.customers], async () => {
    const bill = await db.bills.get(id)
    if (!bill) throw new Error('Estimate not found.')
    const now = new Date().toISOString(), phone = c.phone.trim(), city = c.city.trim()
    const customerId = await upsertCustomer(name, phone, city, now)
    const updated: Bill = { ...bill, customerId, customerName: name, customerPhone: phone, customerCity: city,
      previousCustomers: [...(bill.previousCustomers ?? []), { name: bill.customerName, phone: bill.customerPhone, city: bill.customerCity ?? '', replacedAt: now }] }
    await db.bills.put(updated)
    return updated
  })
}
