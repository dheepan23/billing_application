import { db } from './db'
import type { Product, ProductInput } from './types'
import catalogue from '../data/catalogue.json'
import { planImport, type ImportPlan } from '../lib/importExport'

const now = () => new Date().toISOString()

/** Cd.No (sourceSerial) identifies a product when billing by code, so two products may not share one. */
async function assertCdNoFree(cdNo: number | null | undefined, ownId?: number) {
  if (cdNo == null) return
  const other = await db.products.where('sourceSerial').equals(cdNo).first()
  if (other && other.id !== ownId) throw new Error(`Cd.No ${cdNo} is already used by "${other.name}".`)
}

export async function addProduct(input: ProductInput): Promise<number> {
  const t = now()
  return db.transaction('rw', db.products, async () => {
    await assertCdNoFree(input.sourceSerial)
    return db.products.add({ ...input, createdAt: t, updatedAt: t })
  })
}
export async function updateProduct(id: number, changes: Partial<ProductInput>) {
  await db.transaction('rw', db.products, async () => {
    await assertCdNoFree(changes.sourceSerial, id)
    await db.products.update(id, { ...changes, updatedAt: now() })
  })
}
export const setProductActive = (id: number, isActive: boolean) => updateProduct(id, { isActive })

export async function applyImportPlan(plan: ImportPlan) {
  const t = now()
  await db.transaction('rw', db.products, async () => {
    await db.products.bulkAdd(plan.toAdd.map(p => ({ ...p, createdAt: t, updatedAt: t })))
    for (const u of plan.toUpdate) await db.products.update(u.id, { ...u.changes, updatedAt: t })
  })
}

export const DEFAULT_LOW_STOCK = 5

/** The original 2026 price list as ProductInput[] (stock starts at 0: the price list has no stock figures). */
export function catalogueProducts(threshold = DEFAULT_LOW_STOCK): ProductInput[] {
  return catalogue.map(c => ({ ...c, currentStock: 0, lowStockThreshold: threshold, isActive: true }))
}

/** One-time first-run seed. Guarded by a settings flag so deleted/edited data is never re-seeded. */
export async function seedCatalogueOnce(): Promise<boolean> {
  return db.transaction('rw', db.products, db.settings, async () => {
    if (await db.settings.get('catalogueSeeded')) return false
    if ((await db.products.count()) === 0) {
      const t = now()
      await db.products.bulkAdd(catalogueProducts().map(p => ({ ...p, createdAt: t, updatedAt: t })))
    }
    await db.settings.put({ key: 'catalogueSeeded', value: true })
    return true
  })
}

/** Adds only catalogue items that are missing (matched by serial / name+unit); never touches existing rows. */
export async function addMissingCatalogueItems(): Promise<number> {
  const plan = planImport(await db.products.toArray(), catalogueProducts())
  await applyImportPlan({ ...plan, toUpdate: [] })
  return plan.toAdd.length
}

export const productCode = (p: Pick<Product, 'id'>) => `P-${String(p.id).padStart(4, '0')}`
