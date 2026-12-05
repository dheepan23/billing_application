import type { ReactNode } from 'react'

export const btn = 'rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50'
export const btnPrimary = `${btn} bg-red-700 text-white hover:bg-red-800`
export const btnGhost = `${btn} border border-slate-300 bg-white hover:bg-slate-100`
export const input = 'w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-red-600 focus:outline-none'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 flex items-start justify-center overflow-auto bg-black/40 p-4" role="dialog" aria-label={title}>
      <div className="mt-8 w-full max-w-xl rounded-lg bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-slate-500">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const Badge = ({ tone, children }: { tone: 'red' | 'amber' | 'green' | 'slate'; children: ReactNode }) => {
  const c = { red: 'bg-red-100 text-red-800', amber: 'bg-amber-100 text-amber-800', green: 'bg-green-100 text-green-800', slate: 'bg-slate-200 text-slate-700' }[tone]
  return <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${c}`}>{children}</span>
}

export const Field = ({ label, error, children }: { label: string; error?: string; children: ReactNode }) => (
  <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">{label}</span>{children}
    {error && <span className="mt-0.5 block text-xs text-red-700">{error}</span>}</label>
)
