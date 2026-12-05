import { db } from '../db/db'
import { addMissingCatalogueItems, addProduct, seedCatalogueOnce, updateProduct } from '../db/productRepo'
import { exportBackup, restoreBackup } from '../db/settingsRepo'
import { catalogueProducts } from '../db/productRepo'

beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())) })

describe('database', () => {
  it('seeds the catalogue exactly once', async () => {
    expect(await seedCatalogueOnce()).toBe(true); expect(await db.products.count()).toBe(125)
    expect(await seedCatalogueOnce()).toBe(false); expect(await db.products.count()).toBe(125)
  })
  it('does not re-seed after the user removes data', async () => {
    await seedCatalogueOnce(); await db.products.clear(); await seedCatalogueOnce(); expect(await db.products.count()).toBe(0)
  })
  it('restores only missing catalogue items without touching edits', async () => {
    await seedCatalogueOnce()
    const p = (await db.products.where('sourceSerial').equals(1).first())!
    await updateProduct(p.id!, { currentStock: 40 }); await db.products.delete((await db.products.where('sourceSerial').equals(2).first())!.id!)
    expect(await addMissingCatalogueItems()).toBe(1)
    expect((await db.products.get(p.id!))!.currentStock).toBe(40)
  })
  it('backup round-trips', async () => {
    await addProduct({ ...catalogueProducts()[0], name: 'Backup me' })
    const b = JSON.parse(JSON.stringify(await exportBackup())); await db.products.clear()
    await restoreBackup(b); expect((await db.products.toArray())[0].name).toBe('Backup me')
  })
  it('rejects foreign backup files', async () => { await expect(restoreBackup({ hello: 1 })).rejects.toThrow() })
})
