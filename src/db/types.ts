export type ISODate = string

export interface Product {
  id?: number                 // auto-increment; shown as P-0001
  name: string
  category: string            // as printed, free text
  tamilName: string
  price: number               // INR per selling unit
  unit: string                // printed selling unit, stored as text ("BOX", "1 Pkt", "50 BOX" ...)
  currentStock: number
  lowStockThreshold: number
  isActive: boolean
  sourceSerial: number | null // serial number in the 2026 price list
  sourcePage: number | null
  needsReview: boolean        // flagged for manual verification
  reviewNote: string
  createdAt: ISODate
  updatedAt: ISODate
}
export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>

export interface Customer {
  id?: number; name: string; phone: string; city?: string; address: string; notes: string
  createdAt: ISODate; updatedAt: ISODate
}

export interface BillItem {
  productId: number; name: string; unit: string; price: number; quantity: number; amount: number
}
export interface Bill {
  id?: number; billNo: string; customerId: number | null; customerName: string; customerPhone: string; customerCity?: string
  customerAddress?: string    // printed on the estimate
  introducer?: string         // INTERNAL ONLY: who referred/brought the customer. Shown in the app, never printed (see BillView).
  previousCustomers?: { name: string; phone: string; city: string; address?: string; replacedAt: ISODate }[]  // set when a bill is re-assigned
  items: BillItem[]; subtotal: number; discountPercent?: number; discount: number; total: number; createdAt: ISODate
}

export interface StockMovement {
  id?: number; productId: number; change: number; reason: string; createdAt: ISODate
}

export interface Setting { key: string; value: unknown }

export interface ShopDetails {
  name: string; address: string; phone: string; email: string; gstin: string; licenceNo: string
}
export const EMPTY_SHOP: ShopDetails = { name: '', address: '', phone: '', email: '', gstin: '', licenceNo: '' }
