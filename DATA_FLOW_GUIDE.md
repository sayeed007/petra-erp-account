# Petra Accounting — Data-Flow Guide for Engineers

You are an engineer, not an accountant. This guide explains the accounting module as a **data
pipeline**: for every term — where the data is born, which event mutates it, and how to query it
yourself. It pairs with the in-app **Guided Data-Flow Tour** (first item in the sidebar), which
walks the same steps interactively.

## 0. Run the three views of the same data

```bash
# View 1 — UI with drill-down (double-click also works)
start prototype/index.html

# View 2 — REST API over the exact same dataset
node prototype/build-db.mjs                       # regenerate db.json (already committed)
npx json-server prototype/db.json --port 3001     # v1 syntax
# classic: npx json-server@0.17 --watch prototype/db.json -p 3001

# View 3 — programmatic proof that everything reconciles
node prototype/validate.mjs
```

Useful queries once json-server is up (all standard json-server filters work):

```
GET /journals                     all 16 postings of May
GET /journals/JE-001              one journal with its lines
GET /glLines?acct=1100            every GL line hitting Accounts Receivable
GET /glLines?journalId=JE-012     the payroll journal, line by line
GET /glLines?party=CUST-001       everything that touched Rahim
GET /sourceDocs/INV-001           the invoice document with its links
GET /customerLedgers/CUST-001     Rahim's statement (opening, rows, closing)
GET /accounts/1100                AR control account with computed balance
GET /trialBalance                 derived: must total 1314500 = 1314500
GET /profitAndLoss  /balanceSheet  /cashFlow  /ratios  /reconciliation
GET /lineageEdges?from=INV-001    the drill-down graph, machine-readable
GET /lifecycleEvents              57 July business events with before/after head balances
GET /lifecycleJournals            54 generated journals for the lifecycle
GET /lifecyclePostingRules        65-event accounting rule catalog
GET /lifecycleClosing/2026-07     locked July closing-position proof
```

## 1. The mental model (event sourcing)

| Accounting term | Engineering equivalent | In this dataset |
|---|---|---|
| Source document | Domain event / command | `sourceDocs` — INV-001, BILL-001, PAYRUN-2026-05 … |
| Posting rule | Event handler that emits a transaction | hardwired per doc type (invoice → Dr AR / Cr Sales / Cr VAT) |
| Journal entry | An atomic, validated transaction | `journals` — invariant: Σdebits = Σcredits, enforced at post time |
| GL line | A row in the append-only fact table | `glLines` — 45 rows are the WHOLE month; everything else derives from them |
| Account (COA) | Typed partition key of the fact table | `accounts` — 24 keys with type asset/liability/equity/revenue/expense |
| Account balance | `SUM(dr) - SUM(cr)` over its lines | `accounts/{code}.balance` — displayed by "normal side" |
| Subledger | Materialized view partitioned by party | `customerLedgers`, `vendorLedgers`, `bankLedgers` |
| Control account | The consistency check for that view | GL 1100 must equal Σ customer closings (23,500 = 23,500) |
| Trial Balance | Global checksum | `trialBalance` — both sides 13,14,500 |
| Financial statements | Aggregation queries with a WHERE clause | P&L = period activity of P&L accounts; BS = cumulative of BS accounts |
| Period lock | Immutability boundary on the log | `periods` — May closed (rejects writes), June open |
| Drill-down | Foreign keys walked backwards | `lineageEdges` — doc→doc, doc→journal, journal→account/party |

**Debits and credits are not "plus and minus".** Every account balance is literally
`Σdr − Σcr`; the account's *type* decides which sign is "normal". Memorize one table:

| Type | Increase | Decrease | Report |
|---|---|---|---|
| Asset (bank, AR, inventory, VAT input) | **Dr** | Cr | Balance Sheet |
| Liability (AP, VAT output, salary payable) | **Cr** | Dr | Balance Sheet |
| Equity (capital, retained profit) | **Cr** | Dr | Balance Sheet |
| Revenue (sales) | **Cr** | Dr | P&L |
| Expense (COGS, salary, charges) | **Dr** | Cr | P&L |

Why does it work? Because every journal balances, the identity
`Assets = Liabilities + Equity (+ Revenue − Expenses)` can never break — it's the invariant the
whole system rides on.

### Event-first lifecycle visualizer

`PetraLifecycleData` is an isolated BDT 10,00,000 July scenario. It never mutates the reconciled
May/June dataset. `eventTimeline('2026-07')` processes the 57 business events in sequence and
returns, for every event:

- source documents and generated journals;
- `posting`, `reversal`, or `non-posting` classification;
- debit/credit totals and the balance invariant;
- each affected head's normal-side balance before, change, and after;
- cash, AR, AP, inventory, profit, assets, liabilities, equity, and Trial Balance after the event.

The key distinction is recognition versus settlement. A matched vendor bill creates Inventory,
VAT Input, and AP. Paying that bill later debits AP and credits Bank — it does **not** create the
purchase or expense a second time. Likewise, physical fulfilment creates COGS/Inventory while the
credit invoice creates AR/Sales/VAT. The UI groups linked journals under one business event without
collapsing those accounting triggers.

The final derived position is: Bank 7,26,175; Petty Cash 20,000; AR 2,08,895; AP 35,000;
Inventory 1,17,000; VAT payable 6,270; profit 90,300; and Trial Balance
16,09,770 debit = 16,09,770 credit.

## 2. The month as a pipeline — 14 steps

For each step: **event → posting rule → what changed → query it**. Same order as the in-app tour.

| # | Event (source) | Journal | Posting rule (why) | Query the effect |
|---|---|---|---|---|
| 1 | Opening balances `OPEN-2026-05` | JE-000 | Dr bank/cash/inventory (assets you own), Cr equity 10,50,000 (where they came from) | `/trialBalance` already balances |
| 2 | Credit sale `INV-001` (after demand DEM-001 approval + gate pass GP-001) | JE-001 | Dr AR 1,15,000 (claim = asset), Cr Sales 1,00,000 (earned), Cr VAT Output 15,000 (collected FOR the state = liability, never income) | `/glLines?journalId=JE-001`, `/customerLedgers/CUST-001` |
| 3 | Goods left warehouse `GP-001` | JE-002 | Dr COGS 60,000 (cost consumed), Cr Inventory 60,000 (asset out). Price 100 went to revenue, cost 60 to COGS — the gap IS gross profit | `/inventoryMovement/PROD-STN-PEN` |
| 4 | Partial receipt `RCPT-001` | JE-003 | Dr Bank 80,000, Cr AR 80,000. **No revenue** — asset swap only | `/bankLedgers/BANK-CBL-001` |
| 5 | Vendor bill `BILL-001` after 3-way match with PO-001 + GRN-001 | JE-004 | Dr Inventory 1,10,000 (buying stock is NOT expense), Dr VAT Input 16,500 (recoverable = asset), Cr AP 1,26,500 (owed) | `/sourceDocs/BILL-001` (see `threeWayMatch`) |
| 6 | Vendor payment `APPAY-001` | JE-005 | Dr AP 70,000 (owe less — debit DECREASES a liability), Cr Bank | `/vendorLedgers/VEND-001` → closing 56,500 |
| 7 | Food sale `INV-002` + `GP-002` + full receipt `RCPT-002` | JE-006/7/8 | Same pattern as 2–4, Food segment, settled in full | `/glLines?party=CUST-002` — nets to zero |
| 8 | Return `RET-001` → credit note `CN-001` | JE-009/10 | Dr Sales Return 10,000 (contra account — visible, not netted), Dr VAT Output 1,500 (give VAT back), Cr AR 11,500; restock: Dr Inventory 6,000, Cr COGS 6,000 | `/vatRegister` (negative line), `/profitAndLoss` |
| 9 | Damage write-off `ADJ-001` (approved) | JE-011 | Dr Damage Expense 5,000, Cr Inventory 5,000 — unsellable stock can't stay an asset | `/reconciliation` (inventory still ties) |
| 10 | Payroll approval `PAYRUN-2026-05` | JE-012 | Dr expenses 1,29,000 (gross + employer PF + gratuity); Cr Salary Payable 1,10,000 **net**, PF 12,000, Tax 4,000, Gratuity 3,000. Withheld money is a DEBT, and expense ≠ cash | `/sourceDocs/PAYRUN-2026-05` (slips sum to the journal) |
| 11 | Salary disbursement `SALPAY-2026-05` | JE-013 | Dr Salary Payable 1,10,000 (clear debt), Cr Bank. Expense was step 10; this is only settlement | `/glLines?acct=2210` — nets to 0 |
| 12 | Bank charge `BANKCHG-001` | JE-014 | Dr Bank Charge 1,200, Cr Bank (auto-posted) | `/bankLedgers/BANK-CBL-001` → 4,90,800 |
| 13 | VAT close `VATCLOSE-2026-05` | JE-015 | Dr VAT Output 25,500 (zero it), Cr VAT Input 16,500 (zero it), Cr Net VAT Payable 9,000 — the return amount | `/vatRegister`, `/accounts/2120` |
| 14 | **Month close** — no journal | — | Reconciliation gates (including imported bank-statement matching), then the period is locked (writes rejected) | `/reconciliation` — all `pass: true` |

## 3. Term index — where the data comes from, what impacts it

| Term | Born from | Mutated by | Query | UI screen |
|---|---|---|---|---|
| Chart of Accounts | setup (master data) | controlled maintenance only | `/accounts` | Masters → COA |
| Cost center / territory / segment | setup; tagged on journal lines | every tagged posting | `/glLines?costCenter=CC-HR` | dimension tags in voucher drawers |
| Source document | business event in Sales/Purchase/Inventory/HRM | approval workflows change status; **never** edited after posting | `/sourceDocs` | Transactions screens |
| Journal / voucher | posting rule applied to a source doc | append-only; reversals are NEW journals (see CN-001) | `/journals` | Journal Vouchers |
| GL line | journal lines flattened | never — atomic facts | `/glLines` | GL drill from any report |
| Account balance | derived: Σdr−Σcr per account | every journal touching it | `/accounts/{code}` | General Ledger |
| AR (receivable) | invoice posts Dr 1100 | receipts (Cr), credit notes (Cr) | `/glLines?acct=1100` | Customer Ledger, AR Aging |
| AP (payable) | vendor bill posts Cr 2000 (only after 3-way match) | payments (Dr), debit notes | `/glLines?acct=2000` | Vendor Ledger, AP Aging |
| Customer/vendor/bank ledger | party-tagged GL lines | same events as AR/AP/bank | `/customerLedgers/{id}` | Ledgers group |
| Control-account reconciliation | derived check | breaks only if a posting misses its party tag | `/reconciliation` | Period Close gates |
| Invoice | approved demand → invoice | settled by receipts/credit notes (allocation, not edit) | `/sourceDocs?type=invoice` | Sales & AR |
| Receipt | customer payment | allocates against invoices; releases credit limit | `/sourceDocs?type=receipt` | Sales & AR |
| Credit note | approved return | reverses revenue+VAT+AR; may restock inventory | `/sourceDocs/CN-001` | Sales & AR |
| GRN | goods accepted at warehouse | none after posting; feeds the match | `/sourceDocs/GRN-001` | Purchase & AP |
| Three-way match | PO qty/price vs GRN qty vs bill amount | mismatch → approval workflow, AP blocked | `/sourceDocs/BILL-001` | bill drawer, match tab |
| COGS | gate-pass issue at standard cost | returns reverse it (Cr) | `/glLines?acct=5010` | P&L |
| Inventory value | opening + GRN/bill in − issues/damage out | every stock movement with value | `/inventoryMovement` | Inventory & Valuation |
| VAT output | sales invoices (Cr 2110) | credit notes (Dr), month-end close (zeroed) | `/vatRegister` | VAT Register |
| VAT input | vendor bills (Dr 1410) | close consumes it against output | `/vatRegister` | VAT Register |
| Net VAT payable | the close journal only | remittance to NBR (next month) | `/accounts/2120` | VAT Return, BS |
| Challan 6.3 | generated per invoice on demand | header/format configurable | — | VAT → Challan 6.3 |
| Payroll expense & liabilities | HRM run approved by Finance | disbursement clears net pay; remittances clear PF/tax | `/glLines?journalId=JE-012` | Payroll |
| Trial Balance | derived: all account balances | any posting | `/trialBalance` | Reports → TB |
| P&L | derived: **period activity** of revenue/expense accounts | postings dated in the period | `/profitAndLoss` | Reports → P&L |
| Balance Sheet | derived: **cumulative** balances of asset/liability/equity + current P&L result | everything | `/balanceSheet` | Reports → BS |
| Cash Flow | derived: journals touching cash accounts only | receipts/payments/charges (accruals excluded) | `/cashFlow` | Reports → CF |
| Aging | derived: open invoices/bills minus allocations, bucketed by due date | receipts/payments/credit notes | `/arAging`, `/apAging` | Aging reports |
| Credit limit / exposure | customer master + same open items as aging | invoices consume, receipts release | `/creditExposure` | Outstanding & Credit |
| Budget vs actual | budget versions vs period GL activity | postings on budgeted accounts | `/budgets` | Reports → Budget |
| Ratios | derived from BS/P&L/aging with visible formulas | anything that moves those reports | `/ratios` | Reports → Ratios |
| Period lock | close workflow after gates pass | authorized re-open only | `/periods` | Control → Period Close |
| Audit trail | postedBy/postedAt on journals + approval trails on docs | every action appends | `/journals`, `/sourceDocs?type=demand` | Control → Audit Trail |

## 4. Verify it yourself (recommended exercises)

1. **Recompute AR from atoms:** `GET /glLines?acct=1100` → Σdr − Σcr = 115000+92000 − (80000+92000+11500) = **23,500**. Now `GET /accounts/1100` and `GET /customerLedgers` — all three must agree. That's control-account reconciliation.
2. **Recompute net profit:** `GET /glLines` filtered to accounts 4xxx/5xxx/6xxx, sum by the P&L sign convention → **−69,200**. Compare `/profitAndLoss.netProfit` and the equity section of `/balanceSheet` (same number appears as "current period loss" — that's how P&L flows into BS).
3. **Trace one rupee of VAT:** `/sourceDocs/INV-001` (vat: 15000) → `/glLines?acct=2110` (15000 + 12000 − 1500 = 25500) → `/vatRegister` → JE-015 → `/accounts/2120` = **9,000**.
4. **Walk the lineage graph:** `GET /lineageEdges?from=INV-001` then follow each `to` — you'll reach DEM-001, GP-001, RCPT-001, CN-001, JE-001, JE-002 without ever guessing.
5. **Break the invariant (in the UI):** try posting an unbalanced voucher, or any voucher into May — both rejected. Post a balanced one into June, rerun `node prototype/validate.mjs`: still all green, because June's TB includes your posting and still balances.

## 5. Field notes

- `glLines` (45 rows) is the entire month. If you ever wonder "where does this report number come
  from", the answer is always: a filter + a sum over `glLines`. There is no other data path.
- P&L uses period *activity*; Balance Sheet uses *cumulative* balances. That single WHERE-clause
  difference is why they're different reports.
- Cash Flow ≠ P&L: May shows a −69,200 loss but only −9,200 cash decline, because unpaid AP
  (56,500), VAT (9,000) and payroll liabilities (19,000) are accrued in P&L/BS but haven't left the
  bank yet. Query `/cashFlow` next to `/profitAndLoss` to see it side by side.
