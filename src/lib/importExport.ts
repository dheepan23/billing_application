import type { Product, ProductInput } from '../db/types'
import { validateProduct } from './validation'

/** Header aliases (lower-case, punctuation-free) -> field. Covers the prepared Excel and our own export. */
const ALIASES: Record<string, string> = {
  cdno: 'sourceSerial', cd: 'sourceSerial', code: 'sourceSerial', codeno: 'sourceSerial',
  serialno: 'sourceSerial', serial: 'sourceSerial', sno: 'sourceSerial',   // older files / supplier sheets
  category: 'category', categoryasprinted: 'category',
  productname: 'name', productnameasprinted: 'name', name: 'name',
  tamilname: 'tamilName',
  rateinr: 'price', rate: 'price', price: 'price', sellingprice: 'price',
  perunit: 'unit', persellingunit: 'unit', persellingunitasprinted: 'unit', unit: 'unit', sellingunit: 'unit',
  currentstock: 'currentStock', stock: 'currentStock',
  lowstockthreshold: 'lowStockThreshold',
  active: 'isActive', status: 'isActive',
  pdfpage: 'sourcePage', reviewnotes: 'reviewNote', reviewnote: 'reviewNote', needsreview: 'needsReview',
}
const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, '')
const str = (v: unknown) => (v == null ? '' : String(v).trim())
const num = (v: unknown) => (str(v) === '' ? NaN : Number(String(v).replace(/[₹,\s]/g, '')))
const bool = (v: unknown, dflt: boolean) => {
  const s = str(v).toLowerCase()
  if (['true', 'yes', 'active', '1'].includes(s)) return true
  if (['false', 'no', 'inactive', '0'].includes(s)) return false
  return dflt
}

export interface ParsedRow { row: number; product?: ProductInput; errors: string[] }

export function parseProductRows(rows: Record<string, unknown>[], defaultThreshold = 5): ParsedRow[] {
  return rows.map((raw, i) => {
    const r: Record<string, unknown> = {}
    for (const [h, v] of Object.entries(raw)) { const f = ALIASES[norm(h)] ?? ALIASES[h]; if (f) r[f] = v }
    const stock = str(r.currentStock) === '' ? 0 : num(r.currentStock)
    const thr = str(r.lowStockThreshold) === '' ? defaultThreshold : num(r.lowStockThreshold)
    const serial = num(r.sourceSerial), page = num(r.sourcePage)
    const p: ProductInput = {
      name: str(r.name), category: str(r.category), tamilName: str(r.tamilName), price: num(r.price),
      unit: str(r.unit), currentStock: stock, lowStockThreshold: thr, isActive: bool(r.isActive, true),
      sourceSerial: Number.isFinite(serial) ? serial : null, sourcePage: Number.isFinite(page) ? page : null,
      needsReview: bool(r.needsReview, false), reviewNote: str(r.reviewNote),
    }
    const errors = Object.values(validateProduct(p))
    return { row: i + 2, product: errors.length ? undefined : p, errors }
  })
}

export interface ImportPlan { toAdd: ProductInput[]; toUpdate: { id: number; changes: Partial<ProductInput> }[]; unchanged: number }

/** Match by price-list serial first, then by exact name + unit. Never overwrites stock. */
export function planImport(existing: Product[], incoming: ProductInput[]): ImportPlan {
  const bySerial = new Map(existing.filter(p => p.sourceSerial != null).map(p => [p.sourceSerial!, p]))
  const byKey = new Map(existing.map(p => [`${p.name}|${p.unit}`, p]))
  const plan: ImportPlan = { toAdd: [], toUpdate: [], unchanged: 0 }
  for (const inc of incoming) {
    const m = (inc.sourceSerial != null ? bySerial.get(inc.sourceSerial) : undefined) ?? byKey.get(`${inc.name}|${inc.unit}`)
    if (!m) { plan.toAdd.push(inc); continue }
    const changes: Partial<ProductInput> = {}
    for (const k of ['name', 'category', 'tamilName', 'price', 'unit'] as const) if (inc[k] !== m[k] && (k !== 'tamilName' || inc.tamilName)) (changes as Record<string, unknown>)[k] = inc[k]
    Object.keys(changes).length ? plan.toUpdate.push({ id: m.id!, changes }) : plan.unchanged++
  }
  return plan
}

export const EXPORT_HEADERS = ['Product ID', 'Cd.No', 'Product Name', 'Tamil Name', 'Category', 'Selling Price', 'Selling Unit', 'Current Stock', 'Low Stock Threshold', 'Status', 'Needs Review', 'Review Notes']

export function productsToRows(products: Product[]): (string | number)[][] {
  return products.map(p => [`P-${String(p.id).padStart(4, '0')}`, p.sourceSerial ?? '', p.name, p.tamilName, p.category, p.price, p.unit,
    p.currentStock, p.lowStockThreshold, p.isActive ? 'Active' : 'Inactive', p.needsReview ? 'Yes' : 'No', p.reviewNote])
}

export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  return '\ufeff' + [EXPORT_HEADERS, ...rows].map(r => r.map(cell).join(',')).join('\r\n')
}
