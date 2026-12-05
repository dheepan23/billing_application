import { EXPORT_HEADERS, productsToRows, toCsv } from './importExport'
import type { Product } from '../db/types'

export function download(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click(); URL.revokeObjectURL(url)
}

/** SheetJS is loaded lazily so it does not weigh down the main bundle. Reads Products + Combo Packs sheets. */
export async function readProductSheets(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer())
  const rows: Record<string, unknown>[] = []
  for (const name of wb.SheetNames) {
    if (!/product|combo/i.test(name) && wb.SheetNames.length > 1) continue
    const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '' })
    // The prepared catalogue's combo sheet has no category column: label it so rows validate.
    rows.push(...sheetRows.map(r => (/combo/i.test(name) && !('Category' in r) ? { Category: 'COMBO PACKS', ...r } : r)))
  }
  return rows
}

export async function exportProductsXlsx(products: Product[]) {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.aoa_to_sheet([EXPORT_HEADERS, ...productsToRows(products)])
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Products')
  download('products.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), 'application/octet-stream')
}
export const exportProductsCsv = (products: Product[]) =>
  download('products.csv', toCsv(productsToRows(products)), 'text/csv;charset=utf-8')
