import type { Product } from '../db/types'

/** Active products matching Cd.No (exact), English or Tamil name; names starting with the text come first. */
export function searchProducts(products: Product[], text: string, limit = 8): Product[] {
  const q = text.trim().toLowerCase()
  if (!q) return []
  const serial = /^\d+$/.test(q) ? Number(q) : null   // typing a number also matches the product's Cd.No
  const hits = products.filter(p => p.isActive && ((serial !== null && p.sourceSerial === serial) || p.name.toLowerCase().includes(q) || p.tamilName.includes(text.trim())))
  const rank = (p: Product) => (serial !== null && p.sourceSerial === serial ? 0 : p.name.toLowerCase().startsWith(q) ? 1 : 2)
  return hits.sort((a, b) => rank(a) - rank(b) || (a.sourceSerial ?? 1e6) - (b.sourceSerial ?? 1e6)).slice(0, limit)
}
