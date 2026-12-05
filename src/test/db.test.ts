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

describe('Cd.No uniqueness', () => {
  it('blocks a second product with the same Cd.No, allows re-saving its own', async () => {
    await seedCatalogueOnce()
    await expect(addProduct({ ...catalogueProducts()[0], name: 'Copy', sourceSerial: 1 })).rejects.toThrow(/Cd.No 1 is already used/)
    const p = (await db.products.where('sourceSerial').equals(1).first())!
    await expect(updateProduct(p.id!, { sourceSerial: 1, price: 25 })).resolves.toBeUndefined()
    const other = (await db.products.where('sourceSerial').equals(2).first())!
    await expect(updateProduct(other.id!, { sourceSerial: 1 })).rejects.toThrow()
    expect(await addProduct({ ...catalogueProducts()[0], name: 'New', sourceSerial: 500 })).toBeGreaterThan(0)
    expect(await addProduct({ ...catalogueProducts()[0], name: 'No code', sourceSerial: null })).toBeGreaterThan(0)
  })
})
