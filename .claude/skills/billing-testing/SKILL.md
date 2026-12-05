---
name: billing-testing
description: How to test the crackers billing app with Vitest, fake-indexeddb, and React Testing Library. Use when writing or fixing tests, verifying a change to billing maths, repositories, migrations, import/export, or UI flows, or before declaring any change complete.
---

# Testing

Stack: Vitest (jsdom, globals) + `fake-indexeddb/auto` + `@testing-library/react` + `user-event`.
Setup lives in `src/test/setup.ts`. Tests live in `src/test/`.

## Commands
- `npm run check`: typecheck and all tests. **Required before saying a change is done.**
- `npm test -- src/test/billing.test.ts`: run one file. `npx vitest` for watch mode.
- `npm run build`: also required for UI, print, PWA, or dependency changes.

## Three layers, three patterns
1. **Pure logic** (`src/lib/*` → `logic.test.ts`): plain inputs and outputs, no DB. All money edge cases go here:
   `19.99 × 3 = 59.97`, discount rounding to the paisa, `sumINR([0.1, 0.2]) === 0.3`, 0% and 100% discount.
2. **Data layer** (`billing.test.ts`, `db.test.ts`): real Dexie on fake IndexedDB.
   ```ts
   beforeEach(async () => { await Promise.all(db.tables.map(t => t.clear())); await seedCatalogueOnce() })
   ```
   Assert on what is persisted (`db.bills.count()`, stock rows), not only on return values. Every validation
   throw needs a test proving **nothing was written** (`expect(await db.bills.count()).toBe(0)`).
3. **UI** (`*.ui.test.tsx`, component tests): render the page, drive it with `userEvent`, and query by
   label/role/text, never by class name. Use `findBy*`/`waitFor`, because live queries resolve asynchronously.

## What every change must cover
- New repo function: happy path, each validation error, transaction atomicity (partial failure → no writes).
- Schema version bump: open a DB at the old version with sample rows, then reopen with the new `ShopDB`, and assert the data was upgraded.
- New table or field in a backup: export → `JSON.parse(JSON.stringify(...))` → clear → restore round-trip.
- Billing-screen change: the keyboard loop test in `Billing.ui.test.tsx` must still pass.
- Bug fix: write the failing test first.

## Gotchas
- Catalogue counts (125 items, Cd.No 1 = Kuruvi ₹23) are baked into the tests. Update them deliberately when the catalogue changes (`price-catalogue-update`).
- Dates: build test dates with explicit local times. `computeDashboardStats` takes `now` as a parameter; use it rather than mocking the clock.
- Don't snapshot whole pages. Assert the specific totals and labels a shop owner would check.
