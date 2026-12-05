---
name: billing-backend
description: The billing app's backend, an offline-first data layer in the browser (Dexie/IndexedDB repositories, schema versions and migrations, transactions, validation, backup/restore, Excel/CSV import-export). Use when adding or changing tables, fields, indexes, repository functions, saving/reading bills, stock, customers, settings, or backups, or when someone proposes a server, API, or sync.
---

# Backend = local data layer (src/db, src/lib)

There is **no server**, on purpose. The shop has to bill during the Diwali rush with no internet,
so all data lives in the browser's IndexedDB through Dexie, and the app is a PWA. Treat `src/db/*Repo.ts`
as the API layer and `src/lib/*` as the domain services.

## Layout
- `src/db/types.ts`: entity types (`Product`, `Customer`, `Bill`, `BillItem`, `StockMovement`, `Setting`, `ShopDetails`). Dates are ISO strings.
- `src/db/db.ts`: `ShopDB` schema (versioned) and the singleton `db`.
- `src/db/productRepo.ts`, `billRepo.ts`, `settingsRepo.ts`: **all writes go through these.**
- `src/lib/`: pure functions (no `db` import): money, calculations, validation, search, import planning, dashboard stats.

## Rules
1. **Writes only through repositories.** Pages may read with `useLiveQuery(() => db.x...)`, but never call
   `db.x.add/put/update/delete` from a component. Add a repo function instead.
2. **Validate at the repo boundary.** Throw `new Error('<plain-English message for the shop owner>')`. The UI shows
   `err.message` as is. Keep the UI's pre-validation in sync with it, but the repo is the final guard.
3. **One transaction per business action.** Anything touching more than one table (bill + stock + customer + settings)
   goes in `db.transaction('rw', [every table touched], async () => {...})`. Don't `await` non-Dexie
   promises (fetch, setTimeout) inside a transaction, because it commits early.
4. **Schema changes:** never edit an existing `this.version(n)` block. Add
   `this.version(n+1).stores({ ...only the changed tables... }).upgrade(tx => ...)` that backfills existing rows.
   Index only the fields you query or sort with `where`/`orderBy`. Non-indexed fields need no schema change,
   but optional new fields must be optional in `types.ts` (old rows don't have them) or backfilled in `upgrade`.
5. **Snapshots, not references.** Bills copy product name/unit/price at save time (see `billing-domain`).
6. **Counters** (like `settings.billSeq`) are read and incremented in the same transaction as the insert that uses them.
7. **Backup/restore** (`settingsRepo.ts`) is the only durability the user has. When you add a table:
   add it to `exportBackup`, `restoreBackup`, and the transaction table list; keep `restoreBackup`
   accepting older backups (missing keys → empty); bump the backup `version` if the shape changes.
   Add a round-trip test.
8. **Import** (`lib/importExport.ts`): header aliases → `parseProductRows` (validate per row, report the row number) →
   `planImport` (match by serial, then name+unit; **never overwrite stock**) → preview → `applyImportPlan`.
   SheetJS (`xlsx`, official CDN build 0.20.3, not the vulnerable npm 0.18.x) is loaded lazily with `await import('xlsx')`.
9. Money in the data layer follows the paise rules in `billing-domain`.

## Adding an entity (checklist)
types.ts → db.ts new version → `<entity>Repo.ts` (validated, transactional) → pure helpers in `lib/` →
backup/restore wiring → tests in `src/test/` (repo + round-trip) → then UI.

## If a real server is requested (multi-device, owner's phone dashboard, cloud backup)
Don't add it on your own initiative; confirm scope with the user first. The recommended shape keeps billing offline-first:
local Dexie stays the source of truth; add an `outbox` table written in the same transaction as each change;
a background sync pushes to a small API (e.g. Node + PostgreSQL) when online. Bill numbers then need a
per-device prefix (`A-0001`, `B-0001`) to avoid clashes. Never make saving a bill wait on the network.
