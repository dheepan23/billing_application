import { useEffect, useState } from 'react'
import type { Bill, ShopDetails } from '../db/types'
import { EMPTY_SHOP } from '../db/types'
import { getShopDetails } from '../db/settingsRepo'
import { formatINR } from '../lib/money'

/** Internal-only details shown on screen next to a bill. Sits OUTSIDE .print-area and is marked no-print, so it never prints. */
export function BillInternalInfo({ bill }: { bill: Bill }) {
  if (!bill.introducer) return null
  return <p className="no-print mt-3 rounded border border-dashed border-slate-300 bg-slate-50 p-2 text-sm" data-testid="internal-info">
    Introducer: <b>{bill.introducer}</b> <span className="text-xs text-slate-500">(internal — not printed)</span></p>
}

export function BillView({ bill }: { bill: Bill }) {
  const [shop, setShop] = useState<ShopDetails>(EMPTY_SHOP)
  useEffect(() => { getShopDetails().then(setShop) }, [])
  const d = new Date(bill.createdAt)
  return (
    <div className="print-area bg-white p-2 text-sm text-black">
      <div className="text-center">
        <div className="text-lg font-bold">{shop.name || 'Your Shop Name'}</div>
        {shop.address && <div>{shop.address}</div>}
        <div>{[shop.phone && `Ph: ${shop.phone}`, shop.email, shop.gstin && `GSTIN: ${shop.gstin}`, shop.licenceNo && `Lic: ${shop.licenceNo}`].filter(Boolean).join(' · ')}</div>
      </div>
      <div className="my-2 flex justify-between border-y border-black py-1">
        <span>Est No: <b>{bill.billNo}</b></span><span>{d.toLocaleDateString('en-IN')} {d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      {/* Printable layout: never render bill.introducer here (internal-only field). */}
      {(bill.customerName || bill.customerPhone || bill.customerCity || bill.customerAddress) && (
        <div className="mb-2">Customer: <b>{[bill.customerName, bill.customerCity].filter(Boolean).join(', ')}</b>{bill.customerPhone && ` · Ph: ${bill.customerPhone}`}
          {bill.customerAddress && <div>Address: {bill.customerAddress}</div>}</div>)}
      <table className="w-full border-collapse text-left tabular-nums">
        <thead><tr className="border-y border-black">
          <th className="py-0.5 pr-1">Sl.No</th><th className="py-0.5">Item</th><th className="py-0.5 pl-2 text-right">Qty</th>
          <th className="py-0.5 pl-3 text-right">Rate</th><th className="py-0.5 pl-3 text-right">Amount</th></tr></thead>
        <tbody>{bill.items.map((it, i) => (
          <tr key={i} className="border-b border-dotted border-black align-top">
            <td className="py-0.5 pr-1">{i + 1}</td><td className="py-0.5">{it.name}</td>
            <td className="whitespace-nowrap py-0.5 pl-2 text-right"><b>{it.quantity}</b> × {it.unit}</td>
            <td className="py-0.5 pl-3 text-right">{it.price.toFixed(2)}</td><td className="py-0.5 pl-3 text-right">{it.amount.toFixed(2)}</td></tr>))}</tbody>
      </table>
      <div className="mt-2 space-y-0.5 border-t border-black pt-1 text-right">
        {bill.discount > 0 && <><div>Subtotal: {formatINR(bill.subtotal)}</div><div>Discount{bill.discountPercent ? ` (${bill.discountPercent}%)` : ''}: −{formatINR(bill.discount)}</div></>}
        <div className="text-base font-bold">Total: {formatINR(bill.total)}</div>
      </div>
      <div className="mt-3 text-center text-xs">Thank you! Please visit again.</div>
    </div>
  )
}
