import { useState } from 'react'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import Billing from './pages/Billing'
import Bills from './pages/Bills'
import Settings from './pages/Settings'

const PAGES = { dashboard: ['Dashboard', Dashboard], billing: ['Billing', Billing], bills: ['Bills & Sales History', Bills], products: ['Products', Products], settings: ['Settings & Backup', Settings] } as const
const COMING = ['Stock Management', 'Customers']
type Key = keyof typeof PAGES

export default function App() {
  const [page, setPage] = useState<Key>('dashboard')
  const Page = PAGES[page][1]
  return (
    <div className="flex min-h-screen">
      <nav className="w-52 shrink-0 bg-slate-900 p-3 text-sm text-slate-200" aria-label="Main">
        <div className="mb-4 px-2 text-base font-semibold text-white">🎆 Crackers Billing</div>
        {(Object.keys(PAGES) as Key[]).map(k => (
          <button key={k} onClick={() => setPage(k)} aria-current={page === k ? 'page' : undefined}
            className={`mb-1 block w-full rounded px-2 py-2 text-left ${page === k ? 'bg-red-700 text-white' : 'hover:bg-slate-800'}`}>{PAGES[k][0]}</button>))}
        <div className="mt-4 px-2 text-xs uppercase text-slate-500">Next phase</div>
        {COMING.map(c => <div key={c} className="px-2 py-1.5 text-slate-500">{c}</div>)}
      </nav>
      <main className="min-w-0 flex-1 p-5"><Page /></main>
    </div>
  )
}
