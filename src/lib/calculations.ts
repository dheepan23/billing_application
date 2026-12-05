import { fromPaise, toPaise } from './money'

/** Amount for one bill line: price per printed selling unit x number of units. */
export function lineAmount(price: number, quantity: number): number {
  return fromPaise(toPaise(price) * quantity)
}

/** Discount is always a percentage of the subtotal (clamped to 0-100). */
export function billTotals(lines: { price: number; quantity: number }[], discountPercent = 0) {
  const subtotalP = lines.reduce((s, l) => s + toPaise(l.price) * l.quantity, 0)
  const pct = Number.isFinite(discountPercent) ? Math.min(Math.max(discountPercent, 0), 100) : 0
  const discountP = Math.round((subtotalP * pct) / 100)
  return { subtotal: fromPaise(subtotalP), discount: fromPaise(discountP), total: fromPaise(subtotalP - discountP) }
}

export const isLowStock = (p: { currentStock: number; lowStockThreshold: number }) => p.currentStock <= p.lowStockThreshold
