import type { Bill, Product } from '../db/types'
import { isLowStock } from './calculations'
import { sumINR } from './money'

export interface DashboardStats {
  activeProducts: number; totalStock: number; lowStockCount: number
  todaySales: number; todayBills: number; totalCustomers: number
  recentBills: Bill[]; lowStockProducts: Product[]
}

const sameLocalDay = (iso: string, now: Date) => new Date(iso).toDateString() === now.toDateString()

export function computeDashboardStats(products: Product[], bills: Bill[], customerCount: number, now = new Date()): DashboardStats {
  const active = products.filter(p => p.isActive)
  const today = bills.filter(b => sameLocalDay(b.createdAt, now))
  const low = active.filter(isLowStock)
  return {
    activeProducts: active.length,
    totalStock: active.reduce((s, p) => s + p.currentStock, 0),
    lowStockCount: low.length,
    todaySales: sumINR(today.map(b => b.total)),
    todayBills: today.length,
    totalCustomers: customerCount,
    recentBills: [...bills].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    lowStockProducts: [...low].sort((a, b) => a.currentStock - b.currentStock || a.name.localeCompare(b.name)),
  }
}
