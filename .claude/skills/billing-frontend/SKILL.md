---
name: billing-frontend
description: UI conventions for the crackers billing PWA (React 19 + TypeScript + Tailwind 3). Use when building or changing pages, components, the billing counter screen, forms, tables, modals, the printed estimate layout, navigation, Tamil text display, or PWA/offline behaviour.
---

# Frontend conventions

Users are shop staff at a busy counter, often on a low-end laptop or tablet, replacing a pen-and-paper
estimate pad. Speed, big clear totals, and no surprises matter more than visual flourish.

## Structure
- `src/App.tsx`: no router. Pages are registered in the `PAGES` map (label + component); `COMING` lists the "Next phase" items. Add a page there (and remove it from `COMING` when built).
- `src/pages/*.tsx`: one screen each. `src/components/`: shared pieces. `src/components/ui.tsx`: the design kit.
- Reuse from `ui.tsx`: `btnPrimary`, `btnGhost`, `input`, `Modal`, `Field`, `Badge`. Don't invent new button or input styles; extend `ui.tsx` if something is missing.
- Brand: red-700 primary, slate neutrals, white cards with `rounded-lg border border-slate-200`. Tailwind utilities only, with no CSS files beyond `index.css` (print rules).

## Data in components
- Read with `useLiveQuery(() => db.table..., [])` so screens update live. Handle `undefined` (still loading).
- Write only through repo functions (`saveBill`, `updateProduct`...), see `billing-backend`. Wrap them in try/catch and show `err.message` in a `role="alert"` element.
- Keep pure logic out of components: put it in `src/lib/` so it can be unit-tested.

## Forms and numbers
- Numeric inputs keep **string** state; parse with a helper (`n()` in Billing.tsx) and validate on render.
  Invalid → red border (`border-red-500`) and a short message; disable the primary action instead of letting the save fail.
- `inputMode="numeric"` for qty, `"decimal"` for rates and percentages.
- Money is always rendered with `formatINR`; dates with `toLocaleDateString('en-IN')` / `toLocaleString('en-IN')`.

## The billing counter (src/pages/Billing.tsx): protect the keyboard flow
Layout top-to-bottom mirrors the paper estimate: customer name / phone / city (autofocus on name) → item rows →
"next item" search box **directly under the last row** (outside the scrolling table wrapper so its dropdown isn't clipped) → totals.
Keys: **Enter** moves name → phone → city → search. Type Cd.No or English/Tamil name → **Enter** adds the first match →
focus jumps to that line's Qty (pre-selected, so typing replaces it) → **+/−** step the qty → **Enter/Esc** returns to the search row
below the items. Clear / New bill focuses the customer name again.
**Arrow keys navigate, they never change values** (user decision): ↑ in the search box jumps to the LAST entered line's Qty;
inside rows ↑/↓ move to the same box (Qty or Rate) on the previous/next line; ↓ on the last line returns to search.
All row keys live in ONE `onRowKey` handler on the `<tr>` (keys bubble up from the Qty/Rate inputs and the −/+/Remove
buttons), so they react wherever the row is pointed. Don't add key handlers on the inner inputs, because a key would act twice.
Enter on a pointed row edits its qty; Enter in an input returns to search; Enter on a button keeps its click; Esc → search.
**Delete** removes a line: each `<tr>` is focusable (click it, or be in its Qty/Rate box) and handles the Delete key
(Backspace still edits numbers). After removal the cursor goes to the next line's Qty, else the previous one, else search;
the target is decided inside the `setLines` updater so fast repeated Deletes never focus a removed row.
Adding the same product again increments its qty. The `+`/`−` buttons and keys never go below 1. Any change here must keep this
loop working without a mouse; `src/test/Billing.ui.test.tsx` checks it.

## Accessibility = testability
Every interactive control needs a stable `aria-label` or a `<Field label>`; tests query by label
(`getByLabelText('Discount percent')`). Don't rename existing labels without updating the tests.
Dialogs use `Modal` (`role="dialog"`).

## Printing
- The only printable layout is `BillView`, wrapped in `.print-area`. Everything else is hidden in print by `index.css`.
  Mark on-screen-only controls inside modals with `no-print`. Print = `window.print()` (the user can "Save as PDF").
- Keep the estimate black-on-white, `tabular-nums`, and readable at A5. A thermal 80 mm layout, if requested, should be a
  variant of `BillView` with its own print CSS, not a second source of totals.

## Tamil and text
- Show `tamilName` alongside the English name where products are listed; search already matches Tamil.
- Copy is plain shop-owner English ("Add at least one item."), never technical errors.
- Keep the customer-facing term **Estimate / Est No** (see `billing-domain`).

## PWA and performance
- The service worker only runs in `npm run build && npm run preview`, not in `dev`. Test offline behaviour there.
- Heavy libraries are loaded lazily (`await import('xlsx')`). Keep the main bundle lean.
- New static assets must match the workbox `globPatterns` in `vite.config.ts` to be available offline.

## Done means
`npm run check` passes, and for UI or print changes, `npm run build` too. Then use the `run` skill (or `npm run dev`) to check the flow in a browser, including the print preview.
