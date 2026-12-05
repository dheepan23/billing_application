---
name: billing-domain
description: Business rules for the crackers-shop estimate billing app, which replaces handwritten estimation bills. Use before changing anything that touches bills/estimates, prices, quantities, discounts, totals, bill numbers, customers, stock deduction, or what is printed on an estimate, in the UI or the data layer, and when planning a new billing feature.
---

# Billing domain rules (source of truth)

The app exists to replace the **handwritten estimation bill** a fireworks/crackers shop writes for
each customer. Every rule below mirrors how the paper bill works, made safer: no arithmetic
mistakes, a sequential number that can't be skipped, a searchable history, and a clean printout.
If a request conflicts with a rule here, raise it with the user before you change the rule.

## Vocabulary
| Customer-facing (UI, print) | In code | Notes |
|---|---|---|
| Estimate, Est No | `Bill`, `billNo` (`B-0001`) | It's an *estimate*, not a GST tax invoice. Keep the UI wording "Estimate". |
| Rate | `price` | Per **printed selling unit** (`unit`: "1 Pkt", "BOX", "50 BOX"...) |
| Qty | `quantity` | Number of selling units, a whole number ≥ 1 |
| Cd.No | `sourceSerial` | Product code (from the supplier price list; can be set on hand-added products). **Unique** (repo enforces it) so typing it in billing picks exactly one product. Null for combos. Import also accepts old `S.No`/`Serial No.` headers. |
| Sl.No | line index + 1 | Running line count on the billing table and the printout (not stored). "Total items" = number of lines. |

## Money: non-negotiable
- All arithmetic is done in **integer paise**: `toPaise`/`fromPaise` in `src/lib/money.ts`. Never add,
  multiply, or sum rupee floats directly. Use `lineAmount`, `billTotals`, and `sumINR` (for totals across bills).
- Display only through `formatINR` (₹1,200 / ₹4,575.50, en-IN grouping). The printed table uses `toFixed(2)`.
- Discount is a **percentage only**, 0–100, applied to the subtotal and rounded to the nearest paisa
  (`billTotals`). There's no flat-amount discount and no per-line discount. Changing that is a product decision: ask first.
- A line's rate may be overridden while billing (bargaining is normal). The override is stored on the bill line, never written back to the product.
- No tax is computed. `ShopDetails.gstin` is only printed. Don't add GST maths unless the user asks for tax invoices.

## Estimate lifecycle
1. **Draft** (React state only; nothing is persisted): lines, customer fields, discount.
2. **Save** (`saveBill` in `src/db/billRepo.ts`), all in ONE transaction:
   - validate (≥1 line, integer qty ≥ 1, rate ≥ 0, discount 0–100)
   - next number from `settings.billSeq`, formatted `B-0001`. Numbers are never reused or skipped.
   - upsert the customer (optional; matched on name + phone; blank name = walk-in, no customer row)
   - snapshot each item (name, unit, price, amount) **onto the bill**. Later product edits must never change old bills.
   - deduct stock, **never below 0**, and log a `stockMovements` row (`reason: "Sale B-0001"`). Low or zero stock never blocks a sale, because stock entry may be incomplete.
3. **Saved estimates are immutable.** The only allowed change today is `replaceBillCustomer`
   (the customer cancelled and another took the same parcel): items, totals, number, and stock stay as they are,
   and the old customer is appended to `previousCustomers` (audit trail).
4. No hard delete. A future "cancel/void" must be a status field plus a reversing stock movement, and the number stays used.

## Printed estimate (`src/components/BillView.tsx`)
Shop header (from Settings; blank by default, never pre-filled with the supplier's details) → Est No and
date/time → customer (name, city, phone, address) → `Sl.No | Item | Qty × unit | Rate | Amount` → subtotal,
discount (%) → **Total** → thank-you line. Anything new that a customer must see goes here and
must still fit on A5/A4 portrait.

### Internal-only fields: never printed
`Bill.introducer` (who referred/brought the customer) is for the shop only. It's captured on the Billing screen
(dashed "not printed" input), shown in the app via `BillInternalInfo` (outside `.print-area`, `no-print`), listed and
searchable on the Bills page, and **must never be rendered inside `BillView`**. Tests in `BillView.test.tsx` and
`Billing.ui.test.tsx` guard this. Any future internal field (commission, notes) follows the same pattern.
`replaceBillCustomer` replaces the printed customer details (including address) but keeps the introducer.

## Catalogue facts
- 122 price-list products + 3 combo packs, seeded once (`seedCatalogueOnce`), with Tamil names kept **as printed**.
- `needsReview` + `reviewNote` flag doubtful source data. Preserve it; never "fix" it silently.
- Inactive products are hidden from billing search but kept (old bills reference them).

## Roadmap already promised in the UI ("Next phase" in `App.tsx`)
Stock Management (stock-in entries, movement history) and Customers (list, history per customer).
Likely next asks: cancel/void an estimate, day-end/date-range sales report, payment status (paid/advance/due),
thermal 80 mm print, WhatsApp/PDF share. Each needs a plan that touches domain → data → UI → tests (see `billing-feature`).

## Related skills
`billing-backend` (persistence), `billing-frontend` (UI), `billing-testing`, `billing-feature` (end-to-end workflow), `price-catalogue-update`.
