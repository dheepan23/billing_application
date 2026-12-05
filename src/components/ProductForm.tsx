import { useState } from 'react'
import type { Product, ProductInput } from '../db/types'
import { validateProduct, type FieldErrors } from '../lib/validation'
import { Field, btnGhost, btnPrimary, input } from './ui'

export const blankProduct = (threshold = 5): ProductInput => ({
  name: '', category: '', tamilName: '', price: 0, unit: 'BOX', currentStock: 0, lowStockThreshold: threshold,
  isActive: true, sourceSerial: null, sourcePage: null, needsReview: false, reviewNote: '',
})

export function ProductForm({ initial, categories, onSave, onCancel }: {
  initial: Product | ProductInput; categories: string[]; onSave: (p: ProductInput) => void | Promise<void>; onCancel: () => void
}) {
  const [v, setV] = useState({ ...initial, cdNo: initial.sourceSerial == null ? '' : String(initial.sourceSerial), price: String(initial.price), currentStock: String(initial.currentStock), lowStockThreshold: String(initial.lowStockThreshold) })
  const [errors, setErrors] = useState<FieldErrors>({})
  const set = (k: string, val: string | boolean) => setV(s => ({ ...s, [k]: val }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const p: ProductInput = {
      name: v.name.trim(), category: v.category.trim(), tamilName: v.tamilName.trim(), unit: v.unit.trim(),
      price: v.price.trim() === '' ? NaN : Number(v.price), currentStock: Number(v.currentStock), lowStockThreshold: Number(v.lowStockThreshold),
      isActive: v.isActive, sourceSerial: v.cdNo.trim() === '' ? null : Number(v.cdNo), sourcePage: v.sourcePage, needsReview: v.needsReview, reviewNote: v.reviewNote,
    }
    const errs = validateProduct(p)
    setErrors(errs)
    if (Object.keys(errs).length) return
    try { await onSave(p) } catch (x) { setErrors({ sourceSerial: (x as Error).message }) }   // e.g. duplicate Cd.No from the repo
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3" noValidate>
      <div className="col-span-2"><Field label="Product name" error={errors.name}><input className={input} value={v.name} onChange={e => set('name', e.target.value)} /></Field></div>
      <Field label="Cd.No (optional)" error={errors.sourceSerial}><input className={input} inputMode="numeric" value={v.cdNo} onChange={e => set('cdNo', e.target.value)} placeholder="Code used for billing" /></Field>
      <div />
      <div className="col-span-2"><Field label="Tamil name (optional)"><input className={input} value={v.tamilName} onChange={e => set('tamilName', e.target.value)} /></Field></div>
      <Field label="Category" error={errors.category}>
        <input className={input} list="cats" value={v.category} onChange={e => set('category', e.target.value)} />
        <datalist id="cats">{categories.map(c => <option key={c} value={c} />)}</datalist>
      </Field>
      <Field label="Selling unit" error={errors.unit}><input className={input} value={v.unit} onChange={e => set('unit', e.target.value)} placeholder="BOX, 1 Pkt, ..." /></Field>
      <Field label="Selling price (₹ per unit)" error={errors.price}><input className={input} inputMode="decimal" value={v.price} onChange={e => set('price', e.target.value)} /></Field>
      <Field label="Current stock" error={errors.currentStock}><input className={input} inputMode="numeric" value={v.currentStock} onChange={e => set('currentStock', e.target.value)} /></Field>
      <Field label="Low-stock threshold" error={errors.lowStockThreshold}><input className={input} inputMode="numeric" value={v.lowStockThreshold} onChange={e => set('lowStockThreshold', e.target.value)} /></Field>
      <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={v.isActive} onChange={e => set('isActive', e.target.checked)} /> Active (available for billing)</label>
      <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={v.needsReview} onChange={e => set('needsReview', e.target.checked)} /> Flag for manual verification</label>
      <div className="col-span-2"><Field label="Notes"><input className={input} value={v.reviewNote} onChange={e => set('reviewNote', e.target.value)} /></Field></div>
      <div className="col-span-2 flex justify-end gap-2 pt-2">
        <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
        <button type="submit" className={btnPrimary}>Save product</button>
      </div>
    </form>
  )
}
