---
name: price-catalogue-update
description: Updating the crackers price list or catalogue, for example a new season's supplier price list (Excel/PDF), new products, rate changes, Tamil names, or review flags. Use when regenerating src/data/catalogue.json, editing scripts/build_catalogue.py, or helping existing installs pick up new prices.
---

# Price catalogue updates

The supplier publishes a new price list each season. Two paths exist, and they serve different users:

## A. Shop owner on an existing install (most common): no code change needed
Products page → **Import Excel** with the supplier Excel/CSV. `planImport` matches by Cd.No, then by name+unit, shows a
preview of adds and updates, updates name/category/Tamil name/price/unit, and **never touches stock**. Old estimates are
unaffected (they store snapshots). Recommend taking a backup in Settings first.

## B. Changing the seed shipped with the app (fresh installs)
1. Get the new Excel (sheets `Products`: Cd.No, Category, Name, Rate, Unit, Page, Note; and `Combo Packs`).
2. Update `scripts/build_catalogue.py`:
   - the `T` block: Tamil names **exactly as printed**, one `serial|name` per line (the PDF text layer uses a legacy
     font encoding, so read Tamil from the rendered page, not by copy-paste);
   - `REVIEW`: anything doubtful (odd units, English/Tamil mismatch, typos), with a short note for the owner;
   - the count assertions (`len(tamil)`, `len(out)`).
3. `npm run catalogue -- <path/to.xlsx>` (needs `python3` + `openpyxl`). This writes `src/data/catalogue.json`.
4. Update the tests that pin catalogue facts (`db.test.ts` count 125, `Billing.ui.test.tsx` Cd.No 1 Kuruvi ₹23, search tests).
5. `npm run check`.

Remember: `seedCatalogueOnce` runs only on the first launch (guarded by `settings.catalogueSeeded`), so changing
the JSON does **not** update existing installs. Point those users to path A, or to the "Restore missing catalogue items" button
(`addMissingCatalogueItems`, which adds only and never edits).

## Rules
- Preserve the source as printed. Flag doubts with `needsReview`; don't "correct" names or units silently.
- Don't invent combo contents or stock figures (stock starts at 0).
- Never copy the supplier's shop name/address into Shop Details.
