import Dexie, { type Table } from 'dexie'
import type { Bill, Customer, Product, Setting, StockMovement } from './types'

export class ShopDB extends Dexie {
  products!: Table<Product, number>
  customers!: Table<Customer, number>
  bills!: Table<Bill, number>
  stockMovements!: Table<StockMovement, number>
  settings!: Table<Setting, string>

  constructor(name = 'crackers-shop') {
    super(name)
    // Version 1. To change the schema later: add db.version(2).stores({...}).upgrade(tx => ...)
    // and keep this block untouched - Dexie migrates existing data automatically.
    this.version(1).stores({
      products: '++id, name, category, isActive, sourceSerial, needsReview, updatedAt',
      customers: '++id, name, phone',
      bills: '++id, billNo, customerId, createdAt',
      stockMovements: '++id, productId, createdAt',
      settings: 'key',
    })
  }
}

export const db = new ShopDB()
