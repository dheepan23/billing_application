import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Bill } from '../db/types'
import { saveBill, type BillDraftLine } from '../db/billRepo'
import { billTotals, lineAmount } from '../lib/calculations'
import { formatINR } from '../lib/money'
import { searchProducts } from '../lib/search'
import { BillView } from '../components/BillView'
import { Modal, btnGhost, btnPrimary, input } from '../components/ui'

type Line = Omit<BillDraftLine, 'quantity' | 'price'> & { sn: number | null; quantity: string; price: string }
const n = (s: string) => (s.trim() === '' ? NaN : Number(s))

export default function Billing() {
  const products = useLiveQuery(() => db.products.toArray(), [])
  const [q, setQ] = useState(''); const [lines, setLines] = useState<Line[]>([])
  const [discount, setDiscount] = useState(''); const [cust, setCust] = useState(''); const [phone, setPhone] = useState(''); const [city, setCity] = useState('')
  const [err, setErr] = useState(''); const [saved, setSaved] = useState<Bill | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const qtyRefs = useRef<Record<number, HTMLInputElement | null>>({})
  // After a product is picked, put the cursor in that line's quantity box (number pre-selected, so typing replaces it).
  // Slightly delayed so the Enter keypress that picked the product has finished first.
  const focusQty = (id: number) => setTimeout(() => qtyRefs.current[id]?.focus(), 40)
  const results = useMemo(() => searchProducts(products ?? [], q), [products, q])
  const stockOf = (id: number) => products?.find(p => p.id === id)?.currentStock

  const add = (id: number) => {
    const p = products?.find(x => x.id === id); if (!p) return
    setLines(ls => ls.some(l => l.productId === id)
      ? ls.map(l => (l.productId === id ? { ...l, quantity: String((Number(l.quantity) || 0) + 1) } : l))
      : [...ls, { productId: id, sn: p.sourceSerial, name: p.name, unit: p.unit, price: String(p.price), quantity: '1' }])
    setQ(''); focusQty(id)
  }
  const step = (id: number, delta: number) => setLines(ls => ls.map(l => {
    if (l.productId !== id) return l
    const cur = Number.isFinite(Number(l.quantity)) ? Math.floor(Number(l.quantity)) : 0
    return { ...l, quantity: String(Math.max(1, cur + delta)) }
  }))
  const patch = (id: number, k: 'quantity' | 'price', v: string) => setLines(ls => ls.map(l => (l.productId === id ? { ...l, [k]: v } : l)))

  const numeric = lines.map(l => ({ price: n(l.price), quantity: n(l.quantity) }))
  const valid = lines.length > 0 && numeric.every(l => Number.isInteger(l.quantity) && l.quantity >= 1 && l.price >= 0)
  const pct = discount.trim() === '' ? 0 : n(discount)
  const pctOk = Number.isFinite(pct) && pct >= 0 && pct <= 100
  const totals = valid && pctOk ? billTotals(numeric, pct) : null

  const reset = () => { setLines([]); setDiscount(''); setCust(''); setPhone(''); setCity(''); setQ(''); setErr(''); setSaved(null); searchRef.current?.focus() }
  const save = async () => {
    try {
      setSaved(await saveBill({ customerName: cust, customerPhone: phone, customerCity: city, discountPercent: pct,
        lines: lines.map(l => ({ ...l, price: n(l.price), quantity: n(l.quantity) })) })); setErr('')
    } catch (e) { setErr((e as Error).message) }
  }

  return (
    <div>
      <h1 className="mb-3 text-xl font-semibold">Billing</h1>
      <div className="relative mb-3 max-w-xl">
        <input ref={searchRef} autoFocus className={input} title="After picking a product the cursor jumps to its quantity box: type the number (or use the arrow keys) and press Enter to come back here." placeholder="Search by S.No or name (English / Tamil) — Enter adds the first match…" aria-label="Search product to add"
          value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && results[0] && add(results[0].id!)} />
        {results.length > 0 && (
          <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-md border border-slate-200 bg-white shadow-lg">
            {results.map(p => (
              <li key={p.id}><button className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-red-50" onClick={() => add(p.id!)}>
                <span><span className="mr-2 font-mono text-xs text-slate-500">{p.sourceSerial ?? '—'}</span>{p.name}<span className="ml-2 text-xs text-slate-500">{p.tamilName}</span></span><span>{formatINR(p.price)} / {p.unit}</span></button></li>))}
          </ul>)}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr><th className="px-2 py-1">S.No</th><th className="px-2 py-1">Item</th>
            <th className="px-2 py-1">Qty</th><th className="px-2 py-1">Rate (₹)</th><th className="px-2 py-1 text-right">Amount</th><th className="px-2 py-1" /></tr></thead>
          <tbody>
            {lines.map(l => {
              const qty = n(l.quantity), pr = n(l.price), ok = Number.isInteger(qty) && qty >= 1 && pr >= 0
              const st = stockOf(l.productId)
              return (
                <tr key={l.productId} className="border-t border-slate-100">
                  <td className="px-2 py-1 font-mono text-xs">{l.sn ?? '—'}</td>
                  <td className="px-2 py-1">{l.name}<div className="text-xs text-slate-500">per {l.unit}{st !== undefined && st < (qty || 0) ? ` · stock ${st}` : ''}</div></td>
                  <td className="px-2 py-1"><div className="flex items-center gap-1">
                    <button type="button" aria-label={`Decrease quantity of ${l.name}`} className="h-7 w-7 rounded border border-slate-300 text-lg leading-none hover:bg-slate-100" onClick={() => step(l.productId, -1)}>−</button>
                    <input aria-label={`Quantity for ${l.name}`} className={`${input} w-14 !py-1 text-center ${ok ? '' : 'border-red-500'}`} inputMode="numeric" ref={el => { qtyRefs.current[l.productId] = el }} onFocus={e => e.target.select()}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); searchRef.current?.focus() }
                        else if (e.key === 'ArrowUp') { e.preventDefault(); step(l.productId, 1) }
                        else if (e.key === 'ArrowDown') { e.preventDefault(); step(l.productId, -1) }
                      }} value={l.quantity} onChange={e => patch(l.productId, 'quantity', e.target.value)} />
                    <button type="button" aria-label={`Increase quantity of ${l.name}`} className="h-7 w-7 rounded border border-slate-300 text-lg leading-none hover:bg-slate-100" onClick={() => step(l.productId, 1)}>+</button>
                  </div></td>
                  <td className="px-2 py-1"><input aria-label={`Rate for ${l.name}`} className={`${input} w-24 !py-1`} inputMode="decimal" value={l.price} onChange={e => patch(l.productId, 'price', e.target.value)} /></td>
                  <td className="px-2 py-1 text-right">{ok ? formatINR(lineAmount(pr, qty)) : '—'}</td>
                  <td className="px-2 py-1 text-right"><button className="text-red-700" onClick={() => setLines(ls => ls.filter(x => x.productId !== l.productId))}>Remove</button></td>
                </tr>)
            })}
            {lines.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-500">Search above to add items to the bill.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="grid grid-cols-3 gap-3 self-start">
          <input className={input} placeholder="Customer name (optional)" aria-label="Customer name" value={cust} onChange={e => setCust(e.target.value)} />
          <input className={input} placeholder="Phone (optional)" aria-label="Customer phone" value={phone} onChange={e => setPhone(e.target.value)} />
          <input className={input} placeholder="City (optional)" aria-label="Customer city" value={city} onChange={e => setCity(e.target.value)} />
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-right">
          <div className="text-sm text-slate-600">Subtotal: {totals ? formatINR(totals.subtotal) : '—'}</div>
          <div className="my-1 flex items-center justify-end gap-2 text-sm">Discount (%)
            <input aria-label="Discount percent" className={`${input} w-20 ${pctOk ? '' : 'border-red-500'}`} inputMode="decimal" placeholder="0" value={discount} onChange={e => setDiscount(e.target.value)} /></div>
          {totals && totals.discount > 0 && <div className="text-sm text-slate-600">Discount amount: −{formatINR(totals.discount)}</div>}
          {!pctOk && <div className="text-sm text-red-700">Enter a discount between 0 and 100.</div>}
          <div className="text-3xl font-bold" aria-label="Total">{totals ? formatINR(totals.total) : '₹0'}</div>
          {err && <p className="mt-2 text-sm text-red-700" role="alert">{err}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <button className={btnGhost} onClick={reset}>Clear</button>
            <button className={btnPrimary} disabled={!valid || !pctOk} onClick={save}>Save bill</button>
          </div>
        </div>
      </div>

      {saved && (
        <Modal title={`Estimate ${saved.billNo} saved`} onClose={reset}>
          <BillView bill={saved} />
          <div className="no-print mt-4 flex justify-end gap-2">
            <button className={btnGhost} onClick={reset}>New bill</button>
            <button className={btnPrimary} onClick={() => window.print()}>Print / Save as PDF</button>
          </div>
        </Modal>)}
    </div>
  )
}
