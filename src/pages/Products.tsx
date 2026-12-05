import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Product, ProductInput } from '../db/types'
import { addMissingCatalogueItems, addProduct, applyImportPlan, productCode, setProductActive, updateProduct } from '../db/productRepo'
import { isLowStock } from '../lib/calculations'
import { formatINR } from '../lib/money'
import { parseProductRows, planImport, type ImportPlan } from '../lib/importExport'
import { exportProductsCsv, exportProductsXlsx, readProductSheets } from '../lib/fileIO'
import { Badge, Modal, btnGhost, btnPrimary, input } from '../components/ui'
import { ProductForm, blankProduct } from '../components/ProductForm'

type Dialog = { kind: 'form'; product: Product | null } | { kind: 'view'; product: Product } | { kind: 'import'; plan: ImportPlan; skipped: string[] } | null

export default function Products() {
  const products = useLiveQuery(() => db.products.toArray(), [])
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [show, setShow] = useState<'all' | 'active' | 'inactive' | 'low' | 'review'>('all')
  const [dialog, setDialog] = useState<Dialog>(null); const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const categories = useMemo(() => [...new Set((products ?? []).map(p => p.category))].sort(), [products])
  const rows = useMemo(() => (products ?? []).filter(p => {
    const s = q.trim().toLowerCase()
    if (s && !p.name.toLowerCase().includes(s) && !p.tamilName.includes(q.trim()) && String(p.sourceSerial ?? '') !== s) return false
    if (cat && p.category !== cat) return false
    return show === 'all' || (show === 'active' && p.isActive) || (show === 'inactive' && !p.isActive) ||
      (show === 'low' && p.isActive && isLowStock(p)) || (show === 'review' && p.needsReview)
  }).sort((a, b) => (a.sourceSerial ?? 1e6) - (b.sourceSerial ?? 1e6) || a.id! - b.id!), [products, q, cat, show])

  const save = async (p: ProductInput) => {
    const d = dialog as { kind: 'form'; product: Product | null }
    if (d.product) await updateProduct(d.product.id!, p); else await addProduct(p)
    setDialog(null)
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const parsed = parseProductRows(await readProductSheets(f))
      const valid = parsed.filter(r => r.product).map(r => r.product!)
      const skipped = parsed.filter(r => !r.product).map(r => `Row ${r.row}: ${r.errors.join('; ')}`)
      setDialog({ kind: 'import', plan: planImport(await db.products.toArray(), valid), skipped })
    } catch (e) { setMsg(`Could not read the file: ${(e as Error).message}`) }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-semibold">Products</h1>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={e => onFile(e.target.files?.[0])} />
        <button className={btnGhost} onClick={() => fileRef.current?.click()}>Import Excel</button>
        <button className={btnGhost} onClick={() => products && exportProductsXlsx(products)}>Export Excel</button>
        <button className={btnGhost} onClick={() => products && exportProductsCsv(products)}>Export CSV</button>
        <button className={btnGhost} onClick={async () => setMsg(`${await addMissingCatalogueItems()} missing catalogue item(s) added.`)}>Restore missing catalogue items</button>
        <button className={btnPrimary} onClick={() => setDialog({ kind: 'form', product: null })}>+ Add product</button>
      </div>
      {msg && <p className="mb-3 rounded bg-blue-50 p-2 text-sm text-blue-900" role="status">{msg}</p>}

      <div className="mb-3 flex flex-wrap gap-2">
        <input className={`${input} max-w-xs`} placeholder="Search by Cd.No or name…" aria-label="Search products" value={q} onChange={e => setQ(e.target.value)} />
        <select className={`${input} max-w-xs`} aria-label="Filter by category" value={cat} onChange={e => setCat(e.target.value)}>
          <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <select className={`${input} max-w-[11rem]`} aria-label="Filter by status" value={show} onChange={e => setShow(e.target.value as typeof show)}>
          <option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option>
          <option value="low">Low stock</option><option value="review">Needs review</option>
        </select>
        <span className="self-center text-sm text-slate-500">{rows.length} of {products?.length ?? 0}</span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr>
            <th className="p-2">Cd.No</th><th className="p-2">ID</th><th className="p-2">Product</th><th className="p-2">Category</th><th className="p-2 text-right">Price</th>
            <th className="p-2">Unit</th><th className="p-2 text-right">Stock</th><th className="p-2">Status</th><th className="p-2" /></tr></thead>
          <tbody>{rows.map(p => (
            <tr key={p.id} className={`border-t border-slate-100 ${p.isActive ? '' : 'text-slate-400'}`}>
              <td className="p-2 font-mono">{p.sourceSerial ?? '—'}</td>
              <td className="p-2 font-mono text-xs text-slate-500">{productCode(p)}</td>
              <td className="p-2"><div>{p.name}</div>{p.tamilName && <div className="text-xs text-slate-500">{p.tamilName}</div>}</td>
              <td className="p-2 text-xs">{p.category}</td>
              <td className="p-2 text-right">{formatINR(p.price)}</td>
              <td className="p-2">{p.unit}</td>
              <td className="p-2 text-right">{p.currentStock}</td>
              <td className="space-x-1 p-2">
                {!p.isActive && <Badge tone="slate">Inactive</Badge>}
                {p.isActive && isLowStock(p) && <Badge tone="red">Low stock</Badge>}
                {p.needsReview && <Badge tone="amber">Verify</Badge>}
              </td>
              <td className="space-x-2 whitespace-nowrap p-2 text-right">
                <button className="text-blue-700" onClick={() => setDialog({ kind: 'view', product: p })}>View</button>
                <button className="text-blue-700" onClick={() => setDialog({ kind: 'form', product: p })}>Edit</button>
                <button className="text-slate-600" onClick={() => setProductActive(p.id!, !p.isActive)}>{p.isActive ? 'Deactivate' : 'Activate'}</button>
              </td>
            </tr>))}
            {products && rows.length === 0 && <tr><td colSpan={9} className="p-6 text-center text-slate-500">No products match.</td></tr>}
          </tbody>
        </table>
      </div>

      {dialog?.kind === 'form' && (
        <Modal title={dialog.product ? 'Edit product' : 'Add product'} onClose={() => setDialog(null)}>
          <ProductForm initial={dialog.product ?? blankProduct()} categories={categories} onSave={save} onCancel={() => setDialog(null)} />
        </Modal>)}
      {dialog?.kind === 'view' && (
        <Modal title={dialog.product.name} onClose={() => setDialog(null)}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {([['Product ID', productCode(dialog.product)], ['Tamil name', dialog.product.tamilName || '—'], ['Category', dialog.product.category],
              ['Price', `${formatINR(dialog.product.price)} per ${dialog.product.unit}`], ['Current stock', dialog.product.currentStock],
              ['Low-stock threshold', dialog.product.lowStockThreshold], ['Status', dialog.product.isActive ? 'Active' : 'Inactive'],
              ['Cd.No', dialog.product.sourceSerial ?? '—'], ['Created', new Date(dialog.product.createdAt).toLocaleString()],
              ['Updated', new Date(dialog.product.updatedAt).toLocaleString()]] as const).map(([k, val]) => (
              <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd>{val}</dd></div>))}
          </dl>
          {dialog.product.reviewNote && <p className={`mt-3 rounded p-2 text-sm ${dialog.product.needsReview ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700'}`}>{dialog.product.reviewNote}</p>}
        </Modal>)}
      {dialog?.kind === 'import' && (
        <Modal title="Import preview" onClose={() => setDialog(null)}>
          <ul className="mb-3 list-disc pl-5 text-sm">
            <li>{dialog.plan.toAdd.length} new product(s) will be added</li>
            <li>{dialog.plan.toUpdate.length} existing product(s) will be updated (name, category, price, unit — stock is never changed)</li>
            <li>{dialog.plan.unchanged} unchanged</li>
            <li>{dialog.skipped.length} row(s) skipped as invalid</li>
          </ul>
          {dialog.skipped.length > 0 && <pre className="mb-3 max-h-32 overflow-auto rounded bg-slate-50 p-2 text-xs">{dialog.skipped.join('\n')}</pre>}
          <div className="flex justify-end gap-2">
            <button className={btnGhost} onClick={() => setDialog(null)}>Cancel</button>
            <button className={btnPrimary} onClick={async () => { await applyImportPlan(dialog.plan); setMsg('Import complete.'); setDialog(null) }}>Apply import</button>
          </div>
        </Modal>)}
    </div>
  )
}
