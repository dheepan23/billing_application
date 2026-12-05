import type { ProductInput } from '../db/types'

export type FieldErrors = Partial<Record<keyof ProductInput, string>>

export function validateProduct(p: Pick<ProductInput, 'name' | 'category' | 'price' | 'unit' | 'currentStock' | 'lowStockThreshold'> & { sourceSerial?: number | null }): FieldErrors {
  const e: FieldErrors = {}
  if (p.sourceSerial != null && (!Number.isInteger(p.sourceSerial) || p.sourceSerial < 1)) e.sourceSerial = 'Cd.No must be a whole number, 1 or more (or leave it blank)'
  if (!p.name.trim()) e.name = 'Name is required'
  if (!p.category.trim()) e.category = 'Category is required'
  if (!p.unit.trim()) e.unit = 'Selling unit is required'
  if (!Number.isFinite(p.price) || p.price < 0) e.price = 'Enter a valid price (0 or more)'
  if (!Number.isInteger(p.currentStock) || p.currentStock < 0) e.currentStock = 'Stock must be a whole number, 0 or more'
  if (!Number.isInteger(p.lowStockThreshold) || p.lowStockThreshold < 0) e.lowStockThreshold = 'Threshold must be a whole number, 0 or more'
  return e
}
