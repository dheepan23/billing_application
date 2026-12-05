import { db } from './db'
import { EMPTY_SHOP, type ShopDetails } from './types'

export async function getShopDetails(): Promise<ShopDetails> {
  const s = await db.settings.get('shop')
  return { ...EMPTY_SHOP, ...((s?.value as Partial<ShopDetails>) ?? {}) }
}
export const saveShopDetails = (v: ShopDetails) => db.settings.put({ key: 'shop', value: v })

/** Full backup / restore as JSON (dates are ISO strings, so it round-trips losslessly). */
export async function exportBackup() {
  return {
    app: 'crackers-shop-billing', version: 1, exportedAt: new Date().toISOString(),
    data: {
      products: await db.products.toArray(), customers: await db.customers.toArray(), bills: await db.bills.toArray(),
      stockMovements: await db.stockMovements.toArray(), settings: await db.settings.toArray(),
    },
  }
}
export async function restoreBackup(raw: unknown) {
  const b = raw as { app?: string; data?: Record<string, unknown[]> }
  if (b?.app !== 'crackers-shop-billing' || !b.data) throw new Error('This is not a backup file from this application.')
  const d = b.data
  await db.transaction('rw', [db.products, db.customers, db.bills, db.stockMovements, db.settings], async () => {
    await Promise.all([db.products.clear(), db.customers.clear(), db.bills.clear(), db.stockMovements.clear(), db.settings.clear()])
    await db.products.bulkAdd((d.products ?? []) as never[])
    await db.customers.bulkAdd((d.customers ?? []) as never[])
    await db.bills.bulkAdd((d.bills ?? []) as never[])
    await db.stockMovements.bulkAdd((d.stockMovements ?? []) as never[])
    await db.settings.bulkAdd((d.settings ?? []) as never[])
  })
}
