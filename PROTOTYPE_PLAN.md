# Petra Accounting & Finance Module — Prototype Implementation Plan

Author: Claude (generated 2026-07-04)
Requirement source: `../Resources/ERP Requirement PETRA.accounting.md` (section 2.5 of the full ERP requirement)
Dataset source: `learning/03-one-month-dummy-data-model.md` (reconciled May 2026 month)

## Relationship to learning/PLAN.md and learning/Agent_PLAN.md

Those plans proposed a generator script that emits a read-only "drill-down visualizer" under
`learning/generated/`. This plan deliberately deviates:

1. **Prototype, not just visualizer.** The requirement (2.5) is an accounting *module*. The
   prototype therefore includes interactive behaviors — manual journal voucher entry with
   debit/credit validation, period-lock enforcement, role-based portal views, VAT close, budget
   vs actual, Challan 6.3 (Mushak) generation, CSV export — not only static drill-down.
2. **Direct source files, no generator indirection.** The app lives in `prototype/` as plain
   `index.html + styles.css + data.js + engine.js + app.js`. A generator that string-builds these
   files adds a layer with no benefit at prototype stage.
3. **Reports are computed, never hardcoded.** The learning docs' TB/P&L/BS/CF figures are used as
   *expected values* in the validation harness, while the app derives every report live from the
   journal store. This proves the posting-rule → GL → report chain actually works.

What is kept from the old plans: the May 2026 dataset and stable IDs (`INV-001`, `JE-001`,
`BILL-001`, `PAYRUN-2026-05`…), the drill-down chain as the core UX
(`report → GL account → journal → voucher → source document`), the reconciliation gates as
hard-fail checks, and "open index.html directly in a browser, Node built-ins only".

## Architecture

```
prototype/
  index.html        app shell (sidebar nav, topbar, drawer, modals)
  styles.css        compact ERP styling, print styles for vouchers/challan
  data.js           seed dataset  -> globalThis.PetraData
  engine.js         pure accounting engine -> globalThis.PetraEngine (browser + Node)
  app.js            routing, screens, drill-down drawer, forms, exports
  validate.mjs      Node harness: runs every reconciliation gate, exits non-zero on failure
  README.md         how to run, tour script, acceptance path
```

- No external dependencies, no network calls, no build step. `file://` double-click works.
- `engine.js` is UI-free and attached to `globalThis`, so `validate.mjs` runs the exact same
  code Node-side that the browser runs.
- User-posted vouchers persist to `localStorage` (key `petra-proto-journals`) with a
  "Reset demo data" action.

## Data model (data.js)

- **Periods**: 2026-05 (closed/locked), 2026-06 (open) — demonstrates period lock.
- **COA**: 24 accounts from the learning model, each tagged with type, statement section,
  normal side, subledger binding (customer/vendor/bank/employee), cash-equivalence.
- **Dimensions**: cost centers, territories; journal lines carry optional dimension tags.
- **Masters**: 2 customers (credit limits), 1 vendor, 2 products, 2 cash/bank accounts,
  3 employees (salary structures that sum exactly to the payroll journal).
- **Source documents** (with cross-links for lineage): demand → gate pass → invoice → receipt,
  PO → GRN → vendor bill (three-way match data) → payment, return → credit note, damage
  adjustment, payroll run (employee slips), salary disbursement, bank charge, VAT close.
- **Journals**: JE-000 (opening) + JE-001..JE-015, every line referencing account + source doc,
  party-tagged where a subledger applies.
- **Budgets**: Original + Revised versions for May 2026 by account/cost center.

## Engine (engine.js)

Pure functions over `(accounts, journals, sourceDocs)`:

ledger(account), trialBalance(), profitAndLoss(), balanceSheet(), cashFlow(),
customerLedger/vendorLedger/bankLedger/employeeLedger, arAging/apAging (invoice-level
allocation), vatRegister(), inventoryMovement(), ratios() (liquidity / solvency / efficiency,
each with formula + numerator + denominator), budgetVsActual(version),
reconciliationChecks() (month-close gates including bank-statement matching), postJournal() (balance + period-lock +
account-existence validation), creditExposure().

## UI surfaces (app.js)

| Group | Screens |
|---|---|
| Overview | Dashboard (KPIs, alerts, month-close status), Source-to-Report flow map |
| Masters | Chart of Accounts (hierarchy + balances), Cost centers/territories, VAT config |
| Transactions | Journal vouchers (list, Tally-style voucher view, **new manual JV form**), Sales (demands, invoices, receipts, credit notes), Purchase (PO/GRN/bill three-way match, payments), Inventory (movement + valuation), Payroll (run, slips, employee ledger) |
| Ledgers | General Ledger drill, Customer ledger/statement, Vendor ledger, Bank & cash book |
| VAT | VAT register, VAT return, Challan 6.3 (Mushak-style, printable, customizable header) |
| Reports | Trial Balance, P&L, Balance Sheet, Cash Flow, AR/AP aging, Outstanding & credit exposure, Budget vs Actual, Ratio analysis |
| Control | Period close gate checklist (live checks), Audit trail |

Cross-cutting: every amount with lineage opens a right-side drawer
(Summary / Source document / Journal lines / GL impact / Subledger impact / Report impact /
Drill next). Role switcher: **Accounts** (full) vs **Management portal** (read-only clone:
dashboards + reports + ratios only — requirement "clone customized accounts portal for
management"). CSV export on all reports; print stylesheet for voucher/statement/challan.
Numbers formatted in lakh-grouping (en-IN) to match Petra's existing Tally outputs.

## Acceptance

1. `node prototype/validate.mjs` → all gates pass (journal balance, TB 1,314,500 = 1,314,500,
   AR 23,500, AP 56,500, inventory 501,000, VAT 9,000, cash 540,800, BS 1,065,300, lineage
   integrity: every journal ref resolves to a source doc, every doc link resolves).
2. Open `prototype/index.html` → drill path: P&L Revenue → GL 4010 → JE-001 → INV-001 →
   Rahim customer ledger → AR aging.
3. Post a manual JV dated 2026-05-xx → blocked (period locked). Same JV dated 2026-06-xx →
   posts, appears in June GL, TB stays balanced.

## Implemented extension — event-to-double-entry lifecycle

The read-only `#/lifecycle` surface adds an isolated July 2026 scenario without replacing the
reconciled May/June model:

- 57 chronological business events, including explicit operational controls with no GL entry.
- 54 balanced journals and 63 source documents covering opening capital, two local purchases,
  two LC imports, six partial fulfilments/invoices to five customers, returns, collections,
  vendor payments, payroll, petty cash, fixed assets, accruals, prepayments, bank activity,
  VAT netting, and depreciation.
- `eventTimeline(periodId)` derives every affected head's debit, credit, normal-side balance
  before/change/after, and the financial-position snapshot after each event.
- A 65-rule event catalog distinguishes SOW-confirmed behavior, configurable accounting policy,
  and client clarification.
- Locked assertions prove Bank 7,26,175; Petty Cash 20,000; AR 2,08,895; AP 35,000;
  Inventory 1,17,000; VAT 6,270; profit 90,300; TB 16,09,770 = 16,09,770; and
  Balance Sheet 11,47,070 = 11,47,070.
