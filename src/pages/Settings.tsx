import { useEffect, useState } from 'react'
import { exportBackup, getShopDetails, restoreBackup, saveShopDetails } from '../db/settingsRepo'
import { EMPTY_SHOP, type ShopDetails } from '../db/types'
import { download } from '../lib/fileIO'
import { Field, btnGhost, btnPrimary, input } from '../components/ui'

const LABELS: Record<keyof ShopDetails, string> = { name: 'Shop name', address: 'Address', phone: 'Phone', email: 'Email', gstin: 'GSTIN (optional)', licenceNo: 'Licence no. (optional)' }

export default function Settings() {
  const [shop, setShop] = useState<ShopDetails>(EMPTY_SHOP); const [msg, setMsg] = useState('')
  useEffect(() => { getShopDetails().then(setShop) }, [])

  return (
    <div className="max-w-xl">
      <h1 className="mb-4 text-xl font-semibold">Settings &amp; Backup</h1>
      <section className="mb-6 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-1 font-medium">Your shop details</h2>
        <p className="mb-3 text-sm text-slate-500">Used on bills. Left blank on purpose — the details printed on the supplier's price list are not copied here.</p>
        <form className="grid gap-3" onSubmit={async e => { e.preventDefault(); await saveShopDetails(shop); setMsg('Shop details saved.') }}>
          {(Object.keys(LABELS) as (keyof ShopDetails)[]).map(k => (
            <Field key={k} label={LABELS[k]}><input className={input} value={shop[k]} onChange={e => setShop({ ...shop, [k]: e.target.value })} /></Field>))}
          <div><button className={btnPrimary} type="submit">Save</button></div>
        </form>
      </section>
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-1 font-medium">Backup</h2>
        <p className="mb-3 text-sm text-slate-500">All data lives only in this browser. Download a backup regularly and keep it somewhere safe.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btnGhost} onClick={async () => download(`crackers-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportBackup()), 'application/json')}>Download backup</button>
          <label className={`${btnGhost} cursor-pointer`}>Restore from backup…
            <input type="file" accept=".json" hidden onChange={async e => {
              const f = e.target.files?.[0]; if (!f) return
              if (!confirm('Restoring REPLACES all current data with the backup. Continue?')) return
              try { await restoreBackup(JSON.parse(await f.text())); setMsg('Backup restored.'); setShop(await getShopDetails()) } catch (err) { setMsg((err as Error).message) }
            }} /></label>
        </div>
      </section>
      {msg && <p className="mt-3 rounded bg-blue-50 p-2 text-sm text-blue-900" role="status">{msg}</p>}
    </div>
  )
}
