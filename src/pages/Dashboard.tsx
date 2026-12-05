import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { computeDashboardStats } from '../lib/dashboardStats'
import { formatINR } from '../lib/money'

const Card = ({ label, value }: { label: string; value: string | number }) => (
  <div className="rounded-lg border border-slate-200 bg-white p-4"><div className="text-xs uppercase text-slate-500">{label}</div><div className="mt-1 text-2xl font-semibold">{value}</div></div>
)

export default function Dashboard() {
  const s = useLiveQuery(async () => computeDashboardStats(await db.products.toArray(), await db.bills.toArray(), await db.customers.count()), [])
  if (!s) return <p>Loading…</p>
  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Card label="Active products" value={s.activeProducts} /><Card label="Units in stock" value={s.totalStock} />
        <Card label="Low-stock products" value={s.lowStockCount} /><Card label="Today's sales" value={formatINR(s.todaySales)} />
        <Card label="Today's bills" value={s.todayBills} /><Card label="Customers" value={s.totalCustomers} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-2 font-medium">Recent bills</h2>
          {s.recentBills.length === 0 ? <p className="text-sm text-slate-500">No bills yet.</p> :
            <ul className="divide-y text-sm">{s.recentBills.map(b => <li key={b.id} className="flex justify-between py-1.5"><span>{b.billNo} · {b.customerName || 'Walk-in'}</span><span>{formatINR(b.total)}</span></li>)}</ul>}
        </section>
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-2 font-medium">Needs stock replenishment</h2>
          {s.lowStockProducts.length === 0 ? <p className="text-sm text-slate-500">All products are above their thresholds.</p> :
            <ul className="max-h-80 divide-y overflow-auto text-sm">{s.lowStockProducts.slice(0, 50).map(p => <li key={p.id} className="flex justify-between py-1.5"><span>{p.name}</span><span className="text-red-700">{p.currentStock} / min {p.lowStockThreshold}</span></li>)}</ul>}
          {s.lowStockProducts.length > 50 && <p className="mt-2 text-xs text-slate-500">Showing 50 of {s.lowStockProducts.length}.</p>}
        </section>
      </div>
    </div>
  )
}
