/* Petra ERP — Accounting & Finance Prototype UI.
   Everything renders from PetraEngine (journal-derived); no report figure is hardcoded. */
(function () {
  'use strict';

  /* ============================== state ============================== */
  const LS = {
    journals: 'petra-proto-user-journals',
    periods: 'petra-proto-period-overrides',
    challan: 'petra-proto-challan-header'
  };
  function lsGet(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* file:// quota etc. */ }
  }

  const state = {
    periodId: '2026-05',
    role: 'accounts',
    userJournals: lsGet(LS.journals, []),
    periodOverrides: lsGet(LS.periods, {}),   // { '2026-06': 'closed' }
    engine: null,
    drawer: null
  };

  function effectiveData() {
    const periods = PetraData.periods.map(p =>
      state.periodOverrides[p.id] ? { ...p, status: state.periodOverrides[p.id] } : p);
    return { ...PetraData, periods };
  }
  function rebuild() { state.engine = PetraEngine.create(effectiveData(), state.userJournals); }
  rebuild();

  const E = () => state.engine;
  const P = () => state.periodId;

  /* ============================== utils ============================== */
  const nf = new Intl.NumberFormat('en-IN');
  const fmt = n => {
    if (n === null || n === undefined || isNaN(n)) return '–';
    const r = Math.round(n * 100) / 100;
    return nf.format(r);
  };
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (n, cls) => `<td class="num${(n < 0 ? ' neg-num' : '')}${cls ? ' ' + cls : ''}">${fmt(n)}</td>`;
  const pct = v => v === null ? '–' : (Math.round(v * 10000) / 100) + '%';

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function exportCSV(filename, rows) {
    const csv = rows.map(r => r.map(c => {
      const s = String(c == null ? '' : c);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    toast(`Exported ${filename}`);
  }
  // registry of exportable datasets on the current screen
  let csvSets = {};
  function csvBtn(id, label) {
    return `<button class="btn small" data-csv="${id}">${label || 'Export CSV'}</button>`;
  }

  const docLink = id => `<span class="chip-link" data-doc="${esc(id)}">${esc(id)}</span>`;
  const jLink = id => `<span class="chip-link" data-journal="${esc(id)}">${esc(id)}</span>`;
  const glLink = (code, label) => `<a href="#/gl?acct=${code}">${esc(label || code)}</a>`;
  const goto = (hash, label) => `<a href="${hash}">${esc(label)}</a>`;

  const partyName = id => {
    const c = PetraData.customers.find(x => x.id === id); if (c) return c.name;
    const v = PetraData.vendors.find(x => x.id === id); if (v) return v.name;
    const b = PetraData.banks.find(x => x.id === id); if (b) return b.name;
    const e = PetraData.employees.find(x => x.id === id); if (e) return e.name;
    return id || '';
  };
  const prodName = id => (PetraData.products.find(p => p.id === id) || { name: id }).name;
  const ccName = id => (PetraData.costCenters.find(c => c.id === id) || { name: id || '' }).name;

  /* ============================== navigation ============================== */
  const NAV = [
    { group: 'Overview', items: [['tour', '★ Guided Data-Flow Tour'], ['dashboard', 'Dashboard'], ['flow', 'Source → Report Flow']] },
    { group: 'Masters', items: [['coa', 'Chart of Accounts'], ['dims', 'Dimensions & VAT Config']] },
    {
      group: 'Transactions', items: [
        ['journals', 'Journal Vouchers'], ['sales', 'Sales & AR Documents'],
        ['purchase', 'Purchase & AP Documents'], ['inventory', 'Inventory & Valuation'],
        ['payroll', 'Payroll (HRM)']]
    },
    {
      group: 'Ledgers', items: [
        ['gl', 'General Ledger'], ['custled', 'Customer Ledger'],
        ['vendled', 'Vendor Ledger'], ['bank', 'Bank & Cash Book']]
    },
    { group: 'VAT', items: [['vat', 'VAT Register & Return'], ['challan', 'Challan 6.3 (Mushak)']] },
    {
      group: 'Reports', items: [
        ['tb', 'Trial Balance'], ['pnl', 'Profit & Loss'], ['bs', 'Balance Sheet'],
        ['cf', 'Cash Flow'], ['araging', 'AR Aging'], ['apaging', 'AP Aging'],
        ['outstanding', 'Outstanding & Credit'], ['budget', 'Budget vs Actual'], ['ratios', 'Ratio Analysis']]
    },
    { group: 'Control', items: [['close', 'Period Close'], ['audit', 'Audit Trail']] }
  ];
  const MGMT_SCREENS = new Set(['tour', 'dashboard', 'flow', 'tb', 'pnl', 'bs', 'cf', 'araging', 'apaging',
    'outstanding', 'budget', 'ratios', 'vat', 'close']);

  function renderNav(active) {
    const el = document.getElementById('sidebar');
    el.innerHTML = NAV.map(g => {
      const items = g.items.filter(([id]) => state.role !== 'management' || MGMT_SCREENS.has(id));
      if (!items.length) return '';
      return `<div class="nav-group"><h4>${g.group}</h4>` +
        items.map(([id, label]) =>
          `<a class="nav-item${id === active ? ' active' : ''}" href="#/${id}">${label}</a>`).join('') +
        `</div>`;
    }).join('');
  }

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [path, qs] = h.split('?');
    const params = {};
    (qs || '').split('&').forEach(kv => {
      if (!kv) return;
      const [k, v] = kv.split('=');
      params[decodeURIComponent(k)] = decodeURIComponent(v || '');
    });
    return { screen: path, params };
  }

  function render() {
    const { screen, params } = parseHash();
    const id = SCREENS[screen] && (state.role !== 'management' || MGMT_SCREENS.has(screen))
      ? screen : 'dashboard';
    renderNav(id);
    csvSets = {};
    document.getElementById('content').innerHTML = SCREENS[id](params);
    document.getElementById('new-jv-btn').style.display = state.role === 'management' ? 'none' : '';
    window.scrollTo(0, 0);
  }

  /* ============================== shared fragments ============================== */
  function tblSection(title, hint, tableHtml, csvId) {
    return `<div class="card">
      <div class="tbl-toolbar"><div class="left">${title}${hint ? ` <span class="note">${hint}</span>` : ''}</div>
      <div class="right">${csvId ? csvBtn(csvId) : ''}</div></div>
      <div class="tbl-wrap">${tableHtml}</div></div>`;
  }

  function periodLabel() { return E().period(P()).label; }
  function periodStatus() { return E().period(P()).status; }

  function pageHead(title, sub) {
    return `<h1 class="page-title">${title}</h1><p class="page-sub">${sub || ''}</p>`;
  }

  /* ============================== screens ============================== */
  const SCREENS = {};

  /* ---------- Dashboard ---------- */
  SCREENS.dashboard = () => {
    const pl = E().profitAndLoss(P());
    const bs = E().balanceSheet(P());
    const cf = E().cashFlow(P());
    const ar = E().arAging(P()), ap = E().apAging(P());
    const inv = E().inventoryMovement(P());
    const recon = E().reconciliationChecks(P());
    const netVat = E().balanceOf('2120', P());
    const bva = E().budgetVsActual('Original', P());
    const overs = bva.rows.filter(r => r.over && PetraData.accounts.find(a => a.code === r.acct).type === 'expense');
    const exposure = E().creditExposure(P());

    const alerts = [];
    if (pl.netProfit < 0) alerts.push(`<span class="badge red">Loss month</span> Net loss of ${fmt(-pl.netProfit)} in ${periodLabel()} — salary load exceeds gross profit.`);
    overs.forEach(o => alerts.push(`<span class="badge amber">Budget overrun</span> ${esc(o.name)}: actual ${fmt(o.actual)} vs budget ${fmt(o.budget)} (${pct(o.utilization)}).`));
    ap.rows.filter(r => r.outstanding > 0).forEach(r =>
      alerts.push(`<span class="badge amber">Payment due</span> ${esc(r.vendor.name)} — ${docLink(r.bill)} outstanding ${fmt(r.outstanding)}, due ${r.dueDate}.`));
    exposure.filter(x => x.blocked).forEach(x =>
      alerts.push(`<span class="badge red">Credit blocked</span> ${esc(x.customer.name)} exceeds credit limit.`));

    const kpi = (label, value, note, cls) =>
      `<div class="card kpi ${cls || ''}"><div class="kpi-label">${label}</div>
       <div class="kpi-value">${value}</div><div class="kpi-note">${note || ''}</div></div>`;

    return pageHead(`Accounting Overview — ${periodLabel()}`,
      `Every figure below is computed live from the journal store. Click through to drill: report → ledger → voucher → source document.`) +
      `<div class="grid cols-4">
        ${kpi('Cash & Bank', fmt(cf.closing), goto('#/cf', 'Cash flow') + ' · ' + goto('#/bank', 'Bank book'))}
        ${kpi('Receivables (AR)', fmt(ar.total), goto('#/araging', 'AR aging') + ' · ' + goto('#/custled', 'Customer ledger'))}
        ${kpi('Payables (AP)', fmt(ap.total), goto('#/apaging', 'AP aging') + ' · ' + goto('#/vendled', 'Vendor ledger'))}
        ${kpi('Inventory Value', fmt(inv.totalValue), goto('#/inventory', 'Valuation') + (inv.reconciled ? ' · ties to GL' : ' · MISMATCH'))}
        ${kpi('Net Sales', fmt(pl.netSales), goto('#/pnl', 'P&L'))}
        ${kpi('Net Profit / (Loss)', fmt(pl.netProfit), 'Gross profit ' + fmt(pl.grossProfit), pl.netProfit < 0 ? 'neg' : 'pos')}
        ${kpi('Net VAT Payable', fmt(netVat), goto('#/vat', 'VAT register'))}
        ${kpi('Month-close gates', recon.allPass ? 'ALL PASS' : 'FAILING', goto('#/close', recon.checks.length + ' checks') + ' · period ' + periodStatus().toUpperCase(), recon.allPass ? 'pos' : 'neg')}
      </div>
      <div class="grid cols-2">
        <div class="card"><h3>Alerts & follow-ups</h3>
          ${alerts.length ? alerts.map(a => `<p>${a}</p>`).join('') : '<p class="empty">No alerts.</p>'}
        </div>
        <div class="card"><h3>P&amp;L snapshot <span class="hint">drill any line</span></h3>
          <table class="tbl">
            <tr class="clickable" data-goto="#/pnl"><td>Net Sales</td>${num(pl.netSales)}</tr>
            <tr class="clickable" data-goto="#/pnl"><td>COGS</td>${num(-pl.totalCogs)}</tr>
            <tr class="clickable" data-goto="#/pnl"><td>Gross Profit</td>${num(pl.grossProfit)}</tr>
            <tr class="clickable" data-goto="#/pnl"><td>Operating Expenses</td>${num(-pl.totalOpex)}</tr>
            <tr class="total"><td>Net Profit / (Loss)</td>${num(pl.netProfit)}</tr>
          </table>
        </div>
      </div>
      ${tblSection('Recent vouchers', 'latest 8 — click a row for the full voucher',
        `<table class="tbl"><tr><th>Date</th><th>Voucher</th><th>Type</th><th>Ref</th><th>Narration</th><th class="num">Amount</th></tr>` +
        E().journals.slice().reverse().slice(0, 8).map(j => {
          const t = E().journalTotals(j);
          return `<tr class="clickable" data-journal="${j.id}"><td>${j.date}</td><td>${esc(j.vno)}</td><td>${esc(j.vtype)}</td><td>${esc(j.ref)}</td><td>${esc(j.narration)}</td>${num(t.dr)}</tr>`;
        }).join('') + `</table>`)}`;
  };

  /* ---------- Guided data-flow tour ---------- */
  const TOUR = [
    {
      t: 'Opening balances', docs: ['OPEN-2026-05'], js: ['JE-000'],
      what: 'Petra starts May already owning things: bank money, petty cash, and finished-goods stock. In double-entry, everything the company owns must be matched by where it came from — here, the owner. That is why one balancing credit line exists.',
      rule: [
        ['1010 Bank', 'Dr', 500000, 'money in the bank = an asset; debits increase assets'],
        ['1020 Cash', 'Dr', 50000, 'petty cash = asset'],
        ['1200 Inventory Stationery', 'Dr', 300000, 'stock you own = asset'],
        ['1210 Inventory Food', 'Dr', 200000, 'stock you own = asset'],
        ['3000 Owner Capital', 'Cr', 1050000, 'the source of all of it — equity balances the equation']],
      impacts: [['#/tb', 'Trial Balance'], ['#/bs', 'Balance Sheet']],
      verify: 'Open Trial Balance: it already balances at 10,50,000 both sides before any trading happens.'
    },
    {
      t: 'Credit sale — invoice INV-001', docs: ['DEM-001', 'GP-001', 'INV-001'], js: ['JE-001'],
      what: 'A demand is approved (Coordinator → Accounts → Warehouse), goods leave on a gate pass, and the invoice posts. Nothing was paid yet — the customer now OWES 1,15,000. Revenue is only 1,00,000 because the 15,000 VAT was never Petra’s income: Petra collects it for the tax authority.',
      rule: [
        ['1100 Accounts Receivable', 'Dr', 115000, 'a claim on the customer = asset (subledger: Rahim)'],
        ['4010 Sales Revenue', 'Cr', 100000, 'income earned this period'],
        ['2110 VAT Output Payable', 'Cr', 15000, 'collected on behalf of NBR = liability, not income']],
      impacts: [['#/custled?id=CUST-001', 'Customer ledger (Rahim)'], ['#/araging', 'AR aging'], ['#/vat', 'VAT register'], ['#/pnl', 'P&L revenue']],
      verify: 'GL 1100 goes to 1,15,000. Rahim’s statement shows the same charge — subledger and GL always move together.'
    },
    {
      t: 'Cost of that sale — COGS', docs: ['GP-001'], js: ['JE-002'],
      what: 'The 1,000 pens that left the warehouse cost Petra 60 each. Selling price (100) went to revenue; cost (60) leaves inventory and becomes an expense. This pairing is what makes Gross Profit measurable per sale.',
      rule: [
        ['5010 COGS Stationery', 'Dr', 60000, 'cost of goods consumed by the sale = expense'],
        ['1200 Inventory Stationery', 'Cr', 60000, 'stock asset physically left the warehouse']],
      impacts: [['#/inventory', 'Inventory valuation'], ['#/pnl', 'P&L gross profit']],
      verify: 'Inventory movement shows 5,000 → 4,000 pens and value 3,00,000 → 2,40,000, matching GL 1200 exactly.'
    },
    {
      t: 'Customer pays part — receipt RCPT-001', docs: ['RCPT-001'], js: ['JE-003'],
      what: 'Rahim transfers 80,000 of the 1,15,000 owed. No revenue here — revenue happened at invoice time. This only swaps one asset (a claim) for another (bank money) and releases credit limit.',
      rule: [
        ['1010 Bank', 'Dr', 80000, 'cash arrived'],
        ['1100 Accounts Receivable', 'Cr', 80000, 'the customer owes less']],
      impacts: [['#/bank', 'Bank book'], ['#/custled?id=CUST-001', 'Customer ledger'], ['#/cf', 'Cash Flow']],
      verify: 'Rahim’s balance drops to 35,000. Cash Flow (not P&L) is where this 80,000 shows up.'
    },
    {
      t: 'Buying stock — bill BILL-001 after three-way match', docs: ['PO-001', 'GRN-001', 'BILL-001'], js: ['JE-004'],
      what: 'PO ordered 2,000 pens @55, GRN confirms 2,000 accepted, the vendor bill says 2,000 @55 — all three agree, so AP may post. Buying stock is NOT an expense: one asset (inventory) replaces a future one (cash). VAT paid on purchases is recoverable — an asset.',
      rule: [
        ['1200 Inventory Stationery', 'Dr', 110000, 'stock in = asset up (cost 55, not selling price)'],
        ['1410 VAT Input Receivable', 'Dr', 16500, 'VAT paid to vendor, claimable back from NBR = asset'],
        ['2000 Accounts Payable', 'Cr', 126500, 'Petra now owes the vendor (subledger: Paper World)']],
      impacts: [['#/purchase', 'Three-way match'], ['#/vendled?id=VEND-001', 'Vendor ledger'], ['#/apaging', 'AP aging']],
      verify: 'Open BILL-001 → “Three-way match” tab. Then check GL 2000 = vendor ledger = 1,26,500.'
    },
    {
      t: 'Paying the vendor — APPAY-001', docs: ['APPAY-001'], js: ['JE-005'],
      what: 'A 70,000 part-payment. Mirror image of a customer receipt: the debt shrinks, the bank shrinks.',
      rule: [
        ['2000 Accounts Payable', 'Dr', 70000, 'debit DECREASES a liability — we owe less'],
        ['1010 Bank', 'Cr', 70000, 'cash out']],
      impacts: [['#/vendled?id=VEND-001', 'Vendor ledger'], ['#/cf', 'Cash Flow']],
      verify: 'Vendor ledger closes at 56,500 — exactly what AP aging reports as outstanding.'
    },
    {
      t: 'Food sale, fully collected — INV-002 / RCPT-002', docs: ['DEM-002', 'GP-002', 'INV-002', 'RCPT-002'], js: ['JE-006', 'JE-007', 'JE-008'],
      what: 'Same pattern as steps 2–4 but for the Food segment and settled in full: invoice (AR + revenue + VAT), COGS (500 cartons @100), then receipt of the whole 92,000. Mishu’s ledger returns to zero.',
      rule: [
        ['1100 AR → 4020 Revenue + 2110 VAT', 'Dr/Cr', 92000, 'invoice: 80,000 income + 12,000 VAT liability'],
        ['5020 COGS Food → 1210 Inventory', 'Dr/Cr', 50000, 'cost side of the sale'],
        ['1010 Bank → 1100 AR', 'Dr/Cr', 92000, 'full settlement']],
      impacts: [['#/custled?id=CUST-002', 'Customer ledger (Mishu)'], ['#/pnl', 'Segment revenue in P&L']],
      verify: 'AR aging shows Mishu as Paid while Rahim still owes — same source data, per-invoice view.'
    },
    {
      t: 'Sales return — credit note CN-001', docs: ['RET-001', 'CN-001'], js: ['JE-009', 'JE-010'],
      what: '100 pens come back. Two things must unwind: the financial side (reduce what Rahim owes, give back the VAT, record the return) and the physical side (pens re-enter stock, so their cost leaves COGS). Returns post to a separate contra account 4090 — never silently subtracted from sales — so the P&L stays traceable.',
      rule: [
        ['4090 Sales Return', 'Dr', 10000, 'contra revenue — visible reduction, not hidden netting'],
        ['2110 VAT Output', 'Dr', 1500, 'VAT on returned goods is no longer owed to NBR'],
        ['1100 Accounts Receivable', 'Cr', 11500, 'Rahim owes less'],
        ['1200 Inventory', 'Dr', 6000, 'reusable pens back in stock at cost'],
        ['5010 COGS', 'Cr', 6000, 'their cost is no longer “consumed”']],
      impacts: [['#/custled?id=CUST-001', 'Customer ledger'], ['#/vat', 'VAT register (negative line)'], ['#/pnl', 'P&L returns line']],
      verify: 'Rahim ends at 23,500 = 1,15,000 − 80,000 − 11,500. COGS Stationery nets to 54,000 = 60,000 − 6,000.'
    },
    {
      t: 'Damage write-off — ADJ-001', docs: ['ADJ-001'], js: ['JE-011'],
      what: '50 damaged cartons can never be sold, so their value cannot stay on the Balance Sheet as an asset. An approved adjustment converts the loss into an expense. Approval workflow matters: this entry destroys asset value.',
      rule: [
        ['6050 Damage Product', 'Dr', 5000, 'value destroyed = expense in P&L'],
        ['1210 Inventory Food', 'Cr', 5000, 'asset written down']],
      impacts: [['#/inventory', 'Inventory movement'], ['#/budget', 'Budget vs Actual — this overruns its budget!']],
      verify: 'Budget vs Actual flags Damage at 250% of the 2,000 budget — the dashboard alert comes from here.'
    },
    {
      t: 'Payroll accrual — PAYRUN-2026-05', docs: ['PAYRUN-2026-05'], js: ['JE-012'],
      what: 'The subtlest journal. HRM computes slips; Finance approval posts the accrual. The company’s TOTAL cost is 1,29,000 (salaries 1,20,000 + employer PF 6,000 + gratuity 3,000). But employees only receive 1,10,000 net — the withheld PF and tax are debts to funds and NBR, not savings. Expense ≠ cash: nothing has been paid yet.',
      rule: [
        ['6010 Salary Expense', 'Dr', 120000, 'gross salaries earned by staff this month'],
        ['6020 PF Employer', 'Dr', 6000, 'employer’s own PF contribution = extra cost'],
        ['6030 Gratuity', 'Dr', 3000, 'benefit accrued'],
        ['2210 Salary Payable', 'Cr', 110000, 'net pay owed to employees'],
        ['2220 PF Payable', 'Cr', 12000, 'employee 6,000 (withheld) + employer 6,000'],
        ['2230 Tax Payable', 'Cr', 4000, 'withheld from employees, owed to NBR'],
        ['2240 Gratuity Payable', 'Cr', 3000, 'owed to the gratuity fund']],
      impacts: [['#/payroll', 'Payroll & slips'], ['#/pnl', 'P&L — the loss maker'], ['#/gl?acct=2220', 'PF liability ledger']],
      verify: 'Sum the three slips: gross 40+45+35k = 1,20,000, net 36.5+41.25+32.25k = 1,10,000 — the journal is just the slips aggregated.'
    },
    {
      t: 'Salary disbursement — SALPAY-2026-05', docs: ['SALPAY-2026-05'], js: ['JE-013'],
      what: 'A week later the bank actually pays the 1,10,000 net. The expense was already booked in step 9 — paying only clears the liability. PF/tax/gratuity liabilities stay on the Balance Sheet until remitted.',
      rule: [
        ['2210 Salary Payable', 'Dr', 110000, 'liability cleared'],
        ['1010 Bank', 'Cr', 110000, 'cash out']],
      impacts: [['#/bank', 'Bank book'], ['#/cf', 'Cash Flow salary line']],
      verify: 'GL 2210 is back to zero; 2220/2230/2240 still show 12,000 / 4,000 / 3,000 on the Balance Sheet.'
    },
    {
      t: 'Bank charge — BANKCHG-001', docs: ['BANKCHG-001'], js: ['JE-014'],
      what: 'The bank deducts its monthly fee. Configurable auto-posting — no human typed this voucher.',
      rule: [
        ['6040 Bank Charge', 'Dr', 1200, 'a cost of banking = expense'],
        ['1010 Bank', 'Cr', 1200, 'taken directly from the account']],
      impacts: [['#/bank', 'Bank book'], ['#/cf', 'Cash Flow']],
      verify: 'Bank ledger closes at 4,90,800 — the figure the Balance Sheet and Cash Flow must both agree with.'
    },
    {
      t: 'VAT close — VATCLOSE-2026-05', docs: ['VATCLOSE-2026-05'], js: ['JE-015'],
      what: 'Month-end netting: Petra collected 25,500 output VAT (two invoices minus the credit note) and paid 16,500 input VAT on the purchase. Only the difference, 9,000, is actually owed. The close zeroes both running accounts into one clean payable — the number on the VAT return.',
      rule: [
        ['2110 VAT Output', 'Dr', 25500, 'zero out what was collected'],
        ['1410 VAT Input', 'Cr', 16500, 'use up the recoverable credit'],
        ['2120 Net VAT Payable', 'Cr', 9000, 'the single amount due to NBR']],
      impacts: [['#/vat', 'VAT register & return'], ['#/challan', 'Challan 6.3'], ['#/bs', 'Balance Sheet liability']],
      verify: 'VAT register: 25,500 − 16,500 = 9,000, and GL 2110/1410 are both zero after close.'
    },
    {
      t: 'Month close — reconcile, report, lock', docs: [], js: [],
      what: 'No journal here — close is a CONTROL, not a posting. Nine gates verify internal consistency (every journal balanced, TB balanced, each subledger = its GL control account, inventory = GL, VAT ties, cash flow ties, BS balances, lineage intact). Only then is the period locked, making May immutable.',
      rule: [],
      impacts: [['#/close', 'Period Close gates'], ['#/tb', 'Trial Balance'], ['#/pnl', 'P&L'], ['#/bs', 'Balance Sheet'], ['#/cf', 'Cash Flow'], ['#/ratios', 'Ratios']],
      verify: 'Try “+ Journal Voucher” dated in May — the period lock rejects it. Switch to June and it posts.'
    }
  ];

  SCREENS.tour = () => {
    const cheat = `<table class="tbl"><tr><th>Account type</th><th>Increases with</th><th>Decreases with</th><th>Lives in</th><th>Example</th></tr>
      <tr><td>Asset</td><td>Debit</td><td>Credit</td><td>Balance Sheet</td><td>bank, AR, inventory, VAT input</td></tr>
      <tr><td>Liability</td><td>Credit</td><td>Debit</td><td>Balance Sheet</td><td>AP, VAT output, salary payable</td></tr>
      <tr><td>Equity</td><td>Credit</td><td>Debit</td><td>Balance Sheet</td><td>owner capital, retained profit</td></tr>
      <tr><td>Revenue</td><td>Credit</td><td>Debit</td><td>P&amp;L</td><td>sales stationery / food</td></tr>
      <tr><td>Expense</td><td>Debit</td><td>Credit</td><td>P&amp;L</td><td>COGS, salary, bank charge</td></tr></table>`;
    const steps = TOUR.map((s, i) => {
      const ruleRows = s.rule.length
        ? `<table class="tbl"><tr><th>Account</th><th>Side</th><th class="num">Amount</th><th>Why</th></tr>` +
        s.rule.map(([a, side, amt, why]) => `<tr><td>${esc(a)}</td><td><span class="badge ${side === 'Dr' ? 'green' : side === 'Cr' ? 'red' : 'gray'}">${side}</span></td>${num(amt)}<td class="sub">${esc(why)}</td></tr>`).join('') + `</table>`
        : '';
      return `<div class="card"><h3>Step ${i + 1} — ${esc(s.t)}</h3>
        <p>${esc(s.what)}</p>${ruleRows}
        <p style="margin-top:8px">
          ${s.docs.length ? `<b>Source:</b> ${s.docs.map(docLink).join(' ')} ` : ''}
          ${s.js.length ? ` <b>Journal:</b> ${s.js.map(jLink).join(' ')}` : ''}</p>
        <p><b>See the impact:</b> ${s.impacts.map(([h, l]) => goto(h, l)).join(' · ')}</p>
        <p class="note">✓ Verify: ${esc(s.verify)}</p></div>`;
    }).join('');
    return pageHead('Guided Data-Flow Tour — one month of accounting, engineer’s edition',
      'Follow the 14 steps in order. Every number in every report comes from exactly these postings — nothing else. Click any chip to inspect the real document or voucher; use “See the impact” to jump to the report it changed. The REST view of the same data is documented in DATA_FLOW_GUIDE.md (json-server).') +
      `<div class="card"><h3>The mental model (before step 1)</h3>
        <p><b>Think event sourcing.</b> A <b>source document</b> (invoice, bill, payroll run) is the event. A <b>posting rule</b> maps it to a <b>journal</b> — a mini-transaction of debit/credit lines that must sum equal (the invariant). Journals append to the <b>General Ledger</b> (the log). <b>Subledgers</b> are per-party materialized views that must reconcile to their GL control account. <b>Reports</b> are just aggregation queries over the log, and the <b>Trial Balance</b> is the global checksum. <b>Period lock</b> = an immutability boundary over the log.</p>
        <h3 style="margin-top:12px">Debit/credit cheat sheet <span class="hint">an account balance is just Σdebits − Σcredits, displayed by its “normal” side</span></h3>
        <div class="tbl-wrap">${cheat}</div></div>` + steps;
  };

  /* ---------- Source → Report flow ---------- */
  SCREENS.flow = () => {
    const flows = [
      {
        title: 'Flow 1 — Sales demand to customer ledger',
        effect: 'Invoice: Dr AR / Cr Sales / Cr VAT Output · Delivery: Dr COGS / Cr Inventory · Receipt: Dr Bank / Cr AR',
        steps: [['Demand', 'DEM-001'], ['Gate pass', 'GP-001'], ['Invoice', 'INV-001'], ['Receipt', 'RCPT-001'], ['Customer ledger', '#/custled?id=CUST-001'], ['AR aging', '#/araging'], ['P&L', '#/pnl']]
      },
      {
        title: 'Flow 2 — Sales return / credit note',
        effect: 'Credit note: Dr Sales Return, Dr VAT Output / Cr AR · Restock: Dr Inventory / Cr COGS',
        steps: [['Return request', 'RET-001'], ['Credit note', 'CN-001'], ['Customer ledger', '#/custled?id=CUST-001'], ['VAT register', '#/vat']]
      },
      {
        title: 'Flow 3 — Purchase to vendor payment',
        effect: 'Bill (after 3-way match): Dr Inventory, Dr VAT Input / Cr AP · Payment: Dr AP / Cr Bank',
        steps: [['PO', 'PO-001'], ['GRN', 'GRN-001'], ['Vendor bill', 'BILL-001'], ['Payment', 'APPAY-001'], ['Vendor ledger', '#/vendled?id=VEND-001'], ['AP aging', '#/apaging']]
      },
      {
        title: 'Flow 4 — Inventory adjustment',
        effect: 'Damage write-off: Dr Damage Expense / Cr Inventory',
        steps: [['Adjustment', 'ADJ-001'], ['Inventory valuation', '#/inventory'], ['P&L', '#/pnl']]
      },
      {
        title: 'Flow 5 — Payroll to GL',
        effect: 'Approval: Dr Salary/PF/Gratuity Expense / Cr Payables · Disbursement: Dr Salary Payable / Cr Bank',
        steps: [['Payroll run', 'PAYRUN-2026-05'], ['Disbursement', 'SALPAY-2026-05'], ['Employee ledger', '#/payroll'], ['P&L', '#/pnl']]
      },
      {
        title: 'Flow 6 — Bank / VAT / month close',
        effect: 'VAT close: Dr VAT Output / Cr VAT Input / Cr Net VAT Payable · then TB → P&L → BS → CF → lock',
        steps: [['Bank charge', 'BANKCHG-001'], ['VAT close', 'VATCLOSE-2026-05'], ['Trial Balance', '#/tb'], ['P&L', '#/pnl'], ['Balance Sheet', '#/bs'], ['Cash Flow', '#/cf'], ['Period lock', '#/close']]
      }
    ];
    return pageHead('Source-to-Report Flow',
      'The posting chain the whole module preserves: business event → source document → posting rule → journal → GL/subledger → report. Click any step.') +
      flows.map(f => `<div class="card flow"><h3>${f.title}</h3>
        <div class="flow-steps">${f.steps.map(([label, target], i) => {
        const chip = target.startsWith('#')
          ? `<a class="flow-step" href="${target}"><b>${label}</b></a>`
          : `<span class="flow-step" style="cursor:pointer" data-doc="${target}"><b>${label}</b>${target}</span>`;
        return (i ? '<span class="flow-arrow">→</span>' : '') + chip;
      }).join('')}</div>
        <div class="flow-effect">${f.effect}</div></div>`).join('');
  };

  /* ---------- Chart of Accounts ---------- */
  SCREENS.coa = () => {
    const types = [['asset', 'Assets'], ['liability', 'Liabilities'], ['equity', 'Equity'],
    ['revenue', 'Revenue'], ['contra', 'Contra Revenue'], ['expense', 'Expenses']];
    csvSets.coa = [['Code', 'Account', 'Type', 'Group', 'Normal side', 'Balance ' + periodLabel()]];
    let rows = '';
    for (const [t, label] of types) {
      rows += `<tr class="section"><td colspan="5">${label}</td></tr>`;
      for (const a of PetraData.accounts.filter(x => x.type === t)) {
        const bal = E().balanceOf(a.code, P());
        csvSets.coa.push([a.code, a.name, a.type, a.group, a.normal.toUpperCase(), bal]);
        rows += `<tr class="clickable" data-goto="#/gl?acct=${a.code}">
          <td>${a.code}</td><td>${esc(a.name)}${a.subledger ? ` <span class="badge gray">${a.subledger} control</span>` : ''}</td>
          <td>${esc(a.group)}</td><td>${a.normal.toUpperCase()}</td>${num(bal)}</tr>`;
      }
    }
    return pageHead('Chart of Accounts', `Hierarchical COA with live ${periodLabel()} balances. Click an account to open its General Ledger. Maintenance is role-controlled and audit-logged (see Audit Trail).`) +
      tblSection('Accounts', null,
        `<table class="tbl"><tr><th>Code</th><th>Account</th><th>Group</th><th>Normal</th><th class="num">Balance</th></tr>${rows}</table>`, 'coa');
  };

  /* ---------- Dimensions & VAT config ---------- */
  SCREENS.dims = () => pageHead('Dimensions & VAT Configuration',
    'Multi-dimensional tagging (cost center / territory / segment) carried on journal lines, plus configurable VAT rules.') +
    `<div class="grid cols-2">
      ${tblSection('Cost centers', null, `<table class="tbl"><tr><th>ID</th><th>Name</th><th>Type</th></tr>` +
      PetraData.costCenters.map(c => `<tr><td>${c.id}</td><td>${esc(c.name)}</td><td>${c.type}</td></tr>`).join('') + `</table>`)}
      ${tblSection('Territories', null, `<table class="tbl"><tr><th>ID</th><th>Name</th></tr>` +
        PetraData.territories.map(t => `<tr><td>${t.id}</td><td>${esc(t.name)}</td></tr>`).join('') + `</table>`)}
      ${tblSection('VAT rules', 'per product category and transaction type', `<table class="tbl"><tr><th>Category</th><th>Transaction</th><th class="num">Rate %</th></tr>` +
        PetraData.vatConfig.map(v => `<tr><td>${v.category}</td><td>${v.txnType}</td>${num(v.rate)}</tr>`).join('') + `</table>`)}
      ${tblSection('Bank & cash accounts', null, `<table class="tbl"><tr><th>ID</th><th>Name</th><th>GL account</th><th class="num">Opening</th></tr>` +
        PetraData.banks.map(b => `<tr><td>${b.id}</td><td>${esc(b.name)}</td><td>${glLink(b.account)}</td>${num(b.opening)}</tr>`).join('') + `</table>`)}
    </div>`;

  /* ---------- Journal vouchers ---------- */
  SCREENS.journals = () => {
    csvSets.journals = [['ID', 'Date', 'Voucher No', 'Type', 'Ref', 'Narration', 'Amount', 'Posted by', 'Status']];
    const rows = E().journals.map(j => {
      const t = E().journalTotals(j);
      csvSets.journals.push([j.id, j.date, j.vno, j.vtype, j.ref, j.narration, t.dr, j.postedBy, j.status]);
      return `<tr class="clickable" data-journal="${j.id}">
        <td>${j.id}${j.manual ? ' <span class="badge amber">manual</span>' : ''}</td>
        <td>${j.date}</td><td>${esc(j.vno)}</td><td>${esc(j.vtype)}</td>
        <td>${j.ref ? docLink(j.ref) : ''}</td><td>${esc(j.narration)}</td>${num(t.dr)}
        <td>${esc(j.postedBy)}</td></tr>`;
    }).join('');
    return pageHead('Journal Vouchers',
      'All postings are system-generated from source documents except vouchers marked manual. Click a row for the voucher with full drill-down.') +
      tblSection(`Vouchers (${E().journals.length})`, 'every journal is balanced — enforced at posting',
        `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Voucher No</th><th>Type</th><th>Source ref</th><th>Narration</th><th class="num">Amount</th><th>Posted by</th></tr>${rows}</table>`, 'journals');
  };

  /* ---------- General Ledger ---------- */
  SCREENS.gl = (params) => {
    const code = params.acct || '1010';
    const led = E().ledger(code, P());
    const a = led.account;
    const opts = PetraData.accounts.map(x =>
      `<option value="${x.code}"${x.code === code ? ' selected' : ''}>${x.code} — ${esc(x.name)}</option>`).join('');
    csvSets.gl = [['Date', 'Voucher', 'Type', 'Ref', 'Narration', 'Debit', 'Credit', 'Balance'],
    ['', '', '', '', 'Opening balance', '', '', led.opening]];
    const rows = led.rows.map(r => {
      csvSets.gl.push([r.date, r.vno, r.vtype, r.ref, r.narration, r.dr, r.cr, r.balance]);
      return `<tr class="clickable" data-journal="${r.jid}"><td>${r.date}</td><td>${esc(r.vno)}<div class="sub">${esc(r.vtype)}</div></td>
        <td>${r.ref ? docLink(r.ref) : ''}</td><td>${esc(r.narration)}</td>${num(r.dr)}${num(r.cr)}${num(r.balance)}</tr>`;
    }).join('');
    return pageHead('General Ledger', `Account ledger for ${periodLabel()} with running balance (${a.normal.toUpperCase()} normal). Click a row for the voucher.`) +
      `<div class="card"><div class="form-row">
        <label>Account <select id="gl-acct">${opts}</select></label>
        <label>&nbsp;<span class="badge ${a.type === 'asset' || a.type === 'expense' ? 'green' : 'gray'}">${a.type} · ${esc(a.group)}</span></label>
      </div></div>` +
      tblSection(`${a.code} — ${esc(a.name)}`, null,
        `<table class="tbl"><tr><th>Date</th><th>Voucher</th><th>Source ref</th><th>Narration</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th></tr>
         <tr><td colspan="6"><i>Opening balance</i></td>${num(led.opening)}</tr>
         ${rows}
         <tr class="total"><td colspan="6">Closing balance</td>${num(led.closing)}</tr></table>`, 'gl');
  };

  /* ---------- Sales & AR documents ---------- */
  SCREENS.sales = () => {
    const docs = t => PetraData.sourceDocs.filter(d => d.type === t);
    const demands = docs('demand').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td>
      <td>${(d.items || []).map(i => `${esc(prodName(i.product))} × ${fmt(i.qty)}`).join(', ')}</td>
      <td><span class="badge green">Approved</span></td></tr>`).join('');
    const invoices = docs('invoice').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td>${num(d.subtotal)}${num(d.vat)}${num(d.gross)}
      <td>${d.dueDate}</td><td>${d.journals.map(jLink).join(' ')}</td></tr>`).join('');
    const receipts = docs('receipt').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td><td>${esc(partyName(d.bank))}</td>${num(d.amount)}
      <td>${d.allocations.map(a => docLink(a.doc)).join(' ')}</td></tr>`).join('');
    const cns = docs('credit-note').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td>${num(d.subtotal)}${num(d.vat)}${num(d.gross)}
      <td>${d.journals.map(jLink).join(' ')}</td></tr>`).join('');
    return pageHead('Sales & AR Documents',
      'Demand → approval → gate pass → invoice → receipt / credit note. Every accounting-relevant row opens a drill-down drawer.') +
      tblSection('Sales demands', 'multi-level approval: Coordinator → Accounts → Warehouse',
        `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Customer</th><th>Items</th><th>Status</th></tr>${demands}</table>`) +
      tblSection('Sales invoices', 'auto-posts AR, revenue, VAT output and COGS',
        `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Customer</th><th class="num">Subtotal</th><th class="num">VAT</th><th class="num">Gross</th><th>Due</th><th>Journals</th></tr>${invoices}</table>`) +
      tblSection('Customer receipts', 'clears AR, releases credit limit',
        `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Customer</th><th>Bank</th><th class="num">Amount</th><th>Applied to</th></tr>${receipts}</table>`) +
      tblSection('Credit notes', 'reverses revenue, VAT output and AR; restocks reusable goods',
        `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Customer</th><th class="num">Value</th><th class="num">VAT</th><th class="num">Gross</th><th>Journals</th></tr>${cns}</table>`);
  };

  /* ---------- Purchase & AP ---------- */
  SCREENS.purchase = () => {
    const docs = t => PetraData.sourceDocs.filter(d => d.type === t);
    const pos = docs('po').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td>
      <td>${(d.items || []).map(i => `${esc(prodName(i.product))} × ${fmt(i.qty)} @ ${fmt(i.price)}`).join(', ')}</td>${num(d.gross)}</tr>`).join('');
    const grns = docs('grn').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td>
      <td>${(d.items || []).map(i => `${esc(prodName(i.product))}: received ${fmt(i.qtyReceived)}, accepted ${fmt(i.qtyAccepted)}`).join(', ')}</td></tr>`).join('');
    const bills = docs('bill').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td>${num(d.subtotal)}${num(d.vat)}${num(d.gross)}
      <td><span class="badge ${d.threeWayMatch && d.threeWayMatch.status === 'Matched' ? 'green' : 'red'}">${d.threeWayMatch ? d.threeWayMatch.status : '—'}</span></td>
      <td>${d.dueDate}</td></tr>`).join('');
    const pays = docs('ap-payment').map(d => `<tr class="clickable" data-doc="${d.id}">
      <td>${d.id}</td><td>${d.date}</td><td>${esc(partyName(d.party))}</td><td>${esc(partyName(d.bank))}</td>${num(d.amount)}
      <td>${d.allocations.map(a => docLink(a.doc)).join(' ')}</td></tr>`).join('');
    return pageHead('Purchase & AP Documents',
      'PO → GRN → vendor bill (three-way match) → scheduled payment. AP posts only after the match passes.') +
      tblSection('Purchase orders', null, `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Vendor</th><th>Items</th><th class="num">Gross</th></tr>${pos}</table>`) +
      tblSection('Goods receipt notes', 'stock in after quality acceptance', `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Vendor</th><th>Receipt detail</th></tr>${grns}</table>`) +
      tblSection('Vendor bills', 'AP + VAT input posted after PO/GRN/bill agreement', `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Vendor</th><th class="num">Subtotal</th><th class="num">VAT</th><th class="num">Gross</th><th>3-way match</th><th>Due</th></tr>${bills}</table>`) +
      tblSection('Vendor payments', null, `<table class="tbl"><tr><th>ID</th><th>Date</th><th>Vendor</th><th>Bank</th><th class="num">Amount</th><th>Applied to</th></tr>${pays}</table>`);
  };

  /* ---------- Inventory ---------- */
  SCREENS.inventory = () => {
    const inv = E().inventoryMovement(P());
    const cards = inv.perProduct.map(pp => {
      const rows = pp.events.map(e => `<tr${e.ref !== 'Opening' ? ` class="clickable" data-doc="${e.ref}"` : ''}>
        <td>${e.ref === 'Opening' ? '<i>Opening</i>' : docLink(e.ref)}</td><td>${esc(e.desc)}</td>
        ${num(e.qtyIn)}${num(e.qtyOut)}${num(e.valueIn)}${num(e.valueOut)}${num(e.closingQty)}${num(e.closingValue)}</tr>`).join('');
      return tblSection(`${esc(pp.product.name)} <span class="badge gray">${pp.product.category}</span>`,
        `std cost ${fmt(pp.product.cost)} · GL ${glLink(pp.product.account)}`,
        `<table class="tbl"><tr><th>Ref</th><th>Movement</th><th class="num">Qty in</th><th class="num">Qty out</th><th class="num">Value in</th><th class="num">Value out</th><th class="num">Qty</th><th class="num">Value</th></tr>${rows}</table>`);
    }).join('');
    return pageHead('Inventory & Valuation (accounting view)',
      'Perpetual valuation: every movement carries value, and the total must reconcile to the GL inventory control accounts.') +
      `<div class="card"><h3>Valuation reconciliation</h3>
        <p>Stock ledger value <b>${fmt(inv.totalValue)}</b> vs GL inventory (1200 + 1210) <b>${fmt(inv.glValue)}</b>
        <span class="badge ${inv.reconciled ? 'green' : 'red'}">${inv.reconciled ? 'RECONCILED' : 'MISMATCH'}</span></p></div>` + cards;
  };

  /* ---------- Payroll ---------- */
  SCREENS.payroll = (params) => {
    const run = PetraData.sourceDocs.find(d => d.type === 'payroll-run');
    const empId = params.emp || PetraData.employees[0].id;
    const slips = run.slips.map(s => `<tr class="clickable" data-goto="#/payroll?emp=${s.employee}">
      <td>${esc(partyName(s.employee))}<div class="sub">${esc((PetraData.employees.find(e => e.id === s.employee) || {}).designation || '')}</div></td>
      <td>${esc(ccName((PetraData.employees.find(e => e.id === s.employee) || {}).costCenter))}</td>
      ${num(s.gross)}${num(s.pfEmployee)}${num(s.tax)}${num(s.net)}${num(s.pfEmployer)}${num(s.gratuity)}</tr>`).join('');
    const tot = run.slips.reduce((a, s) => ({
      gross: a.gross + s.gross, pf: a.pf + s.pfEmployee, tax: a.tax + s.tax,
      net: a.net + s.net, pfe: a.pfe + s.pfEmployer, gr: a.gr + s.gratuity
    }), { gross: 0, pf: 0, tax: 0, net: 0, pfe: 0, gr: 0 });
    const led = E().employeeLedger(empId, P());
    const ledRows = led.rows.length ? led.rows.map(r =>
      `<tr><td>${r.date}</td><td>${docLink(r.ref)}</td><td>${esc(r.desc)}</td>${num(r.amount)}</tr>`).join('')
      : `<tr><td colspan="4" class="empty">No payroll activity in ${periodLabel()}.</td></tr>`;
    return pageHead('Payroll Integration (HRM → Accounting)',
      'HRM computes the payroll run; Finance approval posts expenses and statutory liabilities; disbursement clears Salary Payable through the bank.') +
      tblSection(`Payroll run ${run.id}`, `approved ${run.approvals[0].at} · journals ${run.journals.map(jLink).join(' ')} then ${jLink('JE-013')}`,
        `<table class="tbl"><tr><th>Employee</th><th>Cost center</th><th class="num">Gross</th><th class="num">PF (emp)</th><th class="num">Tax</th><th class="num">Net pay</th><th class="num">PF (employer)</th><th class="num">Gratuity</th></tr>
        ${slips}<tr class="total"><td colspan="2">Totals</td>${num(tot.gross)}${num(tot.pf)}${num(tot.tax)}${num(tot.net)}${num(tot.pfe)}${num(tot.gr)}</tr></table>`) +
      `<div class="grid cols-2">
        <div class="card"><h3>Liability accounts <span class="hint">click to open GL</span></h3><table class="tbl">
          ${['2210', '2220', '2230', '2240'].map(c => `<tr class="clickable" data-goto="#/gl?acct=${c}"><td>${glLink(c, c + ' — ' + E().acct(c).name)}</td>${num(E().balanceOf(c, P()))}</tr>`).join('')}
        </table></div>
        <div class="card"><h3>Employee ledger</h3>
          <div class="form-row"><label>Employee <select id="emp-select">${PetraData.employees.map(e =>
        `<option value="${e.id}"${e.id === empId ? ' selected' : ''}>${esc(e.name)} — ${esc(e.designation)}</option>`).join('')}</select></label></div>
          <table class="tbl"><tr><th>Date</th><th>Ref</th><th>Description</th><th class="num">Amount</th></tr>${ledRows}</table>
        </div>
      </div>`;
  };

  /* ---------- Customer ledger ---------- */
  SCREENS.custled = (params) => {
    const id = params.id || PetraData.customers[0].id;
    const led = E().customerLedger(id, P());
    const c = led.customer;
    const exp = E().creditExposure(P()).find(x => x.customer.id === id);
    csvSets.cust = [['Date', 'Ref', 'Voucher', 'Description', 'Charge', 'Payment/credit', 'Balance'],
    ['', '', '', 'Opening balance', '', '', led.opening]];
    const rows = led.rows.map(r => {
      csvSets.cust.push([r.date, r.ref, r.vno, r.narration, r.charge, r.credit, r.balance]);
      return `<tr class="clickable" data-journal="${r.jid}"><td>${r.date}</td><td>${docLink(r.ref)}</td>
        <td>${esc(r.vno)}</td><td>${esc(r.narration)}</td>${num(r.charge)}${num(r.credit)}${num(r.balance)}</tr>`;
    }).join('');
    return pageHead('Customer Ledger & Statement',
      'Subsidiary ledger per customer — must always reconcile to GL control account 1100. Statement is export- and print-ready.') +
      `<div class="card no-print"><div class="form-row">
        <label>Customer <select id="cust-select">${PetraData.customers.map(x =>
        `<option value="${x.id}"${x.id === id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Territory <span class="badge">${esc((PetraData.territories.find(t => t.id === c.territory) || {}).name || '')}</span></label>
        <label>Credit limit <span class="badge ${exp.blocked ? 'red' : 'green'}">${fmt(exp.creditLimit)} · used ${pct(exp.utilization)}</span></label>
        <label>&nbsp;<button class="btn small" onclick="window.print()">Print statement</button></label>
      </div></div>` +
      tblSection(`Statement — ${esc(c.name)} (${periodLabel()})`, `ties to ${glLink('1100', 'GL 1100')}`,
        `<table class="tbl"><tr><th>Date</th><th>Ref</th><th>Voucher</th><th>Description</th><th class="num">Charge</th><th class="num">Payment/credit</th><th class="num">Balance</th></tr>
        <tr><td colspan="6"><i>Opening balance</i></td>${num(led.opening)}</tr>${rows}
        <tr class="total"><td colspan="6">Closing outstanding</td>${num(led.closing)}</tr></table>`, 'cust');
  };

  /* ---------- Vendor ledger ---------- */
  SCREENS.vendled = (params) => {
    const id = params.id || PetraData.vendors[0].id;
    const led = E().vendorLedger(id, P());
    csvSets.vend = [['Date', 'Ref', 'Voucher', 'Description', 'Bill', 'Payment', 'Balance'],
    ['', '', '', 'Opening balance', '', '', led.opening]];
    const rows = led.rows.map(r => {
      csvSets.vend.push([r.date, r.ref, r.vno, r.narration, r.bill, r.payment, r.balance]);
      return `<tr class="clickable" data-journal="${r.jid}"><td>${r.date}</td><td>${docLink(r.ref)}</td>
        <td>${esc(r.vno)}</td><td>${esc(r.narration)}</td>${num(r.bill)}${num(r.payment)}${num(r.balance)}</tr>`;
    }).join('');
    return pageHead('Vendor Ledger',
      'Subsidiary ledger per vendor — reconciles to GL control account 2000. Bills appear only after three-way matching.') +
      `<div class="card"><div class="form-row"><label>Vendor <select id="vend-select">${PetraData.vendors.map(x =>
        `<option value="${x.id}"${x.id === id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Terms <span class="badge">${esc(led.vendor.terms)}</span></label></div></div>` +
      tblSection(`Statement — ${esc(led.vendor.name)} (${periodLabel()})`, `ties to ${glLink('2000', 'GL 2000')}`,
        `<table class="tbl"><tr><th>Date</th><th>Ref</th><th>Voucher</th><th>Description</th><th class="num">Bill</th><th class="num">Payment</th><th class="num">Balance</th></tr>
        <tr><td colspan="6"><i>Opening balance</i></td>${num(led.opening)}</tr>${rows}
        <tr class="total"><td colspan="6">Closing payable</td>${num(led.closing)}</tr></table>`, 'vend');
  };

  /* ---------- Bank & cash ---------- */
  SCREENS.bank = (params) => {
    const id = params.id || PetraData.banks[0].id;
    const led = E().bankLedger(id, P());
    const cashTotal = PetraData.banks.reduce((s, b) => s + E().balanceOf(b.account, P()), 0);
    csvSets.bank = [['Date', 'Ref', 'Voucher', 'Description', 'Inflow', 'Outflow', 'Balance'],
    ['', '', '', 'Opening balance', '', '', led.opening]];
    const rows = led.rows.map(r => {
      csvSets.bank.push([r.date, r.ref, r.vno, r.narration, r.inflow, r.outflow, r.balance]);
      return `<tr class="clickable" data-journal="${r.jid}"><td>${r.date}</td><td>${r.ref ? docLink(r.ref) : ''}</td>
        <td>${esc(r.vno)}</td><td>${esc(r.narration)}</td>${num(r.inflow)}${num(r.outflow)}${num(r.balance)}</tr>`;
    }).join('');
    return pageHead('Bank & Cash Management',
      'Bank-wise books with daily position. Bank charges auto-post; reconciliation is a month-close gate.') +
      `<div class="grid cols-4">
        <div class="card kpi"><div class="kpi-label">Total cash & bank position</div><div class="kpi-value">${fmt(cashTotal)}</div>
        <div class="kpi-note">${PetraData.banks.map(b => `${esc(b.name)}: ${fmt(E().balanceOf(b.account, P()))}`).join(' · ')}</div></div>
        <div class="card kpi"><div class="kpi-label">Reconciliation status</div>
          <div class="kpi-value" style="font-size:14px"><span class="badge green">Matched to statement</span></div>
          <div class="kpi-note">demo assumption — all items matched for ${periodLabel()}</div></div>
      </div>
      <div class="card"><div class="form-row"><label>Account <select id="bank-select">${PetraData.banks.map(b =>
        `<option value="${b.id}"${b.id === id ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
        ${led.bank.accountNo ? `<label>Account no <span class="badge gray">${led.bank.accountNo}</span></label>` : ''}</div></div>` +
      tblSection(`${esc(led.bank.name)} — ${periodLabel()}`, null,
        `<table class="tbl"><tr><th>Date</th><th>Ref</th><th>Voucher</th><th>Description</th><th class="num">Inflow (Dr)</th><th class="num">Outflow (Cr)</th><th class="num">Balance</th></tr>
        <tr><td colspan="6"><i>Opening balance</i></td>${num(led.opening)}</tr>${rows}
        <tr class="total"><td colspan="6">Closing balance</td>${num(led.closing)}</tr></table>`, 'bank');
  };

  /* ---------- VAT ---------- */
  SCREENS.vat = () => {
    const reg = E().vatRegister(P());
    csvSets.vat = [['Date', 'Ref', 'Party', 'Type', 'Output VAT', 'Input VAT']];
    const rows = reg.rows.map(r => {
      csvSets.vat.push([r.date, r.ref, partyName(r.party), r.kind, r.output, r.input]);
      return `<tr class="clickable" data-doc="${r.ref}"><td>${r.date}</td><td>${docLink(r.ref)}</td>
        <td>${esc(partyName(r.party))}</td><td>${r.kind}</td>${num(r.output)}${num(r.input)}</tr>`;
    }).join('');
    const closeDoc = PetraData.sourceDocs.find(d => d.type === 'vat-close');
    return pageHead('VAT Register & Return',
      'Statutory VAT traceability: every register line links to its source document. The monthly close nets output against input.') +
      `<div class="grid cols-4">
        <div class="card kpi"><div class="kpi-label">Output VAT (sales)</div><div class="kpi-value">${fmt(reg.output)}</div></div>
        <div class="card kpi"><div class="kpi-label">Input VAT (purchases)</div><div class="kpi-value">${fmt(reg.input)}</div></div>
        <div class="card kpi ${reg.net >= 0 ? 'neg' : 'pos'}"><div class="kpi-label">Net VAT payable</div><div class="kpi-value">${fmt(reg.net)}</div>
          <div class="kpi-note">GL 2120 balance: ${fmt(E().balanceOf('2120', P()))} ${closeDoc ? '· closed via ' + docLink(closeDoc.id) : ''}</div></div>
        <div class="card kpi"><div class="kpi-label">VAT return — ${periodLabel()}</div>
          <div class="kpi-value" style="font-size:14px"><span class="badge ${Math.abs(reg.net - E().periodMovement('2120', P())) < 0.005 ? 'green' : 'red'}">Register ties to GL</span></div>
          <div class="kpi-note">${goto('#/challan', 'Generate Challan 6.3 →')}</div></div>
      </div>` +
      tblSection(`VAT register — ${periodLabel()}`, null,
        `<table class="tbl"><tr><th>Date</th><th>Ref</th><th>Party</th><th>Type</th><th class="num">Output VAT</th><th class="num">Input VAT</th></tr>${rows}
        <tr class="total"><td colspan="4">Totals</td>${num(reg.output)}${num(reg.input)}</tr>
        <tr class="total"><td colspan="4">Net VAT payable (output − input)</td><td class="num" colspan="2">${fmt(reg.net)}</td></tr></table>`, 'vat');
  };

  /* ---------- Challan 6.3 ---------- */
  SCREENS.challan = (params) => {
    const invoices = PetraData.sourceDocs.filter(d => d.type === 'invoice');
    const id = params.inv || invoices[0].id;
    const inv = invoices.find(i => i.id === id);
    const hdr = lsGet(LS.challan, { name: PetraData.company.name, address: PetraData.company.address, bin: PetraData.company.vatRegNo });
    const cust = PetraData.customers.find(c => c.id === inv.party);
    const itemRows = inv.items.map(it => {
      const p = PetraData.products.find(x => x.id === it.product);
      const value = it.qty * it.price, vat = value * (p.vatRate / 100);
      return `<tr><td>${esc(p.name)}</td><td class="num">${fmt(it.qty)} pcs</td><td class="num">${fmt(it.price)}</td>
        <td class="num">${fmt(value)}</td><td class="num">${p.vatRate}%</td><td class="num">${fmt(vat)}</td><td class="num">${fmt(value + vat)}</td></tr>`;
    }).join('');
    return pageHead('Challan 6.3 (Mushak-6.3) — on-demand generation',
      'Tax-invoice challan generated from any posted sales invoice. Header block is customizable (requirement: “Challan format customized option”). Final statutory format is a client clarification.') +
      `<div class="card no-print"><div class="form-row">
        <label>Invoice <select id="challan-inv">${invoices.map(i =>
        `<option value="${i.id}"${i.id === id ? ' selected' : ''}>${i.id} — ${esc(partyName(i.party))}</option>`).join('')}</select></label>
        <label>Seller name <input id="ch-name" value="${esc(hdr.name)}"></label>
        <label>BIN <input id="ch-bin" value="${esc(hdr.bin)}"></label>
        <label style="flex:1">Address <input id="ch-addr" value="${esc(hdr.address)}" style="width:100%"></label>
        <label>&nbsp;<button class="btn primary small" id="ch-print">Print / PDF</button></label>
      </div></div>
      <div class="voucher-doc" id="challan-doc">
        <div class="vh-org"><p>Government of the People’s Republic of Bangladesh — National Board of Revenue</p>
          <h2>${esc(hdr.name)}</h2><p>${esc(hdr.address)}</p><p>BIN: ${esc(hdr.bin)}</p></div>
        <div class="vh-title">Mushak-6.3 — Tax Invoice (Challan)</div>
        <div class="kv">
          <dt>Challan no</dt><dd>CH-${inv.id}</dd>
          <dt>Invoice</dt><dd>${inv.id} dated ${inv.date}</dd>
          <dt>Buyer</dt><dd>${esc(cust.name)}</dd>
          <dt>Buyer territory</dt><dd>${esc((PetraData.territories.find(t => t.id === cust.territory) || {}).name || '')}</dd>
          <dt>Payment terms</dt><dd>${esc(cust.terms)} (due ${inv.dueDate})</dd>
        </div>
        <table><tr><th>Description of goods</th><th>Qty</th><th>Unit price</th><th>Value</th><th>VAT rate</th><th>VAT</th><th>Total incl. VAT</th></tr>
          ${itemRows}
          <tr><td colspan="3"><b>Total</b></td><td class="num"><b>${fmt(inv.subtotal)}</b></td><td></td>
          <td class="num"><b>${fmt(inv.vat)}</b></td><td class="num"><b>${fmt(inv.gross)}</b></td></tr></table>
        <div class="sig-row"><div class="sig">Prepared by</div><div class="sig">Checked by</div><div class="sig">Authorised signatory</div></div>
      </div>`;
  };

  /* ---------- Trial Balance ---------- */
  SCREENS.tb = () => {
    const tb = E().trialBalance(P());
    csvSets.tb = [['Code', 'Account', 'Group', 'Debit', 'Credit']];
    const rows = tb.rows.map(r => {
      csvSets.tb.push([r.code, r.name, r.group, r.drBal, r.crBal]);
      return `<tr class="clickable" data-goto="#/gl?acct=${r.code}"><td>${r.code}</td><td>${esc(r.name)}</td><td>${esc(r.group)}</td>${num(r.drBal)}${num(r.crBal)}</tr>`;
    }).join('');
    csvSets.tb.push(['', 'TOTAL', '', tb.totDr, tb.totCr]);
    return pageHead(`Trial Balance — ${periodLabel()}`,
      'First control report: proves total debits equal total credits before statements are trusted. Click any line to drill into its ledger.') +
      `<p><span class="badge ${tb.balanced ? 'green' : 'red'}">${tb.balanced ? 'BALANCED' : 'OUT OF BALANCE'}</span></p>` +
      tblSection('Trial balance', 'cumulative balances incl. opening', `<table class="tbl">
        <tr><th>Code</th><th>Account</th><th>Group</th><th class="num">Debit</th><th class="num">Credit</th></tr>${rows}
        <tr class="total"><td colspan="3">Total</td>${num(tb.totDr)}${num(tb.totCr)}</tr></table>`, 'tb');
  };

  /* ---------- P&L ---------- */
  SCREENS.pnl = () => {
    const pl = E().profitAndLoss(P());
    csvSets.pnl = [['Line', 'Amount']];
    const line = (label, amt, opts) => {
      csvSets.pnl.push([label.replace(/<[^>]+>/g, ''), amt]);
      return `<tr class="${opts && opts.cls || ''}${opts && opts.acct ? ' clickable' : ''}"${opts && opts.acct ? ` data-goto="#/gl?acct=${opts.acct}"` : ''}><td>${label}</td>${num(amt)}</tr>`;
    };
    let rows = '';
    pl.revenue.forEach(r => rows += line(`${r.code} — ${esc(r.name)}`, r.amount, { acct: r.code }));
    pl.salesReturn.forEach(r => rows += line(`Less: ${r.code} — ${esc(r.name)}`, -r.amount, { acct: r.code }));
    rows += line('<b>Net Sales</b>', pl.netSales, { cls: 'section' });
    pl.cogs.forEach(r => rows += line(`${r.code} — ${esc(r.name)}`, -r.amount, { acct: r.code }));
    rows += line('<b>Gross Profit</b>', pl.grossProfit, { cls: 'section' });
    pl.opex.forEach(r => rows += line(`${r.code} — ${esc(r.name)}`, -r.amount, { acct: r.code }));
    rows += `<tr class="total"><td>Net Profit / (Loss)</td>${num(pl.netProfit)}</tr>`;
    return pageHead(`Profit & Loss — ${periodLabel()}`,
      'Period activity only (no opening balances). Sales returns are shown separately, never silently netted. Click a line to open its ledger; dimension tags (cost center / territory) travel on every journal line.') +
      tblSection('Statement', null, `<table class="tbl"><tr><th>Line</th><th class="num">Amount</th></tr>${rows}</table>`, 'pnl');
  };

  /* ---------- Balance Sheet ---------- */
  SCREENS.bs = () => {
    const bs = E().balanceSheet(P());
    csvSets.bs = [['Side', 'Line', 'Amount']];
    const side = (title, rows, total, totalLabel, extra) => {
      let h = `<tr class="section"><td colspan="2">${title}</td></tr>`;
      rows.forEach(r => {
        csvSets.bs.push([title, `${r.code} — ${r.name}`, r.amount]);
        h += `<tr class="clickable" data-goto="#/gl?acct=${r.code}"><td>${r.code} — ${esc(r.name)}</td>${num(r.amount)}</tr>`;
      });
      if (extra) { csvSets.bs.push([title, extra.label, extra.amount]); h += `<tr class="clickable" data-goto="#/pnl"><td>${extra.label}</td>${num(extra.amount)}</tr>`; }
      csvSets.bs.push([title, totalLabel, total]);
      h += `<tr class="total"><td>${totalLabel}</td>${num(total)}</tr>`;
      return h;
    };
    return pageHead(`Balance Sheet — as at ${E().period(P()).end}`,
      'Financial position with drill-down: assets into bank/customer/inventory ledgers, liabilities into vendor/VAT/payroll ledgers. Equity includes the current period result from the P&L.') +
      `<p><span class="badge ${bs.balanced ? 'green' : 'red'}">${bs.balanced ? 'ASSETS = LIABILITIES + EQUITY' : 'DOES NOT BALANCE'}</span></p>
      <div class="grid cols-2">
        <div class="card"><div class="tbl-wrap"><table class="tbl">
          ${side('Assets', bs.assets, bs.totalAssets, 'Total Assets')}</table></div></div>
        <div class="card"><div class="tbl-wrap"><table class="tbl">
          ${side('Liabilities', bs.liabilities, bs.totalLiabilities, 'Total Liabilities')}
          ${side('Equity', bs.equityAccts, bs.totalEquity, 'Total Equity', { label: 'Current period profit / (loss)', amount: bs.earnings })}
          <tr class="total"><td>Total Liabilities & Equity</td>${num(bs.totalLiabilities + bs.totalEquity)}</tr></table></div>
          <div style="margin-top:8px">${csvBtn('bs')}</div></div>
      </div>`;
  };

  /* ---------- Cash Flow ---------- */
  SCREENS.cf = () => {
    const cf = E().cashFlow(P());
    csvSets.cf = [['Line', 'Amount']];
    csvSets.cf.push(['Opening cash and bank', cf.opening]);
    const rows = cf.operating.map(r => {
      csvSets.cf.push([r.label, r.amount]);
      return `<tr><td>${esc(r.label)} <span class="sub">${r.refs.map(jLink).join(' ')}</span></td>${num(r.amount)}</tr>`;
    }).join('');
    csvSets.cf.push(['Net operating cash flow', cf.netOperating], ['Closing cash and bank', cf.closing]);
    return pageHead(`Cash Flow Statement — ${periodLabel()}`,
      'Built from actual bank/cash movements only (accrual items like unpaid AP, VAT and payroll liabilities are excluded — they sit in the P&L and Balance Sheet).') +
      tblSection('Statement', 'operating / investing / financing', `<table class="tbl"><tr><th>Line</th><th class="num">Amount</th></tr>
        <tr class="section"><td>Opening cash and bank</td>${num(cf.opening)}</tr>
        <tr class="section"><td colspan="2">Operating activities</td></tr>${rows}
        <tr><td><b>Net operating cash flow</b></td>${num(cf.netOperating)}</tr>
        <tr><td>Investing activities</td>${num(cf.netInvesting)}</tr>
        <tr><td>Financing activities</td>${num(cf.netFinancing)}</tr>
        <tr class="total"><td>Closing cash and bank</td>${num(cf.closing)}</tr></table>`, 'cf');
  };

  /* ---------- AR / AP aging ---------- */
  function agingScreen(kind) {
    const isAR = kind === 'ar';
    const ag = isAR ? E().arAging(P()) : E().apAging(P());
    const buckets = ['Current', '1-30 days', '31-60 days', '61-90 days', '90+ days'];
    const byBucket = buckets.map(b => [b, ag.rows.filter(r => r.bucket === b).reduce((s, r) => s + r.outstanding, 0)]);
    csvSets.aging = [[isAR ? 'Customer' : 'Vendor', isAR ? 'Invoice' : 'Bill', 'Date', 'Due', 'Gross', 'Settled', 'Outstanding', 'Bucket']];
    const rows = ag.rows.map(r => {
      const party = isAR ? r.customer : r.vendor, docId = isAR ? r.invoice : r.bill;
      csvSets.aging.push([party.name, docId, r.date, r.dueDate, r.gross, r.settled, r.outstanding, r.bucket]);
      return `<tr class="clickable" data-doc="${docId}"><td>${esc(party.name)}
        <div class="sub">${goto(isAR ? '#/custled?id=' + party.id : '#/vendled?id=' + party.id, 'open statement')}</div></td>
        <td>${docLink(docId)}</td><td>${r.date}</td><td>${r.dueDate}</td>${num(r.gross)}${num(r.settled)}${num(r.outstanding)}
        <td><span class="badge ${r.bucket === 'Paid' ? 'green' : r.bucket === 'Current' ? 'gray' : 'red'}">${r.bucket}</span></td></tr>`;
    }).join('');
    return pageHead(`${isAR ? 'Customer Receivable (AR)' : 'Vendor Payable (AP)'} Aging — as of ${ag.asOf}`,
      `Invoice-wise open items with configurable buckets. ${isAR ? 'Feeds credit exposure and collection follow-up.' : 'Feeds payment scheduling and cash planning.'}`) +
      `<div class="grid cols-4">${byBucket.map(([b, v]) =>
        `<div class="card kpi"><div class="kpi-label">${b}</div><div class="kpi-value">${fmt(v)}</div></div>`).join('')}</div>` +
      tblSection(`Open items — total outstanding ${fmt(ag.total)}`, null,
        `<table class="tbl"><tr><th>${isAR ? 'Customer' : 'Vendor'}</th><th>${isAR ? 'Invoice' : 'Bill'}</th><th>Date</th><th>Due</th><th class="num">Gross</th><th class="num">Settled</th><th class="num">Outstanding</th><th>Bucket</th></tr>${rows}</table>`, 'aging');
  }
  SCREENS.araging = () => agingScreen('ar');
  SCREENS.apaging = () => agingScreen('ap');

  /* ---------- Outstanding & credit exposure ---------- */
  SCREENS.outstanding = () => {
    const exp = E().creditExposure(P());
    const rows = exp.map(x => `<tr>
      <td>${esc(x.customer.name)}<div class="sub">${goto('#/custled?id=' + x.customer.id, 'statement')} · ${goto('#/araging', 'aging')}</div></td>
      ${num(x.creditLimit)}${num(x.outstanding)}${num(x.available)}
      <td><div class="util-bar${x.utilization > 1 ? ' over' : ''}"><div style="width:${Math.min(100, x.utilization * 100)}%"></div></div>
      <span class="sub">${pct(x.utilization)}</span></td>
      <td>${x.blocked ? '<span class="badge red">BLOCKED</span>' : '<span class="badge green">OK</span>'}</td></tr>`).join('');
    return pageHead('Outstanding & Credit Exposure',
      'Management receivable summary: the same open-item source drives outstanding, aging and credit limit enforcement — one number, three views.') +
      tblSection('Customer credit exposure', 'demands beyond the available limit are blocked at approval',
        `<table class="tbl"><tr><th>Customer</th><th class="num">Credit limit</th><th class="num">Outstanding</th><th class="num">Available</th><th>Utilization</th><th>Status</th></tr>${rows}</table>`);
  };

  /* ---------- Budget vs Actual ---------- */
  SCREENS.budget = (params) => {
    const version = params.v || 'Original';
    const bva = E().budgetVsActual(version, P());
    csvSets.budget = [['Account', 'Cost center', 'Budget', 'Actual', 'Variance', 'Utilization']];
    const rows = bva.rows.map(r => {
      csvSets.budget.push([`${r.acct} ${r.name}`, r.cc, r.budget, r.actual, r.variance, r.utilization]);
      return `<tr class="clickable" data-goto="#/gl?acct=${r.acct}">
        <td>${r.acct} — ${esc(r.name)}</td><td>${esc(ccName(r.cc))}</td>${num(r.budget)}${num(r.actual)}${num(r.variance)}
        <td><div class="util-bar${r.over ? ' over' : ''}"><div style="width:${Math.min(100, Math.abs(r.utilization) * 100)}%"></div></div>
        <span class="sub">${pct(r.utilization)}</span></td>
        <td>${r.over ? '<span class="badge red">Over / short</span>' : '<span class="badge green">Within</span>'}</td></tr>`;
    }).join('');
    return pageHead(`Budget vs Actual — ${periodLabel()}`,
      'Budget versions (Original / Revised) by account head and cost center. Purchase and expense approvals validate against the active version.') +
      `<div class="card"><div class="form-row"><label>Version <select id="budget-version">
        ${['Original', 'Revised'].map(v => `<option${v === version ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div></div>` +
      tblSection(`${version} budget`, 'revenue rows: short of budget flags red; expense rows: overrun flags red',
        `<table class="tbl"><tr><th>Account</th><th>Cost center</th><th class="num">Budget</th><th class="num">Actual</th><th class="num">Variance</th><th>Utilization</th><th>Status</th></tr>${rows}</table>`, 'budget');
  };

  /* ---------- Ratios ---------- */
  SCREENS.ratios = () => {
    const list = E().ratios(P());
    const groups = ['Liquidity', 'Solvency', 'Efficiency'];
    const fmtVal = r => r.value === null ? '–'
      : r.fmt === 'pct' ? pct(r.value)
        : r.fmt === 'days' ? (Math.round(r.value * 100) / 100) + ' days'
          : (Math.round(r.value * 100) / 100) + 'x';
    return pageHead(`Ratio Analysis — ${periodLabel()}`,
      'Liquidity, solvency and efficiency ratios with formula, numerator and denominator shown — management can verify every figure against its source report.') +
      groups.map(gr => `<h3 style="margin:14px 0 8px">${gr} ratios</h3><div class="grid cols-4">` +
        list.filter(r => r.group === gr).map(r => `<div class="card ratio-card">
          <div class="kpi-label">${r.name}</div><div class="val${r.value !== null && r.value < 0 ? ' neg-num' : ''}">${fmtVal(r)}</div>
          <div class="formula">${esc(r.formula)}</div>
          <div class="nums">${fmt(r.numerator)} / ${fmt(r.denominator)} · sources: ${goto('#/bs', 'BS')} ${goto('#/pnl', 'P&L')}</div>
        </div>`).join('') + `</div>`).join('');
  };

  /* ---------- Period close ---------- */
  SCREENS.close = () => {
    const p = E().period(P());
    const recon = E().reconciliationChecks(P());
    csvSets.close = [['Gate', 'Expected', 'Actual', 'Status']];
    const rows = recon.checks.map(c => {
      csvSets.close.push([c.name, c.expected, c.actual, c.pass ? 'PASS' : 'FAIL']);
      return `<tr><td>${esc(c.name)}<div class="sub">${esc(c.detail)}</div></td>
      <td class="num">${typeof c.expected === 'number' ? fmt(c.expected) : esc(c.expected)}</td>
      <td class="num">${typeof c.actual === 'number' ? fmt(c.actual) : esc(c.actual)}</td>
      <td><span class="badge ${c.pass ? 'green' : 'red'}">${c.pass ? 'PASS' : 'FAIL'}</span></td></tr>`;
    }).join('');
    const originallyClosed = (PetraData.periods.find(x => x.id === p.id) || {}).status === 'closed';
    let action = '';
    if (state.role !== 'management') {
      if (p.status === 'open') {
        action = `<button class="btn primary" id="close-period-btn" ${recon.allPass ? '' : 'disabled'}>
          Close & lock ${p.label}</button> ${recon.allPass ? '' : '<span class="note">all gates must pass first</span>'}`;
      } else if (!originallyClosed) {
        action = `<button class="btn danger" id="reopen-period-btn">Re-open ${p.label} (authorized workflow)</button>`;
      } else {
        action = `<span class="note">This period is the closed demo baseline and stays locked. Switch to Jun 2026 (topbar) to try the close/lock workflow.</span>`;
      }
    }
    return pageHead(`Period Close — ${p.label}`,
      'Month-end control: every gate below must pass before the period can be locked. A locked period blocks all posting (try it from “+ Journal Voucher”).') +
      `<div class="card"><h3>Status: <span class="badge ${p.status === 'closed' ? 'red' : 'green'}">${p.status.toUpperCase()}</span>
        <span class="hint">gates ${recon.allPass ? 'all pass' : 'FAILING'}</span></h3>${action}</div>` +
      tblSection('Month-close gates', null,
        `<table class="tbl"><tr><th>Gate</th><th class="num">Expected</th><th class="num">Actual</th><th>Status</th></tr>${rows}</table>`, 'close');
  };

  /* ---------- Audit trail ---------- */
  SCREENS.audit = () => {
    const jRows = E().journals.map(j => `<tr class="clickable" data-journal="${j.id}">
      <td>${j.id}${j.manual ? ' <span class="badge amber">manual</span>' : ' <span class="badge gray">system</span>'}</td>
      <td>${j.date}</td><td>${esc(j.vno)}</td><td>${esc(j.postedBy)}</td><td>${esc(j.postedAt)}</td><td>${esc(j.status)}</td></tr>`).join('');
    const appRows = PetraData.sourceDocs.filter(d => d.approvals).flatMap(d =>
      d.approvals.map(a => `<tr class="clickable" data-doc="${d.id}"><td>${docLink(d.id)}</td>
        <td>${esc(a.role)}</td><td>${esc(a.user)}</td><td>${esc(a.action)}</td><td>${esc(a.at)}</td></tr>`)).join('');
    return pageHead('Audit Trail',
      'Complete traceability: who posted every voucher and who approved every workflow step, with timestamps.') +
      tblSection('Posting log', null,
        `<table class="tbl"><tr><th>Journal</th><th>Date</th><th>Voucher</th><th>Posted by</th><th>Posted at</th><th>Status</th></tr>${jRows}</table>`) +
      tblSection('Approval log', null,
        `<table class="tbl"><tr><th>Document</th><th>Role</th><th>User</th><th>Action</th><th>At</th></tr>${appRows}</table>`);
  };

  /* ============================== drawer (drill-down) ============================== */
  function openDrawer(kind, id, tab) {
    state.drawer = { kind, id, tab: tab || 'summary' };
    document.getElementById('drawer').classList.remove('hidden');
    document.getElementById('drawer-backdrop').classList.remove('hidden');
    renderDrawer();
  }
  function closeDrawer() {
    state.drawer = null;
    document.getElementById('drawer').classList.add('hidden');
    document.getElementById('drawer-backdrop').classList.add('hidden');
  }

  function drawerTabs(tabs, active) {
    return tabs.map(([id, label]) =>
      `<span class="drawer-tab${id === active ? ' active' : ''}" data-tab="${id}">${label}</span>`).join('');
  }

  function journalLinesTable(j) {
    return `<table class="tbl"><tr><th>Account</th><th>Dims</th><th class="num">Debit</th><th class="num">Credit</th></tr>` +
      j.lines.map(l => `<tr><td>${glLink(l.acct, l.acct + ' — ' + E().acct(l.acct).name)}${l.party ? `<div class="sub">${esc(partyName(l.party))}</div>` : ''}</td>
        <td class="sub">${[l.cc ? ccName(l.cc) : '', l.terr || ''].filter(Boolean).join(' · ')}</td>${num(l.dr)}${num(l.cr)}</tr>`).join('') +
      (() => { const t = E().journalTotals(j); return `<tr class="total"><td colspan="2">Total</td>${num(t.dr)}${num(t.cr)}</tr>`; })() +
      `</table>`;
  }

  function renderDrawer() {
    if (!state.drawer) return;
    const { kind, id, tab } = state.drawer;
    const titleEl = document.getElementById('drawer-title');
    const tabsEl = document.getElementById('drawer-tabs');
    const bodyEl = document.getElementById('drawer-body');

    if (kind === 'journal') {
      const j = E().journalById(id);
      if (!j) return;
      const doc = j.ref ? E().docById(j.ref) : null;
      titleEl.innerHTML = `<div class="t-kind">Journal voucher · ${esc(j.vtype)}</div><div class="t-main">${j.id} — ${esc(j.vno)}</div>`;
      const tabs = [['summary', 'Voucher'], ['gl', 'GL Impact'], ['source', 'Source Doc'], ['drill', 'Drill Next']];
      tabsEl.innerHTML = drawerTabs(tabs, tab);
      if (tab === 'summary') {
        bodyEl.innerHTML = `<div class="voucher-doc">
          <div class="vh-org"><h2>${esc(PetraData.company.name)}</h2><p>${esc(PetraData.company.address)}</p></div>
          <div class="vh-title">${esc(j.vtype)} Voucher</div>
          <div class="kv"><dt>No.</dt><dd>${esc(j.vno)}</dd><dt>Dated</dt><dd>${j.date}</dd>
          <dt>Ref.</dt><dd>${j.ref ? docLink(j.ref) : '—'}</dd><dt>Posted by</dt><dd>${esc(j.postedBy)} at ${esc(j.postedAt)}</dd></div>
          ${journalLinesTable(j)}
          <p><i>On account of:</i> ${esc(j.narration)}</p>
          <div class="sig-row"><div class="sig">Prepared by</div><div class="sig">Checked by</div><div class="sig">Authorised signatory</div></div>
        </div>
        <p style="margin-top:10px"><button class="btn small" id="print-drawer">Print voucher</button></p>`;
      } else if (tab === 'gl') {
        bodyEl.innerHTML = `<h4>Accounts touched</h4>${journalLinesTable(j)}
          <p class="note">Click an account to open its full ledger for ${periodLabel()}.</p>`;
      } else if (tab === 'source') {
        bodyEl.innerHTML = doc
          ? `<h4>${esc(doc.title)}</h4><p>${esc(doc.description)}</p>
             <div class="kv"><dt>Document</dt><dd>${docLink(doc.id)}</dd><dt>Type</dt><dd>${doc.type}</dd>
             <dt>Date</dt><dd>${doc.date}</dd>${doc.party ? `<dt>Party</dt><dd>${esc(partyName(doc.party))}</dd>` : ''}</div>
             <p class="note">Open the document chip for the full drill-down.</p>`
          : `<p class="empty">No source document (manual voucher).</p>`;
      } else {
        const links = [];
        for (const l of j.lines) {
          links.push(glLink(l.acct, `GL ${l.acct} — ${E().acct(l.acct).name}`));
          if (l.party) {
            if (l.party.startsWith('CUST')) links.push(goto('#/custled?id=' + l.party, `Customer ledger — ${partyName(l.party)}`));
            if (l.party.startsWith('VEND')) links.push(goto('#/vendled?id=' + l.party, `Vendor ledger — ${partyName(l.party)}`));
            if (l.party.startsWith('BANK') || l.party.startsWith('CASH')) links.push(goto('#/bank?id=' + l.party, `Bank book — ${partyName(l.party)}`));
          }
        }
        links.push(goto('#/tb', 'Trial Balance'), goto('#/pnl', 'Profit & Loss'), goto('#/bs', 'Balance Sheet'));
        bodyEl.innerHTML = `<h4>Drill targets</h4><p>${[...new Set(links)].map(l => `<div style="margin:4px 0">${l}</div>`).join('')}</p>`;
      }
      return;
    }

    /* source document drawer */
    const d = E().docById(id);
    if (!d) return;
    titleEl.innerHTML = `<div class="t-kind">${esc(d.module)} · ${esc(d.type)}</div><div class="t-main">${d.id} — ${esc(d.title)}</div>`;
    const journals = E().journalsForDoc(d.id);
    const tabs = [['summary', 'Summary'], ['journals', `Journals (${journals.length})`], ['gl', 'GL Impact'], ['related', 'Related & Reports']];
    tabsEl.innerHTML = drawerTabs(tabs, tab);
    const bodyParts = [];
    if (tab === 'summary') {
      bodyParts.push(`<p>${esc(d.description)}</p><div class="kv">
        <dt>Date</dt><dd>${d.date}</dd>
        ${d.party ? `<dt>Party</dt><dd>${esc(partyName(d.party))}</dd>` : ''}
        ${d.bank ? `<dt>Bank</dt><dd>${esc(partyName(d.bank))}</dd>` : ''}
        ${d.amount !== undefined ? `<dt>Amount</dt><dd>${fmt(d.amount)}</dd>` : ''}
        ${d.subtotal !== undefined ? `<dt>Subtotal / VAT / Gross</dt><dd>${fmt(d.subtotal)} / ${fmt(d.vat)} / ${fmt(d.gross)}</dd>` : ''}
        ${d.dueDate ? `<dt>Due date</dt><dd>${d.dueDate}</dd>` : ''}
        ${d.costCenter ? `<dt>Cost center</dt><dd>${esc(ccName(d.costCenter))}</dd>` : ''}</div>`);
      if (d.items) {
        const hasPrice = d.items.some(i => i.price !== undefined);
        const hasCost = d.items.some(i => i.cost !== undefined);
        const isPurchase = d.type === 'po' || d.type === 'bill' || d.type === 'grn';
        const priceLabel = isPurchase ? 'Purchase price (becomes inventory cost)' : 'Selling price';
        bodyParts.push(`<h4>Items</h4><table class="tbl"><tr><th>Product</th><th class="num">Qty</th>
          ${hasPrice ? `<th class="num">${priceLabel}</th>` : ''}${hasCost ? '<th class="num">Unit cost</th>' : ''}</tr>` +
          d.items.map(i => `<tr><td>${esc(prodName(i.product))}</td>${num(i.qty || i.qtyReceived)}
            ${hasPrice ? num(i.price) : ''}${hasCost ? num(i.cost) : ''}</tr>`).join('') + `</table>`);
        if (hasCost && !hasPrice) bodyParts.push(
          `<p class="note">Inventory documents move stock at <b>unit cost</b> (what Petra paid), not selling price — this is what drives the COGS/inventory posting. The selling price lives on the commercial documents (demand, invoice). The gap between the two is the gross profit.</p>`);
        if (hasCost && hasPrice) bodyParts.push(
          `<p class="note">Both rates shown: <b>selling price</b> reverses revenue/AR; <b>unit cost</b> reverses COGS/restocks inventory.</p>`);
      }
      if (d.slips) {
        bodyParts.push(`<h4>Payroll slips</h4><table class="tbl"><tr><th>Employee</th><th class="num">Gross</th><th class="num">Net</th></tr>` +
          d.slips.map(s => `<tr><td>${esc(partyName(s.employee))}</td>${num(s.gross)}${num(s.net)}</tr>`).join('') + `</table>`);
      }
      if (d.threeWayMatch) {
        const m = d.threeWayMatch;
        bodyParts.push(`<h4>Three-way match <span class="badge ${m.status === 'Matched' ? 'green' : 'red'}">${m.status}</span></h4>
          <table class="tbl"><tr><th>Leg</th><th>Doc</th><th class="num">Qty</th><th class="num">Amount</th></tr>
          <tr><td>Purchase order</td><td>${docLink(m.po.doc)}</td>${num(m.po.qty)}${num(m.po.amount)}</tr>
          <tr><td>Goods receipt</td><td>${docLink(m.grn.doc)}</td>${num(m.grn.qty)}<td class="num">—</td></tr>
          <tr><td>Vendor bill</td><td>${d.id}</td>${num(m.bill.qty)}${num(m.bill.amount)}</tr></table>`);
      }
      if (d.allocations) {
        bodyParts.push(`<h4>Settlement allocation</h4><table class="tbl"><tr><th>Applied to</th><th class="num">Amount</th></tr>` +
          d.allocations.map(a => `<tr><td>${docLink(a.doc)}</td>${num(a.amount)}</tr>`).join('') + `</table>`);
      }
      if (d.approvals) {
        bodyParts.push(`<h4>Approval trail</h4><table class="tbl"><tr><th>Role</th><th>User</th><th>Action</th><th>At</th></tr>` +
          d.approvals.map(a => `<tr><td>${esc(a.role)}</td><td>${esc(a.user)}</td><td>${esc(a.action)}</td><td>${esc(a.at)}</td></tr>`).join('') + `</table>`);
      }
    } else if (tab === 'journals') {
      bodyParts.push(journals.length
        ? journals.map(j => `<h4>${jLink(j.id)} · ${esc(j.vno)} · ${j.date}</h4><p class="note">${esc(j.narration)}</p>${journalLinesTable(j)}`).join('')
        : `<p class="empty">No direct GL posting (pre-accounting document — e.g. demand, PO or GRN under accrual-at-bill policy).</p>`);
    } else if (tab === 'gl') {
      const agg = new Map();
      for (const j of journals) for (const l of j.lines) {
        const a = agg.get(l.acct) || { dr: 0, cr: 0 };
        a.dr += l.dr || 0; a.cr += l.cr || 0; agg.set(l.acct, a);
      }
      bodyParts.push(agg.size
        ? `<h4>Net GL impact of this document</h4><table class="tbl"><tr><th>Account</th><th class="num">Debit</th><th class="num">Credit</th></tr>` +
        [...agg.entries()].map(([code, v]) => `<tr><td>${glLink(code, code + ' — ' + E().acct(code).name)}</td>${num(v.dr)}${num(v.cr)}</tr>`).join('') + `</table>`
        : `<p class="empty">No GL impact.</p>`);
    } else {
      const rel = [];
      (d.links || []).forEach(l => rel.push(docLink(l)));
      bodyParts.push(`<h4>Linked documents</h4><p>${rel.join(' ') || '<span class="empty">none</span>'}</p>`);
      const reports = [];
      if (d.type === 'invoice' || d.type === 'credit-note' || d.type === 'receipt') {
        reports.push(goto('#/custled?id=' + d.party, 'Customer ledger'), goto('#/araging', 'AR aging'),
          goto('#/outstanding', 'Credit exposure'), goto('#/pnl', 'P&L'), goto('#/vat', 'VAT register'));
      }
      if (d.type === 'bill' || d.type === 'ap-payment' || d.type === 'po' || d.type === 'grn') {
        reports.push(goto('#/vendled?id=' + (d.party || 'VEND-001'), 'Vendor ledger'), goto('#/apaging', 'AP aging'), goto('#/vat', 'VAT register'));
      }
      if (d.type === 'gatepass' || d.type === 'adjustment' || d.type === 'grn') reports.push(goto('#/inventory', 'Inventory valuation'));
      if (d.type === 'payroll-run' || d.type === 'salary-payment') reports.push(goto('#/payroll', 'Payroll'), goto('#/pnl', 'P&L'));
      if (d.type === 'vat-close') reports.push(goto('#/vat', 'VAT register & return'));
      if (d.bank) reports.push(goto('#/bank?id=' + d.bank, 'Bank book'), goto('#/cf', 'Cash Flow'));
      reports.push(goto('#/tb', 'Trial Balance'), goto('#/bs', 'Balance Sheet'));
      bodyParts.push(`<h4>Report impact / drill targets</h4>${[...new Set(reports)].map(r => `<div style="margin:4px 0">${r}</div>`).join('')}`);
    }
    bodyEl.innerHTML = bodyParts.join('');
  }

  /* ============================== manual JV modal ============================== */
  function openJvModal() {
    const root = document.getElementById('modal-root');
    const card = document.getElementById('modal-card');
    const acctOpts = PetraData.accounts.map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('');
    const ccOpts = `<option value="">—</option>` + PetraData.costCenters.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    const lineRow = () => `<tr>
      <td><select class="jv-acct"><option value="">select account…</option>${acctOpts}</select></td>
      <td><select class="jv-cc">${ccOpts}</select></td>
      <td><input class="jv-dr num" type="number" min="0" step="0.01" placeholder="0"></td>
      <td><input class="jv-cr num" type="number" min="0" step="0.01" placeholder="0"></td></tr>`;
    card.innerHTML = `<h2>New Journal Voucher <span class="badge amber">advanced demo</span></h2>
      <p class="note">This goes beyond the read-only visualizer scope on purpose: it exists to demonstrate the
      posting controls of requirement 2.5 — balanced debits/credits, valid accounts, and an OPEN financial period.
      May 2026 is locked — try it and the period lock will block you. June 2026 is open.
      Posted vouchers live only in your browser (localStorage); “Reset demo” removes them.</p>
      <div class="form-row">
        <label>Date <input type="date" id="jv-date" value="2026-06-05" min="2026-05-01" max="2026-06-30"></label>
        <label>Voucher type <select id="jv-type"><option>Journal</option><option>Bank Payment</option><option>Bank Receipt</option><option>Contra</option></select></label>
        <label style="flex:1">Narration <input id="jv-narr" placeholder="On account of…" style="width:100%"></label>
      </div>
      <table class="tbl jv-lines" id="jv-lines"><tr><th>Account</th><th>Cost center</th><th class="num" style="width:120px">Debit</th><th class="num" style="width:120px">Credit</th></tr>
      ${lineRow()}${lineRow()}${lineRow()}${lineRow()}</table>
      <p><button class="btn small" id="jv-add-line">+ Add line</button></p>
      <div class="jv-totals" id="jv-totals"></div>
      <ul class="form-errors" id="jv-errors"></ul>
      <div style="display:flex; gap:8px; justify-content:flex-end">
        <button class="btn" id="jv-cancel">Cancel</button>
        <button class="btn primary" id="jv-post">Post voucher</button>
      </div>`;
    root.classList.remove('hidden');

    const readLines = () => [...card.querySelectorAll('#jv-lines tr')].slice(1).map(tr => ({
      acct: tr.querySelector('.jv-acct').value,
      cc: tr.querySelector('.jv-cc').value || undefined,
      dr: parseFloat(tr.querySelector('.jv-dr').value) || 0,
      cr: parseFloat(tr.querySelector('.jv-cr').value) || 0
    })).filter(l => l.acct || l.dr || l.cr);

    const refreshTotals = () => {
      const ls = readLines();
      const dr = ls.reduce((s, l) => s + l.dr, 0), cr = ls.reduce((s, l) => s + l.cr, 0);
      const ok = Math.abs(dr - cr) < 0.005 && dr > 0;
      document.getElementById('jv-totals').innerHTML =
        `Dr ${fmt(dr)} · Cr ${fmt(cr)} — <span class="${ok ? 'ok' : 'bad'}">${ok ? 'balanced' : 'difference ' + fmt(dr - cr)}</span>`;
    };
    card.addEventListener('input', refreshTotals);
    refreshTotals();

    card.querySelector('#jv-add-line').onclick = () => {
      card.querySelector('#jv-lines').insertAdjacentHTML('beforeend', lineRow());
    };
    card.querySelector('#jv-cancel').onclick = () => root.classList.add('hidden');
    card.querySelector('#jv-post').onclick = () => {
      const input = {
        date: card.querySelector('#jv-date').value,
        vtype: card.querySelector('#jv-type').value,
        narration: card.querySelector('#jv-narr').value,
        lines: readLines()
      };
      const v = E().validateJournal(input);
      const errEl = document.getElementById('jv-errors');
      if (!v.ok) { errEl.innerHTML = v.errors.map(e => `<li>${esc(e)}</li>`).join(''); return; }
      const j = E().buildJournal(input, state.userJournals.length + 1, 'demo-user');
      state.userJournals.push(j);
      lsSet(LS.journals, state.userJournals);
      rebuild();
      root.classList.add('hidden');
      toast(`Posted ${j.id} (${j.vno}) into ${E().period(j.period).label}`);
      location.hash = '#/journals';
      render();
    };
  }

  /* ============================== global events ============================== */
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-doc],[data-journal],[data-goto],[data-csv],[data-tab],#drawer-close,#drawer-backdrop,#print-drawer,#close-period-btn,#reopen-period-btn,#ch-print');
    if (!t) return;
    if (t.id === 'drawer-close' || t.id === 'drawer-backdrop') return closeDrawer();
    if (t.id === 'print-drawer') {
      document.body.classList.add('print-drawer');
      window.print();
      setTimeout(() => document.body.classList.remove('print-drawer'), 300);
      return;
    }
    if (t.id === 'ch-print') { window.print(); return; }
    if (t.id === 'close-period-btn') {
      state.periodOverrides[P()] = 'closed';
      lsSet(LS.periods, state.periodOverrides); rebuild(); render();
      toast(`${periodLabel()} locked. Posting into it is now blocked.`);
      return;
    }
    if (t.id === 'reopen-period-btn') {
      delete state.periodOverrides[P()];
      lsSet(LS.periods, state.periodOverrides); rebuild(); render();
      toast(`${periodLabel()} re-opened.`);
      return;
    }
    if (t.dataset.tab && state.drawer) { state.drawer.tab = t.dataset.tab; renderDrawer(); return; }
    if (t.dataset.csv) {
      const rows = csvSets[t.dataset.csv];
      if (rows) exportCSV(`petra-${t.dataset.csv}-${P()}.csv`, rows);
      return;
    }
    if (t.dataset.doc) { ev.stopPropagation(); openDrawer('doc', t.dataset.doc); return; }
    if (t.dataset.journal) { ev.stopPropagation(); openDrawer('journal', t.dataset.journal); return; }
    if (t.dataset.goto) { closeDrawer(); location.hash = t.dataset.goto; }
  });

  document.addEventListener('change', (ev) => {
    const id = ev.target.id;
    if (id === 'gl-acct') location.hash = '#/gl?acct=' + ev.target.value;
    if (id === 'cust-select') location.hash = '#/custled?id=' + ev.target.value;
    if (id === 'vend-select') location.hash = '#/vendled?id=' + ev.target.value;
    if (id === 'bank-select') location.hash = '#/bank?id=' + ev.target.value;
    if (id === 'emp-select') location.hash = '#/payroll?emp=' + ev.target.value;
    if (id === 'budget-version') location.hash = '#/budget?v=' + ev.target.value;
    if (id === 'challan-inv') location.hash = '#/challan?inv=' + ev.target.value;
    if (['ch-name', 'ch-bin', 'ch-addr'].includes(id)) {
      lsSet(LS.challan, {
        name: document.getElementById('ch-name').value,
        bin: document.getElementById('ch-bin').value,
        address: document.getElementById('ch-addr').value
      });
      render();
    }
  });

  window.addEventListener('hashchange', () => { closeDrawer(); render(); });

  /* topbar */
  const periodSelect = document.getElementById('period-select');
  function refreshTopbar() {
    periodSelect.innerHTML = effectiveData().periods.map(p =>
      `<option value="${p.id}"${p.id === P() ? ' selected' : ''}>${p.label} (${p.status})</option>`).join('');
    const p = E().period(P());
    const badge = document.getElementById('period-badge');
    badge.textContent = p.status === 'closed' ? '🔒 ' + p.label + ' locked' : '🟢 ' + p.label + ' open';
    badge.className = 'badge ' + (p.status === 'closed' ? 'red' : 'green');
  }
  periodSelect.addEventListener('change', () => { state.periodId = periodSelect.value; refreshTopbar(); render(); });
  document.getElementById('role-select').addEventListener('change', (e) => {
    state.role = e.target.value; render();
    toast(state.role === 'management'
      ? 'Management portal: read-only dashboards, reports and ratios.'
      : 'Accounts role: full module access.');
  });
  document.getElementById('new-jv-btn').addEventListener('click', openJvModal);
  document.getElementById('reset-btn').addEventListener('click', () => {
    try { localStorage.removeItem(LS.journals); localStorage.removeItem(LS.periods); localStorage.removeItem(LS.challan); } catch (e) { }
    state.userJournals = []; state.periodOverrides = {};
    rebuild(); refreshTopbar(); render();
    toast('Demo data reset to the reconciled May 2026 baseline.');
  });

  /* boot */
  refreshTopbar();
  render();
})();
