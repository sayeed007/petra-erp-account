/* Generates the agent-readable export layer from the same data + engine the UI uses:
     db.json                  JSON Server-compatible REST view (raw + derived collections)
     screen-contract.json     machine-readable map of every screen (drift-checked vs app.js)
     drilldown-graph.json     lineage graph: nodes + edges through to the reports
     validation-summary.json  month-close gates and key figures per period
   Usage:  node prototype/build-db.mjs   (exits 1 if the screen contract drifts from app.js)
   Serve:  npx json-server prototype/db.json --port 3001            (v1)
           npx json-server@0.17 --watch prototype/db.json -p 3001   (classic) */
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import './data.js';
import './lifecycle-data.js';
import './engine.js';

const { PetraData, PetraLifecycleData, PetraEngine } = globalThis;
const eng = PetraEngine.create(PetraData);
const lifecycleEng = PetraEngine.create(PetraLifecycleData);
const P = '2026-05';
const LP = '2026-07';
const here = dirname(fileURLToPath(import.meta.url));

/* ================= screen contract (kept in sync with app.js by the drift check below) ================= */
const DRAWERS = {
  journal: { tabs: ['Voucher', 'GL Impact', 'Source Doc', 'Drill Next'], opens: 'Tally-style voucher with lines, dims, party tags' },
  sourceDoc: { tabs: ['Summary', 'Journals', 'GL Impact', 'Related & Reports'], opens: 'document with items, approvals, allocations, 3-way match where applicable' }
};
const BOTH = ['accounts', 'management'], ACC = ['accounts'];
const SCREEN_CONTRACT = [
  { id: 'tour', route: '#/tour', title: 'Guided Data-Flow Tour', group: 'Overview', roles: BOTH, dataSources: ['static TOUR steps', 'sourceDocs', 'journals'], rowDrill: 'chips → sourceDoc/journal drawers', drillTargets: ['#/tb', '#/bs', '#/pnl', '#/cf', '#/custled', '#/araging', '#/vat', '#/challan', '#/inventory', '#/budget', '#/payroll', '#/bank', '#/gl', '#/close', '#/purchase', '#/vendled', '#/apaging', '#/ratios'] },
  { id: 'lifecycle', route: '#/lifecycle?view={timeline|catalog}', title: 'Event → Double Entry Impact', group: 'Overview', roles: BOTH, dataSources: ['PetraLifecycleData.events', 'eventTimeline(2026-07)', 'postingRules', 'lifecycle closing reports'], selectors: ['view', 'module', 'posting status', 'account head', 'event search'], columns: ['Step', 'Event', 'Trigger document', 'Posting status', 'Account head', 'Debit', 'Credit', 'Balance before', 'Balance after', 'Financial effect'], rowDrill: 'event selection; lifecycle sourceDoc/journal drawers', exportsCsv: true, drillTargets: ['#/lifecycle'] },
  { id: 'dashboard', route: '#/dashboard', title: 'Accounting Overview', group: 'Overview', roles: BOTH, dataSources: ['profitAndLoss', 'balanceSheet', 'cashFlow', 'arAging', 'apAging', 'inventoryMovement', 'reconciliationChecks', 'budgetVsActual', 'creditExposure', 'journals'], rowDrill: 'recent vouchers → journal drawer', drillTargets: ['#/cf', '#/bank', '#/araging', '#/custled', '#/apaging', '#/vendled', '#/inventory', '#/pnl', '#/vat', '#/close'] },
  { id: 'flow', route: '#/flow', title: 'Source → Report Flow', group: 'Overview', roles: BOTH, dataSources: ['static flow definitions', 'sourceDocs'], rowDrill: 'steps → sourceDoc drawer or navigate', drillTargets: ['#/custled', '#/araging', '#/pnl', '#/vat', '#/vendled', '#/apaging', '#/inventory', '#/payroll', '#/tb', '#/bs', '#/cf', '#/close'] },
  { id: 'coverage', route: '#/coverage', title: 'Accounting Requirement Coverage', group: 'Overview', roles: BOTH, dataSources: ['Resources/ERP Requirement PETRA.accounting.md', 'static traceability matrix'], drillTargets: ['#/coa', '#/gl', '#/budget', '#/araging', '#/bankrec', '#/vat', '#/payroll', '#/tb', '#/close', '#/journals'] },
  { id: 'coa', route: '#/coa', title: 'Chart of Accounts', group: 'Masters', roles: ACC, dataSources: ['accounts', 'balanceOf'], columns: ['Code', 'Account', 'Group', 'Normal', 'Balance'], rowDrill: 'navigate #/gl?acct=', exportsCsv: true, drillTargets: ['#/gl'] },
  { id: 'dims', route: '#/dims', title: 'Dimensions & VAT Config', group: 'Masters', roles: ACC, dataSources: ['costCenters', 'territories', 'vatConfig', 'banks'], drillTargets: ['#/gl'] },
  { id: 'journals', route: '#/journals', title: 'Journal Vouchers', group: 'Transactions', roles: ACC, dataSources: ['journals'], columns: ['ID', 'Date', 'Voucher No', 'Type', 'Source ref', 'Narration', 'Amount', 'Posted by'], rowDrill: 'journal drawer', exportsCsv: true, actions: ['new manual JV (advanced demo; validated + period-locked)'] },
  { id: 'gl', route: '#/gl?acct={code}', title: 'General Ledger', group: 'Ledgers', roles: ACC, dataSources: ['ledger(acct, period)'], selectors: ['account'], columns: ['Date', 'Voucher', 'Source ref', 'Narration', 'Debit', 'Credit', 'Balance'], rowDrill: 'journal drawer', exportsCsv: true },
  { id: 'sales', route: '#/sales', title: 'Sales & AR Documents', group: 'Transactions', roles: ACC, dataSources: ['sourceDocs: demand/invoice/receipt/credit-note'], rowDrill: 'sourceDoc drawer', drillTargets: ['#/custled', '#/araging'] },
  { id: 'purchase', route: '#/purchase', title: 'Purchase & AP Documents', group: 'Transactions', roles: ACC, dataSources: ['sourceDocs: po/grn/bill/ap-payment'], rowDrill: 'sourceDoc drawer (bill drawer shows three-way match)', drillTargets: ['#/vendled', '#/apaging'] },
  { id: 'inventory', route: '#/inventory', title: 'Inventory & Valuation', group: 'Transactions', roles: ACC, dataSources: ['inventoryMovement'], columns: ['Ref', 'Movement', 'Qty in/out', 'Value in/out', 'Closing qty/value'], rowDrill: 'sourceDoc drawer', drillTargets: ['#/gl'] },
  { id: 'payroll', route: '#/payroll?emp={id}', title: 'Payroll (HRM)', group: 'Transactions', roles: ACC, dataSources: ['sourceDocs: payroll-run/salary-payment', 'employeeLedger'], selectors: ['employee'], rowDrill: 'slips navigate; liabilities → #/gl', drillTargets: ['#/gl', '#/pnl'] },
  { id: 'custled', route: '#/custled?id={customerId}', title: 'Customer Ledger & Statement', group: 'Ledgers', roles: ACC, dataSources: ['customerLedger', 'creditExposure'], selectors: ['customer'], columns: ['Date', 'Ref', 'Voucher', 'Description', 'Charge', 'Payment/credit', 'Balance'], rowDrill: 'journal drawer', exportsCsv: true, actions: ['print statement'] },
  { id: 'vendled', route: '#/vendled?id={vendorId}', title: 'Vendor Ledger', group: 'Ledgers', roles: ACC, dataSources: ['vendorLedger'], selectors: ['vendor'], columns: ['Date', 'Ref', 'Voucher', 'Description', 'Bill', 'Payment', 'Balance'], rowDrill: 'journal drawer', exportsCsv: true },
  { id: 'bank', route: '#/bank?id={bankId}', title: 'Bank & Cash Book', group: 'Ledgers', roles: ACC, dataSources: ['bankLedger', 'balanceOf(cash accounts)'], selectors: ['bank'], columns: ['Date', 'Ref', 'Voucher', 'Description', 'Inflow', 'Outflow', 'Balance'], rowDrill: 'journal drawer', exportsCsv: true },
  { id: 'bankrec', route: '#/bankrec?id={bankId}', title: 'Bank Reconciliation', group: 'Ledgers', roles: ACC, dataSources: ['bankStatements', 'bankReconciliation'], selectors: ['bank'], columns: ['Date', 'Bank reference', 'Description', 'Inflow', 'Outflow', 'Book voucher', 'Status'], rowDrill: 'matched row → journal drawer', exportsCsv: true, drillTargets: ['#/bank', '#/close'] },
  { id: 'vat', route: '#/vat', title: 'VAT Register & Return', group: 'VAT', roles: BOTH, dataSources: ['vatRegister', 'balanceOf(2120)', 'periodMovement(2120)'], columns: ['Date', 'Ref', 'Party', 'Type', 'Output VAT', 'Input VAT'], rowDrill: 'sourceDoc drawer', exportsCsv: true, drillTargets: ['#/challan'] },
  { id: 'challan', route: '#/challan?inv={invoiceId}', title: 'Challan 6.3 (Mushak)', group: 'VAT', roles: ACC, dataSources: ['sourceDocs: invoice', 'products', 'customers'], selectors: ['invoice'], actions: ['customize header (localStorage)', 'print / PDF'] },
  { id: 'tb', route: '#/tb', title: 'Trial Balance', group: 'Reports', roles: BOTH, dataSources: ['trialBalance'], columns: ['Code', 'Account', 'Group', 'Debit', 'Credit'], rowDrill: 'navigate #/gl?acct=', exportsCsv: true, drillTargets: ['#/gl'] },
  { id: 'pnl', route: '#/pnl', title: 'Profit & Loss', group: 'Reports', roles: BOTH, dataSources: ['profitAndLoss'], rowDrill: 'navigate #/gl?acct=', exportsCsv: true, drillTargets: ['#/gl'] },
  { id: 'bs', route: '#/bs', title: 'Balance Sheet', group: 'Reports', roles: BOTH, dataSources: ['balanceSheet'], rowDrill: 'navigate #/gl?acct= (earnings row → #/pnl)', exportsCsv: true, drillTargets: ['#/gl', '#/pnl'] },
  { id: 'cf', route: '#/cf', title: 'Cash Flow', group: 'Reports', roles: BOTH, dataSources: ['cashFlow'], rowDrill: 'journal chips → journal drawer', exportsCsv: true },
  { id: 'araging', route: '#/araging', title: 'AR Aging', group: 'Reports', roles: BOTH, dataSources: ['arAging'], columns: ['Customer', 'Invoice', 'Date', 'Due', 'Gross', 'Settled', 'Outstanding', 'Bucket'], rowDrill: 'sourceDoc drawer', exportsCsv: true, drillTargets: ['#/custled'] },
  { id: 'apaging', route: '#/apaging', title: 'AP Aging', group: 'Reports', roles: BOTH, dataSources: ['apAging'], columns: ['Vendor', 'Bill', 'Date', 'Due', 'Gross', 'Settled', 'Outstanding', 'Bucket'], rowDrill: 'sourceDoc drawer', exportsCsv: true, drillTargets: ['#/vendled'] },
  { id: 'outstanding', route: '#/outstanding', title: 'Outstanding & Credit', group: 'Reports', roles: BOTH, dataSources: ['creditExposure'], columns: ['Customer', 'Credit limit', 'Outstanding', 'Available', 'Utilization', 'Status'], drillTargets: ['#/custled', '#/araging'] },
  { id: 'budget', route: '#/budget?v={version}', title: 'Budget / Forecast Variance', group: 'Reports', roles: BOTH, dataSources: ['budgetVsActual'], selectors: ['version: Original|Revised|Forecast'], columns: ['Account', 'Cost center', 'Plan', 'Actual', 'Variance', 'Utilization', 'Status'], rowDrill: 'navigate #/gl?acct=', exportsCsv: true, drillTargets: ['#/gl'] },
  { id: 'ratios', route: '#/ratios', title: 'Ratio Analysis', group: 'Reports', roles: BOTH, dataSources: ['ratios'], columns: ['name', 'formula', 'numerator', 'denominator', 'value'], drillTargets: ['#/bs', '#/pnl'] },
  { id: 'close', route: '#/close', title: 'Period Close', group: 'Control', roles: BOTH, dataSources: ['reconciliationChecks', 'periods'], columns: ['Gate', 'Expected', 'Actual', 'Status'], exportsCsv: true, actions: ['close & lock period (accounts, all gates pass)', 're-open period (accounts, non-baseline periods)'] },
  { id: 'audit', route: '#/audit', title: 'Audit Trail', group: 'Control', roles: ACC, dataSources: ['journals (postedBy/postedAt)', 'sourceDocs approvals'], rowDrill: 'journal / sourceDoc drawer' }
];

/* ---- drift check: the contract must match what app.js actually implements ---- */
const appSrc = readFileSync(join(here, 'app.js'), 'utf8');
const implemented = new Set([...appSrc.matchAll(/SCREENS\.(\w+)\s*=/g)].map(m => m[1]));
const contracted = new Set(SCREEN_CONTRACT.map(s => s.id));
const problems = [];
for (const id of implemented) if (!contracted.has(id)) problems.push(`screen implemented in app.js but missing from contract: ${id}`);
for (const id of contracted) if (!implemented.has(id)) problems.push(`screen in contract but not implemented in app.js: ${id}`);
for (const s of SCREEN_CONTRACT) {
  for (const t of [s.route, ...(s.drillTargets || [])]) {
    const target = t.replace(/^#\//, '').split('?')[0];
    if (!implemented.has(target)) problems.push(`${s.id}: drill target references unknown screen: ${t}`);
  }
}
if (problems.length) {
  console.error('SCREEN CONTRACT DRIFT:\n  ' + problems.join('\n  '));
  process.exit(1);
}

/* ================= flattened GL lines — the atomic accounting fact table ================= */
const glLines = [];
for (const j of eng.journals) {
  j.lines.forEach((l, i) => glLines.push({
    id: `${j.id}-L${i + 1}`, journalId: j.id, date: j.date, sourceDoc: j.ref || null,
    acct: l.acct, account: eng.acct(l.acct).name,
    dr: l.dr || 0, cr: l.cr || 0,
    party: l.party || null, costCenter: l.cc || null, territory: l.terr || null
  }));
}

const lifecycleTimeline = lifecycleEng.eventTimeline(LP);
const lifecycleGlLines = [];
for (const j of lifecycleEng.journals) {
  j.lines.forEach((l, i) => lifecycleGlLines.push({
    id: `${j.id}-L${i + 1}`, journalId: j.id, date: j.date, sourceDoc: j.ref || null,
    acct: l.acct, account: lifecycleEng.acct(l.acct).name,
    dr: l.dr || 0, cr: l.cr || 0,
    party: l.party || null, costCenter: l.cc || null, territory: l.terr || null
  }));
}

const accountBalances = PetraData.accounts.map(a => ({
  id: a.code, name: a.name, type: a.type, group: a.group, normalSide: a.normal,
  subledger: a.subledger || null,
  balance: eng.balanceOf(a.code, P),
  meaning: a.normal === 'dr' ? 'balance = Σdr − Σcr of its glLines' : 'balance = Σcr − Σdr of its glLines'
}));

const customerLedgers = PetraData.customers.map(c => {
  const led = eng.customerLedger(c.id, P);
  return { id: c.id, customer: c.name, opening: led.opening, closing: led.closing, rows: led.rows };
});
const vendorLedgers = PetraData.vendors.map(v => {
  const led = eng.vendorLedger(v.id, P);
  return { id: v.id, vendor: v.name, opening: led.opening, closing: led.closing, rows: led.rows };
});
const bankLedgers = PetraData.banks.map(b => {
  const led = eng.bankLedger(b.id, P);
  return { id: b.id, bank: b.name, opening: led.opening, closing: led.closing, rows: led.rows };
});

/* ================= drill-down graph: nodes + edges through to the reports ================= */
const nodes = [];
const edges = [];
let eid = 0;
const edge = (from, to, type) => edges.push({ id: 'EDGE-' + (++eid), from, to, type });
for (const d of PetraData.sourceDocs) nodes.push({ id: d.id, kind: 'sourceDoc', type: d.type, title: d.title, date: d.date });
for (const j of eng.journals) nodes.push({ id: j.id, kind: 'journal', vno: j.vno, date: j.date });
for (const a of PetraData.accounts) nodes.push({ id: a.code, kind: 'account', name: a.name, type: a.type });
for (const c of PetraData.customers) nodes.push({ id: c.id, kind: 'party', role: 'customer', name: c.name });
for (const v of PetraData.vendors) nodes.push({ id: v.id, kind: 'party', role: 'vendor', name: v.name });
for (const b of PetraData.banks) nodes.push({ id: b.id, kind: 'party', role: 'bank', name: b.name });
for (const e of PetraData.employees) nodes.push({ id: e.id, kind: 'party', role: 'employee', name: e.name });
const REPORTS = ['trialBalance', 'profitAndLoss', 'balanceSheet', 'cashFlow', 'arAging', 'apAging', 'vatRegister', 'inventoryValuation', 'ratios'];
for (const r of REPORTS) nodes.push({ id: 'report:' + r, kind: 'report', name: r });

for (const d of PetraData.sourceDocs) {
  for (const l of d.links || []) edge(d.id, l, 'doc→doc');
  for (const jid of d.journals || []) edge(d.id, jid, 'doc→journal');
}
for (const gl of glLines) {
  edge(gl.journalId, gl.acct, 'journal→account');
  if (gl.party) edge(gl.journalId, gl.party, 'journal→party');
}
for (const a of PetraData.accounts) {
  edge(a.code, 'report:trialBalance', 'account→report');
  edge(a.code, a.pnl ? 'report:profitAndLoss' : 'report:balanceSheet', 'account→report');
  if (a.cash) edge(a.code, 'report:cashFlow', 'account→report');
  if (a.code === '1100') edge(a.code, 'report:arAging', 'account→report');
  if (a.code === '2000') edge(a.code, 'report:apAging', 'account→report');
  if (a.inventory) edge(a.code, 'report:inventoryValuation', 'account→report');
  if (['2110', '1410', '2120'].includes(a.code)) edge(a.code, 'report:vatRegister', 'account→report');
}
edge('report:profitAndLoss', 'report:balanceSheet', 'report→report (current earnings roll into equity)');
edge('report:balanceSheet', 'report:ratios', 'report→report');
edge('report:profitAndLoss', 'report:ratios', 'report→report');

const lifecycleNode = (kind, id) => `lifecycle:${kind}:${id}`;
nodes.push({ id: 'lifecycle:report:closing', kind: 'report', name: 'Lifecycle closing position', period: LP });
for (const event of PetraLifecycleData.events) {
  const eventId = lifecycleNode('event', event.id);
  nodes.push({ id: eventId, kind: 'event', title: event.title, date: event.date, postingStatus: event.postingStatus });
  for (const docId of event.docIds || []) edge(eventId, lifecycleNode('sourceDoc', docId), 'event→sourceDoc');
  for (const journalId of event.journalIds || []) edge(eventId, lifecycleNode('journal', journalId), 'event→journal');
}
for (const d of PetraLifecycleData.sourceDocs) {
  const id = lifecycleNode('sourceDoc', d.id);
  nodes.push({ id, kind: 'sourceDoc', type: d.type, title: d.title, date: d.date, scenario: 'lifecycle' });
  for (const journalId of d.journals || []) edge(id, lifecycleNode('journal', journalId), 'sourceDoc→journal');
}
for (const j of PetraLifecycleData.journals) {
  const id = lifecycleNode('journal', j.id);
  nodes.push({ id, kind: 'journal', vno: j.vno, date: j.date, scenario: 'lifecycle' });
  for (const line of j.lines) edge(id, lifecycleNode('account', line.acct), 'journal→account');
}
for (const a of PetraLifecycleData.accounts) {
  const id = lifecycleNode('account', a.code);
  nodes.push({ id, kind: 'account', name: a.name, type: a.type, scenario: 'lifecycle' });
  edge(id, 'lifecycle:report:closing', 'account→report');
}

/* ================= validation summary (both periods) ================= */
const figures = (() => {
  const pl = eng.profitAndLoss(P), bs = eng.balanceSheet(P), cf = eng.cashFlow(P), tb = eng.trialBalance(P);
  return {
    trialBalanceTotal: tb.totDr, netSales: pl.netSales, grossProfit: pl.grossProfit, netProfit: pl.netProfit,
    totalAssets: bs.totalAssets, totalLiabilities: bs.totalLiabilities, totalEquity: bs.totalEquity,
    cashClosing: cf.closing, arOutstanding: eng.arAging(P).total, apOutstanding: eng.apAging(P).total,
    inventoryValue: eng.inventoryMovement(P).totalValue, netVatPayable: eng.balanceOf('2120', P)
  };
})();
const lifecycleClosing = (() => {
  const pl = lifecycleEng.profitAndLoss(LP);
  const bs = lifecycleEng.balanceSheet(LP);
  const tb = lifecycleEng.trialBalance(LP);
  const inv = lifecycleEng.inventoryMovement(LP);
  return {
    id: LP, period: LP,
    bank: lifecycleEng.balanceOf('1010', LP),
    pettyCash: lifecycleEng.balanceOf('1020', LP),
    accountsReceivable: lifecycleEng.balanceOf('1100', LP),
    accountsPayable: lifecycleEng.balanceOf('2000', LP),
    inventory: inv.totalValue,
    prepaidExpense: lifecycleEng.balanceOf('1500', LP),
    fixedAssetsGross: lifecycleEng.balanceOf('1600', LP),
    accumulatedDepreciation: lifecycleEng.balanceOf('1610', LP),
    fixedAssetsNet: lifecycleEng.balanceOf('1600', LP) - lifecycleEng.balanceOf('1610', LP),
    vatPayable: lifecycleEng.balanceOf('2120', LP),
    payrollLiabilities: ['2210', '2220', '2230', '2240'].reduce((s, c) => s + lifecycleEng.balanceOf(c, LP), 0),
    netProfit: pl.netProfit,
    trialBalanceDebit: tb.totDr,
    trialBalanceCredit: tb.totCr,
    totalAssets: bs.totalAssets,
    totalLiabilities: bs.totalLiabilities,
    totalEquity: bs.totalEquity,
    reconciled: lifecycleEng.reconciliationChecks(LP).allPass
  };
})();
const validationSummary = {
  generatedAt: new Date().toISOString(),
  source: 'engine.reconciliationChecks — same code path as the UI Period Close screen and validate.mjs',
  periods: Object.fromEntries(PetraData.periods.map(p => {
    const r = eng.reconciliationChecks(p.id);
    return [p.id, { status: p.status, allPass: r.allPass, gates: r.checks }];
  })),
  keyFigures: { period: P, ...figures },
  lifecycle: {
    period: LP,
    eventCount: lifecycleTimeline.length,
    journalCount: PetraLifecycleData.journals.length,
    postingRuleCount: PetraLifecycleData.postingRules.length,
    allPass: lifecycleEng.reconciliationChecks(LP).allPass,
    gates: lifecycleEng.reconciliationChecks(LP).checks,
    closing: lifecycleClosing
  }
};

const ratios = eng.ratios(P).map(r => ({ ...r }));
const reconciliation = eng.reconciliationChecks(P).checks.map(c => ({ ...c }));

/* ================= db.json ================= */
const db = {
  meta: {
    company: PetraData.company, period: P, generatedAt: new Date().toISOString(),
    note: 'Derived collections (trialBalance, profitAndLoss, …) are computed from journals/glLines — recompute them yourself from the raw endpoints; the numbers must match.',
    howTo: 'npx json-server prototype/db.json --port 3001  → then GET /journals, /glLines?acct=1100, /customerLedgers/CUST-001, /trialBalance …'
  },
  periods: PetraData.periods.map(p => ({ ...p })),
  accounts: accountBalances,
  costCenters: PetraData.costCenters,
  territories: PetraData.territories,
  customers: PetraData.customers,
  vendors: PetraData.vendors,
  products: PetraData.products,
  banks: PetraData.banks,
  bankStatements: PetraData.bankStatements,
  employees: PetraData.employees,
  vatConfig: PetraData.vatConfig.map((v, i) => ({ id: 'VATCFG-' + (i + 1), ...v })),
  budgets: PetraData.budgets.map((b, i) => ({ id: 'BUD-' + (i + 1), ...b })),
  sourceDocs: PetraData.sourceDocs,
  journals: eng.journals,
  glLines,
  customerLedgers,
  vendorLedgers,
  bankLedgers,
  bankReconciliations: PetraData.banks.filter(b => b.kind === 'bank').map(b => {
    const r = eng.bankReconciliation(b.id, P);
    return {
      id: `${b.id}-${P}`, bank: b.name, period: P, statement: r.statement ? r.statement.id : null,
      bookClosing: r.bookClosing, statementClosing: r.statementClosing, difference: r.difference,
      unmatchedBook: r.unmatchedBook.length, unmatchedStatement: r.unmatchedStatement.length,
      pass: r.pass, rows: r.rows
    };
  }),
  arAging: eng.arAging(P).rows.map((r, i) => ({ id: 'AR-' + (i + 1), customer: r.customer.name, invoice: r.invoice, date: r.date, dueDate: r.dueDate, gross: r.gross, settled: r.settled, outstanding: r.outstanding, bucket: r.bucket })),
  apAging: eng.apAging(P).rows.map((r, i) => ({ id: 'AP-' + (i + 1), vendor: r.vendor.name, bill: r.bill, date: r.date, dueDate: r.dueDate, gross: r.gross, settled: r.settled, outstanding: r.outstanding, bucket: r.bucket })),
  creditExposure: eng.creditExposure(P).map(x => ({ id: x.customer.id, customer: x.customer.name, creditLimit: x.creditLimit, outstanding: x.outstanding, available: x.available, utilization: x.utilization, blocked: x.blocked })),
  vatRegister: eng.vatRegister(P).rows.map((r, i) => ({ id: 'VAT-' + (i + 1), ...r })),
  inventoryMovement: eng.inventoryMovement(P).perProduct.map(pp => ({ id: pp.product.id, product: pp.product.name, closingQty: pp.closingQty, closingValue: pp.closingValue, events: pp.events })),
  trialBalance: eng.trialBalance(P),
  profitAndLoss: eng.profitAndLoss(P),
  balanceSheet: eng.balanceSheet(P),
  cashFlow: eng.cashFlow(P),
  ratios,
  reconciliation,
  lifecycleEvents: lifecycleTimeline,
  lifecyclePostingRules: PetraLifecycleData.postingRules,
  lifecycleSourceDocs: PetraLifecycleData.sourceDocs,
  lifecycleJournals: PetraLifecycleData.journals,
  lifecycleGlLines,
  lifecycleTrialBalance: lifecycleEng.trialBalance(LP),
  lifecycleProfitAndLoss: lifecycleEng.profitAndLoss(LP),
  lifecycleBalanceSheet: lifecycleEng.balanceSheet(LP),
  lifecycleClosing: [lifecycleClosing],
  screenContract: SCREEN_CONTRACT,
  lineageEdges: edges
};

/* ================= write everything ================= */
const write = (name, obj) => writeFileSync(join(here, name), JSON.stringify(obj, null, 2));
write('db.json', db);
write('screen-contract.json', {
  generatedAt: new Date().toISOString(),
  app: 'prototype/index.html', router: 'hash-based (#/screen?param=value)',
  roles: { accounts: 'full access', management: 'read-only portal — only screens whose roles include "management"' },
  drawers: DRAWERS,
  screens: SCREEN_CONTRACT
});
write('drilldown-graph.json', {
  generatedAt: new Date().toISOString(),
  note: 'Walk edges from any node: business event → sourceDoc/journal → account → report. Party edges give subledger membership.',
  nodeKinds: ['event', 'sourceDoc', 'journal', 'account', 'party', 'report'],
  nodes, edges
});
write('validation-summary.json', validationSummary);

const counts = Object.entries(db).map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : 'obj'}`).join(', ');
console.log('Screen contract: drift check passed —', SCREEN_CONTRACT.length, 'screens match app.js');
console.log('Wrote db.json —', counts);
console.log('Wrote screen-contract.json, drilldown-graph.json (nodes:' + nodes.length + ', edges:' + edges.length + '), validation-summary.json');
