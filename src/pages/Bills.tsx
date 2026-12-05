import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { replaceBillCustomer } from '../db/billRepo'
import type { Bill } from '../db/types'
import { formatINR, sumINR } from '../lib/money'
import { BillInternalInfo, BillView } from '../components/BillView'
import { Field, Modal, btnGhost, btnPrimary, input } from '../components/ui'

function ReplaceForm({ bill, onDone, onCancel }: { bill: Bill; onDone: (b: Bill) => void; onCancel: () => void }) {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [city, setCity] = useState(''); const [address, setAddress] = useState(''); const [err, setErr] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try { onDone(await replaceBillCustomer(bill.id!, { name, phone, city, address })) } catch (x) { setErr((x as Error).message) }
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      <p className="rounded bg-slate-50 p-2 text-sm">Current customer: <b>{[bill.customerName || 'Walk-in', bill.customerCity].filter(Boolean).join(', ')}</b>
        {bill.customerPhone && ` · ${bill.customerPhone}`}<br />The items, total and est no stay the same. Stock is not changed.</p>
      <Field label="New customer name"><input autoFocus className={input} value={name} onChange={e => setName(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone (optional)"><input className={input} value={phone} onChange={e => setPhone(e.target.value)} /></Field>
        <Field label="City (optional)"><input className={input} value={city} onChange={e => setCity(e.target.value)} /></Field>
      </div>
      <Field label="Address (optional)"><input className={input} value={address} onChange={e => setAddress(e.target.value)} /></Field>
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      <div className="flex justify-end gap-2"><button type="button" className={btnGhost} onClick={onCancel}>Cancel</button><button type="submit" className={btnPrimary}>Replace customer</button></div>
    </form>
  )
}

export default function Bills() {
  const bills = useLiveQuery(() => db.bills.toArray(), [])
  const [q, setQ] = useState(''); const [date, setDate] = useState('')
  const [open, setOpen] = useState<Bill | null>(null); const [replacing, setReplacing] = useState<Bill | null>(null)
  const rows = useMemo(() => (bills ?? []).filter(b => {
    const s = q.trim().toLowerCase()
    if (s && ![b.billNo, b.customerName, b.customerCity ?? '', b.introducer ?? ''].some(v => v.toLowerCase().includes(s)) && !b.customerPhone.includes(s)) return false
    return !date || new Date(b.createdAt).toLocaleDateString('en-CA') === date
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [bills, q, date])

  return (
    <div>
      <h1 className="mb-3 text-xl font-semibold">Bills &amp; Sales History</h1>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input className={`${input} max-w-xs`} placeholder="Search est no, customer, city, phone, introducer…" aria-label="Search bills" value={q} onChange={e => setQ(e.target.value)} />
        <input type="date" className={`${input} max-w-[10rem]`} aria-label="Filter by date" value={date} onChange={e => setDate(e.target.value)} />
        {date && <button className={btnGhost} onClick={() => setDate('')}>All dates</button>}
        <span className="ml-auto text-sm">{rows.length} estimate(s) · Total <b>{formatINR(sumINR(rows.map(b => b.total)))}</b></span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600"><tr><th className="p-2">Est no</th><th className="p-2">Date</th><th className="p-2">Customer</th><th className="p-2">City</th><th className="p-2">Introducer</th><th className="p-2 text-right">Items</th><th className="p-2 text-right">Total</th><th className="p-2" /></tr></thead>
          <tbody>
            {rows.map(b => (
              <tr key={b.id} className="border-t border-slate-100">
                <td className="p-2 font-mono">{b.billNo}</td><td className="p-2">{new Date(b.createdAt).toLocaleString('en-IN')}</td>
                <td className="p-2">{b.customerName || 'Walk-in'}{b.previousCustomers?.length ? <span className="ml-1 text-xs text-amber-700">(replaced)</span> : null}</td>
                <td className="p-2">{b.customerCity ?? ''}</td><td className="p-2 text-slate-600">{b.introducer ?? ''}</td><td className="p-2 text-right">{b.items.length}</td>
                <td className="p-2 text-right">{formatINR(b.total)}</td>
                <td className="space-x-3 whitespace-nowrap p-2 text-right">
                  <button className="text-blue-700" onClick={() => setOpen(b)}>View / Print</button>
                  <button className="text-amber-700" onClick={() => setReplacing(b)}>Replace customer</button></td>
              </tr>))}
            {bills && rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-slate-500">No estimates found.</td></tr>}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal title={`Estimate ${open.billNo}`} onClose={() => setOpen(null)}>
          <BillView bill={open} />
          <BillInternalInfo bill={open} />
          {open.previousCustomers && open.previousCustomers.length > 0 && (
            <p className="no-print mt-3 rounded bg-amber-50 p-2 text-xs text-amber-900">Previously for: {open.previousCustomers.map(p =>
              `${p.name || 'Walk-in'}${p.city ? ', ' + p.city : ''} (until ${new Date(p.replacedAt).toLocaleDateString('en-IN')})`).join(' → ')}</p>)}
          <div className="no-print mt-4 flex justify-end gap-2">
            <button className={btnGhost} onClick={() => setOpen(null)}>Close</button>
            <button className={btnPrimary} onClick={() => window.print()}>Print / Save as PDF</button>
          </div>
        </Modal>)}
      {replacing && (
        <Modal title={`Replace customer — ${replacing.billNo}`} onClose={() => setReplacing(null)}>
          <ReplaceForm bill={replacing} onCancel={() => setReplacing(null)} onDone={b => { setReplacing(null); setOpen(b) }} />
        </Modal>)}
    </div>
  )
}
