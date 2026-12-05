---
name: billing-feature
description: End-to-end workflow for planning and shipping a feature in the crackers billing app across the domain rules, data layer, and UI, for example cancel/void estimate, payment status, customers page, stock-in entries, sales reports, thermal print, or sharing an estimate. Use when a request spans both backend and frontend or adds a new capability.
---

# Shipping a billing feature end to end

## 1. Frame it against the paper process
Write two or three lines: what the shop does on paper today, what goes wrong (miscalculation, lost slip,
no history), and how the feature fixes it. Read `billing-domain`. If the feature changes a domain rule
(numbering, immutability, discount type, tax), stop and confirm with the user.

## 2. Plan in this order (and build in this order)
| Step | Where | Skill |
|---|---|---|
| Domain rule + types | `src/db/types.ts`, update `billing-domain` if a rule changes | billing-domain |
| Schema/migration | `src/db/db.ts` new `version(n+1)` | billing-backend |
| Repository functions (validated, transactional) | `src/db/*Repo.ts` | billing-backend |
| Pure logic | `src/lib/*.ts` | billing-backend |
| Backup/restore wiring | `src/db/settingsRepo.ts` | billing-backend |
| UI page/component + nav | `src/pages`, `src/components`, `App.tsx` | billing-frontend |
| Printed estimate impact | `BillView.tsx` | billing-frontend |
| Tests for each layer | `src/test/` | billing-testing |
| Docs | `README.md` layout section | n/a |

## 3. Reference designs for the likely next features
- **Cancel/void estimate**: `status: 'active' | 'cancelled'`, `cancelledAt`, `cancelReason` (optional fields, no index unless filtered).
  `cancelBill(id, reason)` in one transaction adds +qty stock movements (`reason: "Cancel B-0007"`) for what was actually deducted
  (read the bill's `Sale B-0007` movements, not item qty). Totals and reports exclude cancelled bills. The number is never reused.
  Print shows a "CANCELLED" mark.
- **Payment status**: `payments: {amount, mode: 'cash'|'upi'|'card', at}[]` on the bill; derived `paid`/`due` in `lib/`. Track advance and balance.
- **Stock-in**: `addStock(productId, qty, note)` → product update + positive `stockMovements` row, one transaction. Movement history page.
- **Customers page**: list from `customers`; history = `bills.where('customerId')` (indexed already).
- **Sales report**: pure `lib/reports.ts` over a date range (local-day boundaries, `sumINR`), CSV export via `lib/fileIO.ts`.

## 4. Definition of done
- `npm run check` and `npm run build` pass. The new behaviour has tests at the data layer and the UI layer.
- Old data still opens (migration tested), and backup round-trips with the new fields.
- The keyboard billing loop still works. The printed estimate still fits on one A5 page for a typical 10–15 line bill.
- Tell the user what changed in shop terms, plus any data migration they should know about (for example "take a backup before updating").
