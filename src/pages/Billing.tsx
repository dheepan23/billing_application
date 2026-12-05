import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Bill } from '../db/types'
import { saveBill, type BillDraftLine } from '../db/billRepo'
import { billTotals, lineAmount } from '../lib/calculations'
import { formatINR } from '../lib/money'
import { searchProducts } from '../lib/search'
import { BillInternalInfo, BillView } from '../components/BillView'
import { Modal, btnGhost, btnPrimary, input } from '../components/ui'

type Line = Omit<BillDraftLine, 'quantity' | 'price'> & { sn: number | null; quantity: string; price: string }
const n = (s: string) => (s.trim() === '' ? NaN : Number(s))

export default function Billing() {
  const products = useLiveQuery(() => db.products.toArray(), [])
  const [q, setQ] = useState(''); const [lines, setLines] = useState<Line[]>([])
  const [discount, setDiscount] = useState(''); const [cust, setCust] = useState(''); const [phone, setPhone] = useState(''); const [city, setCity] = useState('')
  const [address, setAddress] = useState(''); const [introducer, setIntroducer] = useState('')
  const [err, setErr] = useState(''); const [saved, setSaved] = useState<Bill | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const custRef = useRef<HTMLInputElement>(null), phoneRef = useRef<HTMLInputElement>(null), cityRef = useRef<HTMLInputElement>(null)
  const addressRef = useRef<HTMLInputElement>(null), introducerRef = useRef<HTMLInputElement>(null)
  const nextOnEnter = (e: React.KeyboardEvent, next: HTMLInputElement | null) => { if (e.key === 'Enter') { e.preventDefault(); next?.focus() } }
  const qtyRefs = useRef<Record<number, HTMLInputElement | null>>({})
  const rateRefs = useRef<Record<number, HTMLInputElement | null>>({})
  // ↑/↓ inside the rows: move to the same box (Qty or Rate) on the previous/next line. ↓ on the last line returns to search.
  const moveRow = (id: number, dir: -1 | 1, col: 'qty' | 'rate') => {
    const idx = lines.findIndex(l => l.productId === id), target = lines[idx + dir]
    if (target) (col === 'qty' ? qtyRefs : rateRefs).current[target.productId]?.focus()
    else if (dir === 1) searchRef.current?.focus()
  }
  // ONE key handler per row, so the keys work wherever the row is "pointed": the row itself (clicked), its Qty/Rate box,
  // or its −/+/Remove buttons. Keys from inside the row bubble up here.
  const onRowKey = (e: React.KeyboardEvent, id: number) => {
    const t = e.target as HTMLElement, inRate = t === rateRefs.current[id], isButton = t.tagName === 'BUTTON'
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); moveRow(id, e.key === 'ArrowUp' ? -1 : 1, inRate ? 'rate' : 'qty') }
    else if (e.key === 'Delete') { e.preventDefault(); remove(id) }
    else if ((e.key === '+' || e.key === '-') && !inRate) { e.preventDefault(); step(id, e.key === '+' ? 1 : -1) }   // qty +1 / −1
    else if (e.key === 'Escape') { e.preventDefault(); searchRef.current?.focus() }
    else if (e.key === 'Enter' && !isButton) {   // Enter on a button keeps its normal click
      e.preventDefault()
      if (t.tagName === 'INPUT') searchRef.current?.focus()   // done editing -> next item
      else qtyRefs.current[id]?.focus()                       // row pointed -> start editing its quantity
    }
  }
  // ↑ from the item search jumps to the last entered line, to go back and modify it.
  const toLastLine = () => { const last = lines.at(-1); if (last) qtyRefs.current[last.productId]?.focus() }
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
  // Remove a line, then keep the keyboard flow going: cursor moves to the next line's Qty (or the previous one), or back to search.
  // Decided from the latest list inside the updater (safe when Delete is pressed quickly), applied after the re-render.
  const focusAfterRemove = useRef<number | 'search' | null>(null)
  const remove = (id: number) => setLines(ls => {
    const idx = ls.findIndex(l => l.productId === id)
    if (idx < 0) return ls
    focusAfterRemove.current = (ls[idx + 1] ?? ls[idx - 1])?.productId ?? 'search'
    return ls.filter(l => l.productId !== id)
  })
  useEffect(() => {
    const t = focusAfterRemove.current
    if (t == null) return
    focusAfterRemove.current = null
    if (t === 'search') searchRef.current?.focus(); else qtyRefs.current[t]?.focus()
  }, [lines])
  const patch = (id: number, k: 'quantity' | 'price', v: string) => setLines(ls => ls.map(l => (l.productId === id ? { ...l, [k]: v } : l)))

  const numeric = lines.map(l => ({ price: n(l.price), quantity: n(l.quantity) }))
  const valid = lines.length > 0 && numeric.every(l => Number.isInteger(l.quantity) && l.quantity >= 1 && l.price >= 0)
  const pct = discount.trim() === '' ? 0 : n(discount)
  const pctOk = Number.isFinite(pct) && pct >= 0 && pct <= 100
  const totals = valid && pctOk ? billTotals(numeric, pct) : null

  const reset = () => { setLines([]); setDiscount(''); setCust(''); setPhone(''); setCity(''); setAddress(''); setIntroducer(''); setQ(''); setErr(''); setSaved(null); custRef.current?.focus() }
  const save = async () => {
    try {
      setSaved(await saveBill({ customerName: cust, customerPhone: phone, customerCity: city, customerAddress: address, introducer, discountPercent: pct,
        lines: lines.map(l => ({ ...l, price: n(l.price), quantity: n(l.quantity) })) })); setErr('')
    } catch (e) { setErr((e as Error).message) }
  }

  return (
    <div>
      <h1 className="mb-3 text-xl font-semibold">Billing</h1>
      {/* Customer first, like the top of the paper estimate. Enter moves name -> phone -> city -> address -> introducer -> product search. */}
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <input ref={custRef} autoFocus className={input} placeholder="Customer name (optional)" aria-label="Customer name" value={cust} onChange={e => setCust(e.target.value)} onKeyDown={e => nextOnEnter(e, phoneRef.current)} />
        <input ref={phoneRef} className={input} placeholder="Phone (optional)" aria-label="Customer phone" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} onKeyDown={e => nextOnEnter(e, cityRef.current)} />
        <input ref={cityRef} className={input} placeholder="City (optional)" aria-label="Customer city" value={city} onChange={e => setCity(e.target.value)} onKeyDown={e => nextOnEnter(e, addressRef.current)} />
        <input ref={addressRef} className={`${input} sm:col-span-2`} placeholder="Address (optional)" aria-label="Customer address" value={address} onChange={e => setAddress(e.target.value)} onKeyDown={e => nextOnEnter(e, introducerRef.current)} />
        <input ref={introducerRef} className={`${input} border-dashed bg-slate-50`} placeholder="Introducer (internal — not printed)" aria-label="Introducer" title="Kept in the system only. It never appears on the printed estimate."
          value={introducer} onChange={e => setIntroducer(e.target.value)} onKeyDown={e => nextOnEnter(e, searchRef.current)} />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr><th className="px-2 py-1">Sl.No</th><th className="px-2 py-1">Cd.No</th><th className="px-2 py-1">Item</th>
            <th className="px-2 py-1">Qty</th><th className="px-2 py-1">Rate (₹)</th><th className="px-2 py-1 text-right">Amount</th><th className="px-2 py-1" /></tr></thead>
          <tbody>
            {lines.map((l, i) => {
              const qty = n(l.quantity), pr = n(l.price), ok = Number.isInteger(qty) && qty >= 1 && pr >= 0
              const st = stockOf(l.productId)
              return (
                // The row is focusable: click it (or be in its Qty/Rate box) and press Delete to remove it. Backspace still edits numbers.
                <tr key={l.productId} tabIndex={0} aria-label={`Line ${i + 1}: ${l.name}`} title="↑/↓ move · Enter edits qty · + / − change qty · Delete removes"
                  className="border-t border-slate-100 outline-none focus:bg-red-50 focus-within:bg-red-50"
                  onKeyDown={e => onRowKey(e, l.productId)}>
                  <td className="px-2 py-1 text-xs text-slate-500" aria-label={`Sl.No ${i + 1}`}>{i + 1}</td>
                  <td className="px-2 py-1 font-mono text-xs">{l.sn ?? '—'}</td>
                  <td className="px-2 py-1">{l.name}<div className="text-xs text-slate-500">per {l.unit}{st !== undefined && st < (qty || 0) ? ` · stock ${st}` : ''}</div></td>
                  <td className="px-2 py-1"><div className="flex items-center gap-1">
                    <button type="button" aria-label={`Decrease quantity of ${l.name}`} className="h-7 w-7 rounded border border-slate-300 text-lg leading-none hover:bg-slate-100" onClick={() => step(l.productId, -1)}>−</button>
                    <input aria-label={`Quantity for ${l.name}`} className={`${input} !w-16 !py-1 text-center ${ok ? '' : 'border-red-500'}`} inputMode="numeric" ref={el => { qtyRefs.current[l.productId] = el }} onFocus={e => e.target.select()}
                      value={l.quantity} onChange={e => patch(l.productId, 'quantity', e.target.value)} />
                    <button type="button" aria-label={`Increase quantity of ${l.name}`} className="h-7 w-7 rounded border border-slate-300 text-lg leading-none hover:bg-slate-100" onClick={() => step(l.productId, 1)}>+</button>
                  </div></td>
                  <td className="px-2 py-1"><input aria-label={`Rate for ${l.name}`} className={`${input} !w-24 !py-1`} inputMode="decimal" ref={el => { rateRefs.current[l.productId] = el }} onFocus={e => e.target.select()}
                    value={l.price} onChange={e => patch(l.productId, 'price', e.target.value)} /></td>
                  <td className="px-2 py-1 text-right">{ok ? formatINR(lineAmount(pr, qty)) : '—'}</td>
                  <td className="px-2 py-1 text-right"><button className="text-red-700" aria-label={`Remove ${l.name}`} onClick={() => remove(l.productId)}>Remove</button></td>
                </tr>)
            })}
          </tbody>
        </table>
        </div>
        {/* "Next item" row: sits right under the last line, so after confirming a quantity the cursor comes back here, not to the top.
            Kept outside the scrolling table wrapper so the suggestion list is not clipped. */}
        <div className={`relative p-2 ${lines.length ? 'border-t border-slate-100' : ''}`}>
          <input ref={searchRef} className={input} title="After picking a product the cursor jumps to its quantity box: type the number (or + / −) and press Enter to come back here for the next item. ↑ goes back to the last item."
            placeholder={lines.length ? `Item ${lines.length + 1}: search by Cd.No or name (English / Tamil) — Enter adds the first match…` : 'Search by Cd.No or name (English / Tamil) — Enter adds the first match…'} aria-label="Search product to add"
            value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => {
              if (e.key === 'Enter' && results[0]) add(results[0].id!)
              else if (e.key === 'ArrowUp' && lines.length) { e.preventDefault(); toLastLine() }
            }} />
          {results.length > 0 && (
            <ul className="absolute left-2 right-2 z-10 mt-1 max-h-72 overflow-auto rounded-md border border-slate-200 bg-white shadow-lg">
              {results.map(p => (
                <li key={p.id}><button className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-red-50" onClick={() => add(p.id!)}>
                  <span><span className="mr-2 font-mono text-xs text-slate-500">{p.sourceSerial ?? '—'}</span>{p.name}<span className="ml-2 text-xs text-slate-500">{p.tamilName}</span></span><span>{formatINR(p.price)} / {p.unit}</span></button></li>))}
            </ul>)}
          {lines.length > 0 && <p className="mt-1 text-xs text-slate-500">Tip: click an item row (or be in its Qty box) and press <kbd className="rounded border border-slate-300 px-1">Delete</kbd> to remove it. <kbd className="rounded border border-slate-300 px-1">↑</kbd>/<kbd className="rounded border border-slate-300 px-1">↓</kbd> move between items (↑ here goes to the last item); <kbd className="rounded border border-slate-300 px-1">+</kbd>/<kbd className="rounded border border-slate-300 px-1">−</kbd> change the quantity.</p>}
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <div className="w-full rounded-lg border border-slate-200 bg-white p-4 text-right md:max-w-md">
          <div className="text-sm text-slate-600" aria-label="Total items">Total items: <b>{lines.length}</b></div>
          <div className="text-sm text-slate-600">Subtotal: {totals ? formatINR(totals.subtotal) : '—'}</div>
          <div className="my-1 flex items-center justify-end gap-2 text-sm">Discount (%)
            <input aria-label="Discount percent" className={`${input} !w-20 ${pctOk ? '' : 'border-red-500'}`} inputMode="decimal" placeholder="0" value={discount} onChange={e => setDiscount(e.target.value)} /></div>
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
          <BillInternalInfo bill={saved} />
          <div className="no-print mt-4 flex justify-end gap-2">
            <button className={btnGhost} onClick={reset}>New bill</button>
            <button className={btnPrimary} onClick={() => window.print()}>Print / Save as PDF</button>
          </div>
        </Modal>)}
    </div>
  )
}
