# Petra ERP — Accounting & Finance Module Prototype

A fully self-contained, browser-based prototype of the Accounting & Finance module described in
`../Resources/ERP Requirement PETRA.accounting.md`, built on the reconciled May 2026 learning dataset
(`learning/03-one-month-dummy-data-model.md`). No dependencies, no server, no build step.

## Run it

**Open [index.html](index.html) directly in any modern browser** (double-click works — it runs from `file://`).
**Start with Event → Double Entry** — 57 chronological July events show the source document,
debit/credit heads, before/after balances, and financial position after each event. The ★ Guided
Data-Flow Tour remains the fastest walkthrough of the reconciled May dataset.

REST view of the same data (JSON Server):

```
node prototype/build-db.mjs                    # regenerate db.json from data + engine
npx json-server prototype/db.json --port 3001  # then GET /journals, /glLines?acct=1100, /trialBalance …
```

Read **[DATA_FLOW_GUIDE.md](DATA_FLOW_GUIDE.md)** alongside — an engineer-oriented map of every
accounting term: where its data is born, what mutates it, the REST query and the UI screen for it.

Programmatic verification:

```
node prototype/validate.mjs   # engine: every month-close gate + exact expected figures
node prototype/smoke.mjs      # UI: renders every screen in both periods and roles
```

## What it demonstrates (mapped to requirement 2.5)

| Requirement | Where in the prototype |
|---|---|
| Event-wise accounting impact | Overview → Event → Double Entry: 57-event BDT 10,00,000 lifecycle, 54 journals, before/change/after head balances, non-posting controls, and 65-rule catalog |
| Configurable, hierarchical COA | Masters → Chart of Accounts (grouped, live balances, subledger control tags) |
| Multi-dimensional accounting (segment/territory/cost center) | Journal lines carry `cc`/`terr` tags; visible in voucher drawers; budget by cost center |
| Automated GL postings from Sales/Purchase/Inventory/Payroll | Transactions screens — every document shows the journals it generated |
| Subsidiary ledgers (customer/vendor/employee/bank) + real-time GL reconciliation | Ledgers screens; reconciliation gates on Period Close |
| Period lock & controlled closing | Control → Period Close (May locked; close/re-open June yourself); posting into a locked period is rejected |
| Budget versions & variance | Reports → Budget / Forecast Variance (Original / Revised / Forecast, utilization bars) |
| AR: auto invoice posting, credit limits, aging | Sales & AR, AR Aging, Outstanding & Credit |
| AP: three-way matching, scheduling, aging | Purchase & AP (match tab on the bill), AP Aging |
| Customer ledger & statements | Customer Ledger (print/CSV export) |
| Bank & cash management | Bank & Cash Book plus imported-statement reconciliation (auto bank-charge posting, daily position, matched/unmatched proof) |
| VAT config, registers, period return | VAT Register & Return; Dimensions & VAT Config |
| Challan 6.3 on demand + customizable format | VAT → Challan 6.3 (Mushak-style, editable header, printable) |
| Payroll integration from HRM | Payroll screen (run → approval JE → disbursement → employee ledger) |
| Financial reports with drill-down | TB, P&L, BS, Cash Flow — every line clicks through to the ledger |
| Aging / outstanding / receivable dashboards | AR/AP Aging, Outstanding & Credit, Dashboard alerts |
| Ratio analysis (liquidity/solvency/efficiency) | Reports → Ratio Analysis (formula + numerator + denominator shown) |
| Role-based access & management portal clone | Topbar Role switcher — Management portal is a read-only reports/ratios view |
| Approval workflows, audit trails | Audit Trail screen; approval trail tab on documents |
| Export-ready reports (Excel/PDF) | Prototype boundary: CSV export and browser print/PDF. Native Excel/PDF generation belongs in the production Spring Boot reporting boundary. |

## The 60-second tour

1. **Event → Double Entry** — select “Local vendor bill A posted,” then “Local vendor bill A paid.” The first creates Inventory/VAT/AP; the second clears AP against Bank without posting purchase expense again.
2. Filter to **Sales + Inventory** and select a partial shipment. One event exposes the separate credit-invoice and fulfilment journals: AR/Sales/VAT plus COGS/Inventory.
3. Open **Posting-rule catalog** for the wider Petra event matrix and explicit SOW/configurable/client-clarification status.
4. **Dashboard** — all May KPIs remain computed live from the original journals. Note the loss-month and budget-overrun alerts.
5. **P&L → click `4010 — Sales Revenue - Stationery`** → its General Ledger → click the `PPT26005001`
   row → the Tally-style voucher opens → *Source Doc* tab → open `INV-001` → *Journals*, *GL Impact*,
   then *Related & Reports* → jump to the Rahim customer statement → AR aging. That is the full
   `report → GL → journal → voucher → source document → subledger → report` chain.
6. **+ Journal Voucher** — try posting into May 2026: the period lock blocks you. Post into June,
   then check June's Trial Balance and the Audit Trail (marked `manual`).
7. **Period Close** — switch the topbar period to Jun 2026, watch all reconciliation gates pass, lock the period,
   then try posting into it. Re-open it afterwards, or hit **Reset demo**.
8. **Role → Management portal** — the requirement's "clone customized accounts portal for
   management": read-only dashboards, statements and ratios only.

## Files

| File | Role |
|---|---|
| `index.html` / `styles.css` | App shell and compact ERP styling (incl. print styles) |
| `data.js` | Seed dataset: COA, dimensions, masters, source documents, journals JE-000..JE-015, budgets |
| `lifecycle-data.js` | Isolated July scenario: 57 business events, 63 source documents, 54 journals, four products, five customers, two LC lifecycles, and 65 posting rules |
| `engine.js` | Pure accounting engine — GL, TB, P&L, BS, CF, subledgers, aging, VAT, inventory, event timeline, ratios, budget, month-close gates, posting validation. Same code runs in browser and Node |
| `app.js` | Screens, drill-down drawer, manual voucher form, CSV export, role/period handling |
| `validate.mjs` | Node harness asserting every gate and the exact figures from the learning model |
| `smoke.mjs` | Headless render test of every screen |
| `build-db.mjs` / `db.json` | JSON Server-compatible REST view: raw collections + flattened `glLines` + derived reports + lineage graph |
| `screen-contract.json` | Machine-readable map of every screen: route, roles, data sources, columns, selectors, drawer tabs, drill targets. **Drift-checked**: `build-db.mjs` fails if the contract disagrees with the screens actually implemented in `app.js` |
| `drilldown-graph.json` | Lineage graph (295 nodes / 530 edges): event → sourceDoc/journal → account → report, plus party edges for subledger membership |
| `validation-summary.json` | Month-close gates for every period + key figures, from the same engine code path as the UI and validate.mjs |
| `DATA_FLOW_GUIDE.md` | Engineer's guide: term → where data is born → what impacts it → REST query → UI screen |
| `PROTOTYPE_PLAN.md` | The implementation plan this build followed (and where it deviates from `learning/PLAN.md`) |

## Scope note (re: read-only)

`learning/PLAN.md` originally scoped a strictly read-only visualizer. This prototype deliberately
goes further because requirement 2.5 mandates *behaviors* (period lock, posting validation,
controlled closing, audit trail) that a read-only viewer cannot demonstrate. Interactive posting is
labeled **advanced demo** in the UI, is validated (balance + open period), and lives only in your
browser's localStorage — the shipped dataset is never modified. See PROTOTYPE_PLAN.md for the full
deviation rationale.

## Deliberate scope limits

- Two financial periods (May closed, June open) — enough to demonstrate period control.
- The separate July lifecycle is read-only and deliberately does not alter the period selector, May/June reports, or localStorage postings.
- July LC, VAT, FX and landed-cost figures are illustrative; policy-sensitive rows are visibly labelled configurable or client clarification.
- Demo state (your posted vouchers, period lock changes, challan header) lives in `localStorage`;
  **Reset demo** in the topbar restores the reconciled baseline.
- Bank reconciliation is assumed matched; Challan 6.3 layout and final VAT rates remain client
  clarifications (flagged in the UI).
- No backend: posting rules run in the browser engine. The engine's function surface
  (`trialBalance`, `arAging`, `reconciliationChecks`, …) is the natural API contract for the real
  Spring Boot services.
