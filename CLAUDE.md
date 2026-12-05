# Crackers Shop Billing

Offline-first PWA that replaces the shop's **handwritten estimation bills**: fast keyboard billing, correct
totals, sequential Est Nos, searchable history, and a clean print/PDF. React 19 + TypeScript (strict) + Vite + Tailwind 3,
IndexedDB via Dexie (the "backend" is the local data layer; there is no server, by design).

## Commands
- `npm run dev`: dev server. `npm run build && npm run preview`: production build with the service worker.
- `npm run check`: typecheck and tests. **Run it before calling any change done.**
- `npm run catalogue -- <xlsx>`: regenerate `src/data/catalogue.json`.

## Project skills (.claude/skills): load the relevant one before working
- `billing-domain`: estimate rules, paise money maths, numbering, stock, immutability. **Read for any billing change.**
- `billing-backend`: Dexie schema/migrations, repositories, transactions, backup, import/export, server/sync guidance.
- `billing-frontend`: UI kit, keyboard billing flow, forms, printing, Tamil, PWA.
- `billing-testing`: Vitest + fake-indexeddb + RTL patterns and required coverage.
- `billing-feature`: end-to-end workflow for features spanning data + UI (cancel, payments, stock-in, reports).
- `price-catalogue-update`: new season's price list, seed vs import.

## Hard rules
- Money only in integer paise (`src/lib/money.ts`); display with `formatINR`.
- Components never write to `db` directly: use `src/db/*Repo.ts`.
- Never edit an existing Dexie `version()` block; add a new version with an upgrade.
- Saved estimates are immutable snapshots (except `replaceBillCustomer`); never hard-delete or renumber.
- Keep `aria-label`s stable; the tests depend on them.
