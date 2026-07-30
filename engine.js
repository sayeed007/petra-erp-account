/* Petra Accounting Prototype — pure accounting engine.
   No DOM, no I/O. Same code runs in the browser (window) and Node (globalThis).
   Every report is DERIVED from the journal store; nothing is hardcoded. */
(function (g) {
  'use strict';

  function createEngine(data, userJournals) {
    const journals = data.journals.concat(userJournals || []);
    const acctIx = new Map(data.accounts.map(a => [a.code, a]));
    const docIx = new Map(data.sourceDocs.map(d => [d.id, d]));
    const jIx = new Map(journals.map(j => [j.id, j]));
    const periodIx = new Map(data.periods.map(p => [p.id, p]));

    const acct = c => acctIx.get(c);
    const docById = id => docIx.get(id);
    const journalById = id => jIx.get(id);
    const periodOf = date => date.slice(0, 7);
    const period = id => periodIx.get(id);

    function journalTotals(j) {
      let dr = 0, cr = 0;
      for (const l of j.lines) { dr += l.dr || 0; cr += l.cr || 0; }
      return { dr, cr };
    }

    /* ---------- core balance math ---------- */

    // Cumulative dr/cr per account through end of `periodId` (opening included).
    function balances(periodId) {
      const end = period(periodId).end;
      const map = new Map();
      for (const j of journals) {
        if (j.date > end) continue;
        for (const l of j.lines) {
          const b = map.get(l.acct) || { dr: 0, cr: 0 };
          b.dr += l.dr || 0; b.cr += l.cr || 0;
          map.set(l.acct, b);
        }
      }
      return map;
    }

    function balanceOf(code, periodId) {
      const b = balances(periodId).get(code) || { dr: 0, cr: 0 };
      const a = acct(code);
      return a.normal === 'dr' ? b.dr - b.cr : b.cr - b.dr;
    }

    // Net movement (signed by the account's normal side) within one period.
    function periodMovement(code, periodId) {
      const a = acct(code);
      let net = 0;
      for (const { l } of periodLines(periodId)) {
        if (l.acct !== code) continue;
        net += a.normal === 'dr' ? (l.dr || 0) - (l.cr || 0) : (l.cr || 0) - (l.dr || 0);
      }
      return net;
    }

    // Activity strictly within the period (excludes opening journal).
    function periodLines(periodId) {
      const p = period(periodId);
      const out = [];
      for (const j of journals) {
        if (j.isOpening) continue;
        if (j.date < p.start || j.date > p.end) continue;
        for (const l of j.lines) out.push({ j, l });
      }
      return out;
    }

    /* ---------- ledgers ---------- */

    function ledger(code, periodId) {
      const p = period(periodId);
      let opening = 0;
      const rows = [];
      const a = acct(code);
      const sign = a.normal === 'dr' ? 1 : -1;
      for (const j of journals.slice().sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0)) {
        for (const l of j.lines) {
          if (l.acct !== code) continue;
          const amt = (l.dr || 0) - (l.cr || 0);
          if (j.isOpening || j.date < p.start) { opening += amt; continue; }
          if (j.date > p.end) continue;
          rows.push({ date: j.date, jid: j.id, vtype: j.vtype, vno: j.vno, ref: j.ref, narration: j.narration, dr: l.dr || 0, cr: l.cr || 0 });
        }
      }
      let run = opening * sign;
      const openBal = run;
      for (const r of rows) { run += ((r.dr - r.cr) * sign); r.balance = run; }
      return { account: a, opening: openBal, rows, closing: run };
    }

    function subledgerRows(kind, partyId, periodId) {
      const p = period(periodId);
      const rows = [];
      let opening = 0; // net Dr - Cr carried in from before the period
      for (const j of journals) {
        if (j.date > p.end) continue;
        for (const l of j.lines) {
          const a = acct(l.acct);
          if (!a || a.subledger !== kind) continue;
          if (l.party !== partyId) continue;
          if (j.isOpening || j.date < p.start) { opening += (l.dr || 0) - (l.cr || 0); continue; }
          rows.push({ date: j.date, jid: j.id, ref: j.ref, vno: j.vno, narration: j.narration, dr: l.dr || 0, cr: l.cr || 0 });
        }
      }
      rows.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
      return { opening, rows };
    }

    function customerLedger(custId, periodId) {
      const { opening, rows } = subledgerRows('customer', custId, periodId);
      let bal = opening;
      for (const r of rows) { bal += r.dr - r.cr; r.charge = r.dr; r.credit = r.cr; r.balance = bal; }
      return { customer: data.customers.find(c => c.id === custId), opening, rows, closing: bal };
    }

    function vendorLedger(vendId, periodId) {
      const { opening, rows } = subledgerRows('vendor', vendId, periodId);
      let bal = -opening; // payable is credit-positive
      for (const r of rows) { bal += r.cr - r.dr; r.bill = r.cr; r.payment = r.dr; r.balance = bal; }
      return { vendor: data.vendors.find(v => v.id === vendId), opening: -opening, rows, closing: bal };
    }

    function bankLedger(bankId, periodId) {
      const bank = data.banks.find(b => b.id === bankId);
      const led = ledger(bank.account, periodId);
      return { bank, opening: led.opening, rows: led.rows.map(r => ({ ...r, inflow: r.dr, outflow: r.cr })), closing: led.closing };
    }

    function bankReconciliation(bankId, periodId) {
      const led = bankLedger(bankId, periodId);
      const statement = (data.bankStatements || []).find(s => s.bank === bankId && s.period === periodId);
      if (!statement) {
        const pass = led.rows.length === 0;
        return {
          bank: led.bank, statement: null, bookOpening: led.opening, bookClosing: led.closing,
          statementClosing: null, difference: 0, rows: [], unmatchedBook: led.rows,
          unmatchedStatement: [], pass,
          detail: pass ? 'No bank movement in the period; no statement matching required.' : 'Bank activity exists but no statement has been imported.'
        };
      }

      const statementJournalIds = new Set(statement.lines.map(l => l.journal).filter(Boolean));
      const bookJournalIds = new Set(led.rows.map(r => r.jid));
      const rows = statement.lines.map(line => {
        const book = led.rows.find(r => r.jid === line.journal);
        const statementAmount = (line.inflow || 0) - (line.outflow || 0);
        const bookAmount = book ? (book.inflow || 0) - (book.outflow || 0) : null;
        return {
          ...line, book,
          matched: !!book && Math.abs(statementAmount - bookAmount) < 0.005
        };
      });
      const unmatchedBook = led.rows.filter(r => !statementJournalIds.has(r.jid));
      const unmatchedStatement = rows.filter(r => !r.matched || !bookJournalIds.has(r.journal));
      const difference = led.closing - statement.closingBalance;
      const pass = Math.abs(difference) < 0.005 && unmatchedBook.length === 0 && unmatchedStatement.length === 0;
      return {
        bank: led.bank, statement, bookOpening: led.opening, bookClosing: led.closing,
        statementClosing: statement.closingBalance, difference, rows,
        unmatchedBook, unmatchedStatement, pass,
        detail: pass ? 'Book and statement balances agree; every movement is matched.' : 'Resolve balance differences and unmatched movements.'
      };
    }

    function employeeLedger(empId, periodId) {
      const p = period(periodId);
      const rows = [];
      for (const d of data.sourceDocs) {
        if (d.type !== 'payroll-run' || d.date < p.start || d.date > p.end) continue;
        const slip = (d.slips || []).find(s => s.employee === empId);
        if (!slip) continue;
        rows.push({ date: d.date, ref: d.id, desc: 'Payroll — gross salary', amount: slip.gross, kind: 'earning' });
        rows.push({ date: d.date, ref: d.id, desc: 'PF deduction (employee)', amount: -slip.pfEmployee, kind: 'deduction' });
        rows.push({ date: d.date, ref: d.id, desc: 'Income tax deduction', amount: -slip.tax, kind: 'deduction' });
        const pay = data.sourceDocs.find(x => x.type === 'salary-payment' && (d.links || []).includes(x.id));
        if (pay) rows.push({ date: pay.date, ref: pay.id, desc: 'Net salary paid by bank', amount: -slip.net, kind: 'payment' });
      }
      return { employee: data.employees.find(e => e.id === empId), rows };
    }

    /* ---------- statements ---------- */

    function trialBalance(periodId) {
      const map = balances(periodId);
      const rows = [];
      let totDr = 0, totCr = 0;
      for (const a of data.accounts) {
        const b = map.get(a.code);
        if (!b) continue;
        const net = b.dr - b.cr;
        if (net === 0) continue;
        const row = { code: a.code, name: a.name, group: a.group, drBal: net > 0 ? net : 0, crBal: net < 0 ? -net : 0 };
        totDr += row.drBal; totCr += row.crBal;
        rows.push(row);
      }
      return { rows, totDr, totCr, balanced: Math.abs(totDr - totCr) < 0.005 };
    }

    function pnlAmounts(periodId) {
      const map = new Map();
      for (const { l } of periodLines(periodId)) {
        const a = acct(l.acct);
        if (!a || !a.pnl) continue;
        const cur = map.get(a.code) || 0;
        // revenue naturally credit-positive; returns/cogs/opex debit-positive
        map.set(a.code, cur + (a.normal === 'cr' ? (l.cr || 0) - (l.dr || 0) : (l.dr || 0) - (l.cr || 0)));
      }
      return map;
    }

    function profitAndLoss(periodId) {
      const amounts = pnlAmounts(periodId);
      const section = key => data.accounts.filter(a => a.pnl === key)
        .map(a => ({ code: a.code, name: a.name, amount: amounts.get(a.code) || 0 }))
        .filter(r => r.amount !== 0);
      const sum = rows => rows.reduce((s, r) => s + r.amount, 0);
      const revenue = section('revenue'), otherIncome = section('otherIncome'),
        salesReturn = section('salesReturn'), cogs = section('cogs'), opex = section('opex');
      const grossRevenue = sum(revenue), returns = sum(salesReturn),
        netSales = grossRevenue - returns, totalCogs = sum(cogs),
        grossProfit = netSales - totalCogs, totalOtherIncome = sum(otherIncome),
        totalOpex = sum(opex), netProfit = grossProfit + totalOtherIncome - totalOpex;
      return {
        revenue, otherIncome, salesReturn, cogs, opex,
        grossRevenue, returns, netSales, totalCogs, grossProfit,
        totalOtherIncome, totalOpex, netProfit
      };
    }

    // Cumulative net profit through period end (for BS equity).
    function cumulativeEarnings(periodId) {
      const map = balances(periodId);
      let np = 0;
      for (const a of data.accounts) {
        if (!a.pnl) continue;
        const b = map.get(a.code);
        if (!b) continue;
        np += a.normal === 'cr' ? b.cr - b.dr : -(b.dr - b.cr);
      }
      return np;
    }

    function balanceSheet(periodId) {
      const map = balances(periodId);
      const rows = t => data.accounts.filter(a => a.type === t)
        .map(a => {
          const b = map.get(a.code) || { dr: 0, cr: 0 };
          const natural = a.normal === 'dr' ? b.dr - b.cr : b.cr - b.dr;
          return { code: a.code, name: a.name, group: a.group, amount: natural * (a.bsSign || 1) };
        })
        .filter(r => r.amount !== 0);
      const assets = rows('asset'), liabilities = rows('liability'), equityAccts = rows('equity');
      const earnings = cumulativeEarnings(periodId);
      const totalAssets = assets.reduce((s, r) => s + r.amount, 0);
      const totalLiabilities = liabilities.reduce((s, r) => s + r.amount, 0);
      const totalEquity = equityAccts.reduce((s, r) => s + r.amount, 0) + earnings;
      return {
        assets, liabilities, equityAccts, earnings,
        totalAssets, totalLiabilities, totalEquity,
        balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.005
      };
    }

    function cashFlow(periodId) {
      const p = period(periodId);
      const cashCodes = data.accounts.filter(a => a.cash).map(a => a.code);
      let opening = 0;
      const byCat = new Map();
      for (const j of journals) {
        let delta = 0;
        for (const l of j.lines) if (cashCodes.includes(l.acct)) delta += (l.dr || 0) - (l.cr || 0);
        if (delta === 0) continue;
        if (j.isOpening || j.date < p.start) { opening += delta; continue; }
        if (j.date > p.end) continue;
        const doc = docById(j.ref);
        const cat = doc && doc.type === 'receipt' ? 'Customer receipts'
          : doc && doc.type === 'ap-payment' ? 'Vendor payments'
            : doc && doc.type === 'salary-payment' ? 'Salary payments'
              : doc && doc.type === 'bank-charge' ? 'Bank charges paid'
                : 'Other operating movements';
        const c = byCat.get(cat) || { label: cat, amount: 0, refs: [] };
        c.amount += delta; c.refs.push(j.id);
        byCat.set(cat, c);
      }
      const operating = [...byCat.values()];
      const netOperating = operating.reduce((s, r) => s + r.amount, 0);
      return {
        opening, operating, investing: [], financing: [],
        netOperating, netInvesting: 0, netFinancing: 0,
        closing: opening + netOperating
      };
    }

    /* ---------- open-item subledgers: aging, outstanding, exposure ---------- */

    function openItems(docType, periodId) {
      const p = period(periodId);
      const items = [];
      for (const d of data.sourceDocs) {
        if (d.type !== docType || d.date > p.end) continue;
        let settled = 0;
        for (const s of data.sourceDocs) {
          if (!s.allocations || s.date > p.end) continue;
          for (const al of s.allocations) if (al.doc === d.id) settled += al.amount;
        }
        items.push({ doc: d, gross: d.gross, settled, outstanding: d.gross - settled });
      }
      return items;
    }

    function bucketOf(dueDate, asOf) {
      const days = Math.round((new Date(asOf) - new Date(dueDate)) / 86400000);
      if (days <= 0) return 'Current';
      if (days <= 30) return '1-30 days';
      if (days <= 60) return '31-60 days';
      if (days <= 90) return '61-90 days';
      return '90+ days';
    }

    function arAging(periodId) {
      const asOf = period(periodId).end;
      const rows = openItems('invoice', periodId).map(it => ({
        customer: data.customers.find(c => c.id === it.doc.party),
        invoice: it.doc.id, date: it.doc.date, dueDate: it.doc.dueDate,
        gross: it.gross, settled: it.settled, outstanding: it.outstanding,
        bucket: it.outstanding <= 0 ? 'Paid' : bucketOf(it.doc.dueDate, asOf)
      }));
      return { asOf, rows, total: rows.reduce((s, r) => s + r.outstanding, 0) };
    }

    function apAging(periodId) {
      const asOf = period(periodId).end;
      const rows = openItems('bill', periodId).map(it => ({
        vendor: data.vendors.find(v => v.id === it.doc.party),
        bill: it.doc.id, date: it.doc.date, dueDate: it.doc.dueDate,
        gross: it.gross, settled: it.settled, outstanding: it.outstanding,
        bucket: it.outstanding <= 0 ? 'Paid' : bucketOf(it.doc.dueDate, asOf)
      }));
      return { asOf, rows, total: rows.reduce((s, r) => s + r.outstanding, 0) };
    }

    function creditExposure(periodId) {
      const aging = arAging(periodId);
      return data.customers.map(c => {
        const out = aging.rows.filter(r => r.customer && r.customer.id === c.id)
          .reduce((s, r) => s + r.outstanding, 0);
        return {
          customer: c, creditLimit: c.creditLimit, outstanding: out,
          available: c.creditLimit - out,
          utilization: c.creditLimit ? out / c.creditLimit : 0,
          blocked: out > c.creditLimit
        };
      });
    }

    /* ---------- VAT ---------- */

    function vatRegister(periodId) {
      const p = period(periodId);
      const rows = [];
      for (const d of data.sourceDocs) {
        if (!d.vatType || d.date < p.start || d.date > p.end) continue;
        rows.push({
          date: d.date, ref: d.id, party: d.party,
          kind: d.vatType === 'input' ? 'Purchase VAT' : d.vatType === 'output' ? 'Sales VAT' : 'Sales return VAT reversal',
          output: d.vatType === 'output' ? d.vat : d.vatType === 'output-reversal' ? -d.vat : 0,
          input: d.vatType === 'input' ? d.vat : 0
        });
      }
      rows.sort((x, y) => x.date < y.date ? -1 : 1);
      const output = rows.reduce((s, r) => s + r.output, 0);
      const input = rows.reduce((s, r) => s + r.input, 0);
      return { rows, output, input, net: output - input };
    }

    /* ---------- inventory ---------- */

    // Cumulative from the first financial period's start through `periodId` end,
    // so valuation always ties to the (cumulative) GL inventory balance.
    function inventoryMovement(periodId) {
      const p = period(periodId);
      const firstStart = data.periods[0].start;
      const perProduct = data.products.map(prod => {
        const events = [{ ref: 'Opening', date: firstStart, desc: 'Opening stock', qtyIn: prod.openQty, qtyOut: 0, valueIn: prod.openValue, valueOut: 0 }];
        for (const d of data.sourceDocs.slice().sort((a, b) => a.date < b.date ? -1 : 1)) {
          if (d.date < firstStart || d.date > p.end) continue;
          for (const it of d.items || []) {
            if (it.product !== prod.id) continue;
            if (d.type === 'gatepass') events.push({ ref: d.id, date: d.date, desc: 'Issue to customer (COGS)', qtyIn: 0, qtyOut: it.qty, valueIn: 0, valueOut: it.qty * it.cost });
            else if (d.type === 'bill' || d.type === 'landed-cost') events.push({
              ref: d.id, date: d.date,
              desc: d.type === 'landed-cost' ? 'Imported landed-cost receipt' : 'Purchase receipt',
              qtyIn: it.qty, qtyOut: 0, valueIn: it.qty * it.price, valueOut: 0
            });
            else if (d.type === 'credit-note') events.push({ ref: d.id, date: d.date, desc: 'Sales return restock', qtyIn: it.qty, qtyOut: 0, valueIn: it.qty * it.cost, valueOut: 0 });
            else if (d.type === 'adjustment') events.push({ ref: d.id, date: d.date, desc: 'Damage write-off', qtyIn: 0, qtyOut: it.qty, valueIn: 0, valueOut: it.qty * it.cost });
          }
        }
        let qty = 0, value = 0;
        for (const e of events) { qty += e.qtyIn - e.qtyOut; value += e.valueIn - e.valueOut; e.closingQty = qty; e.closingValue = value; }
        return { product: prod, events, closingQty: qty, closingValue: value };
      });
      const totalValue = perProduct.reduce((s, r) => s + r.closingValue, 0);
      const glValue = data.accounts.filter(a => a.inventory)
        .reduce((s, a) => s + balanceOf(a.code, periodId), 0);
      return { perProduct, totalValue, glValue, reconciled: Math.abs(totalValue - glValue) < 0.005 };
    }

    /* ---------- event-to-double-entry timeline ---------- */

    function eventTimeline(periodId) {
      const p = period(periodId);
      const running = new Map();
      const raw = code => running.get(code) || { dr: 0, cr: 0 };
      const normalBalance = code => {
        const a = acct(code), b = raw(code);
        if (!a) return 0;
        return a.normal === 'dr' ? b.dr - b.cr : b.cr - b.dr;
      };
      const snapshot = () => {
        let cash = 0, inventory = 0, assets = 0, liabilities = 0, capital = 0, earnings = 0;
        let tbDr = 0, tbCr = 0;
        for (const a of data.accounts) {
          const b = raw(a.code);
          const netDr = b.dr - b.cr;
          if (netDr > 0) tbDr += netDr;
          else tbCr += -netDr;
          const natural = a.normal === 'dr' ? netDr : -netDr;
          if (a.cash) cash += natural;
          if (a.inventory) inventory += natural;
          if (a.type === 'asset') assets += natural * (a.bsSign || 1);
          if (a.type === 'liability') liabilities += natural;
          if (a.type === 'equity') capital += natural;
          if (a.pnl) earnings += a.normal === 'cr' ? natural : -natural;
        }
        return {
          cash, ar: normalBalance('1100'), ap: normalBalance('2000'), inventory,
          vatPayable: normalBalance('2120'),
          payrollLiabilities: ['2210', '2220', '2230', '2240'].reduce((s, c) => s + normalBalance(c), 0),
          profit: earnings, assets, liabilities, equity: capital + earnings,
          trialBalanceDr: tbDr, trialBalanceCr: tbCr
        };
      };

      const rows = [];
      const ordered = (data.events || []).filter(e => e.date >= p.start && e.date <= p.end)
        .slice().sort((a, b) => a.step - b.step);
      for (const event of ordered) {
        const eventJournals = (event.journalIds || []).map(id => journalById(id)).filter(Boolean);
        const aggregate = new Map();
        for (const j of eventJournals) {
          for (const l of j.lines) {
            const v = aggregate.get(l.acct) || { dr: 0, cr: 0 };
            v.dr += l.dr || 0;
            v.cr += l.cr || 0;
            aggregate.set(l.acct, v);
          }
        }
        const before = new Map([...aggregate.keys()].map(code => [code, normalBalance(code)]));
        for (const j of eventJournals) {
          for (const l of j.lines) {
            const b = raw(l.acct);
            running.set(l.acct, { dr: b.dr + (l.dr || 0), cr: b.cr + (l.cr || 0) });
          }
        }
        const lines = [...aggregate.entries()].map(([code, value]) => {
          const a = acct(code);
          const after = normalBalance(code);
          return {
            acct: code, account: a.name, accountType: a.type,
            statement: a.pnl ? 'Profit & Loss' : 'Balance Sheet',
            dr: value.dr, cr: value.cr,
            balanceBefore: before.get(code) || 0,
            change: after - (before.get(code) || 0),
            balanceAfter: after
          };
        });
        const totalDr = lines.reduce((s, l) => s + l.dr, 0);
        const totalCr = lines.reduce((s, l) => s + l.cr, 0);
        rows.push({
          ...event,
          documents: (event.docIds || []).map(id => docById(id)).filter(Boolean),
          journals: eventJournals,
          lines, totalDr, totalCr,
          balanced: Math.abs(totalDr - totalCr) < 0.005,
          snapshotAfter: snapshot()
        });
      }
      return rows;
    }

    /* ---------- ratios ---------- */

    function ratios(periodId) {
      const bs = balanceSheet(periodId);
      const pl = profitAndLoss(periodId);
      const p = period(periodId);
      const days = Math.round((new Date(p.end) - new Date(p.start)) / 86400000) + 1;
      const cash = bs.assets.filter(r => acct(r.code).cash).reduce((s, r) => s + r.amount, 0);
      const inventory = bs.assets.filter(r => acct(r.code).inventory).reduce((s, r) => s + r.amount, 0);
      const ar = balanceOf('1100', periodId);
      const ap = balanceOf('2000', periodId);
      const openInv = data.products.reduce((s, pr) => s + pr.openValue, 0);
      const collections = data.sourceDocs.filter(d => d.type === 'receipt' && d.date >= p.start && d.date <= p.end)
        .reduce((s, d) => s + d.amount, 0);
      const billedGross = data.sourceDocs.filter(d => d.type === 'invoice' && d.date >= p.start && d.date <= p.end)
        .reduce((s, d) => s + d.gross, 0);
      const r = (id, group, name, formula, num, den, fmt) => ({
        id, group, name, formula, numerator: num, denominator: den,
        value: den === 0 ? null : num / den, fmt
      });
      return [
        r('current', 'Liquidity', 'Current Ratio', 'Current Assets / Current Liabilities', bs.totalAssets, bs.totalLiabilities, 'x'),
        r('quick', 'Liquidity', 'Quick Ratio', '(Current Assets - Inventory) / Current Liabilities', bs.totalAssets - inventory, bs.totalLiabilities, 'x'),
        r('cash', 'Liquidity', 'Cash Ratio', 'Cash & Bank / Current Liabilities', cash, bs.totalLiabilities, 'x'),
        r('d2e', 'Solvency', 'Debt-to-Equity', 'Total Liabilities / Total Equity', bs.totalLiabilities, bs.totalEquity, 'x'),
        r('debt', 'Solvency', 'Debt Ratio', 'Total Liabilities / Total Assets', bs.totalLiabilities, bs.totalAssets, 'x'),
        r('eqr', 'Solvency', 'Equity Ratio', 'Total Equity / Total Assets', bs.totalEquity, bs.totalAssets, 'x'),
        r('gm', 'Efficiency', 'Gross Margin %', 'Gross Profit / Net Sales', pl.grossProfit, pl.netSales, 'pct'),
        r('nm', 'Efficiency', 'Net Profit Margin %', 'Net Profit / Net Sales', pl.netProfit, pl.netSales, 'pct'),
        r('dso', 'Efficiency', 'DSO (days)', `AR / Net Sales x ${days} days`, ar * days, pl.netSales, 'days'),
        r('dpo', 'Efficiency', 'DPO (days)', `AP / COGS x ${days} days`, ap * days, pl.totalCogs, 'days'),
        r('invturn', 'Efficiency', 'Inventory Turnover', 'COGS / Average Inventory', pl.totalCogs, (openInv + inventory) / 2, 'x'),
        r('colleff', 'Efficiency', 'Collection Efficiency %', 'Collections / Gross Billed (before credit notes)', collections, billedGross, 'pct')
      ];
    }

    /* ---------- budget ---------- */

    function budgetVsActual(version, periodId) {
      const budget = data.budgets.find(b => b.version === version && b.period === periodId);
      if (!budget) return { version, rows: [] };
      const rows = budget.lines.map(bl => {
        const a = acct(bl.acct);
        let actual = 0;
        for (const { l } of periodLines(periodId)) {
          if (l.acct !== bl.acct) continue;
          if (bl.cc && l.cc !== bl.cc) continue;
          actual += a.normal === 'cr' ? (l.cr || 0) - (l.dr || 0) : (l.dr || 0) - (l.cr || 0);
        }
        const isRevenue = a.type === 'revenue';
        return {
          acct: bl.acct, name: a.name, cc: bl.cc || '', budget: bl.amount, actual,
          variance: isRevenue ? actual - bl.amount : bl.amount - actual,
          utilization: bl.amount ? actual / bl.amount : 0,
          over: isRevenue ? actual < bl.amount : actual > bl.amount
        };
      });
      return { version, rows };
    }

    /* ---------- month-close gates / reconciliation ---------- */

    function reconciliationChecks(periodId) {
      const checks = [];
      const push = (id, name, expected, actual, pass, detail) =>
        checks.push({ id, name, expected, actual, pass, detail: detail || '' });

      const unbalanced = journals.filter(j => { const t = journalTotals(j); return Math.abs(t.dr - t.cr) > 0.005; });
      push('journal-balance', 'Every journal balances (Dr = Cr)', 'no unbalanced journals',
        unbalanced.length ? unbalanced.map(j => j.id).join(', ') : 'all balanced', unbalanced.length === 0);

      const tb = trialBalance(periodId);
      push('tb', 'Trial Balance balances', tb.totDr, tb.totCr, tb.balanced);

      const arSub = data.customers.reduce((s, c) => s + customerLedger(c.id, periodId).closing, 0);
      const arGl = balanceOf('1100', periodId);
      push('ar', 'AR subledger equals GL control (1100)', arGl, arSub, Math.abs(arSub - arGl) < 0.005);

      const apSub = data.vendors.reduce((s, v) => s + vendorLedger(v.id, periodId).closing, 0);
      const apGl = balanceOf('2000', periodId);
      push('ap', 'AP subledger equals GL control (2000)', apGl, apSub, Math.abs(apSub - apGl) < 0.005);

      const inv = inventoryMovement(periodId);
      push('inventory', 'Inventory valuation equals GL inventory', inv.glValue, inv.totalValue, inv.reconciled);

      const vat = vatRegister(periodId);
      const netVatMove = periodMovement('2120', periodId);
      const outGl = balanceOf('2110', periodId), inGl = balanceOf('1410', periodId);
      push('vat', 'VAT register nets to GL Net VAT Payable (2120)', vat.net, netVatMove,
        Math.abs(vat.net - netVatMove) < 0.005 && Math.abs(outGl) < 0.005 && Math.abs(inGl) < 0.005,
        `after close: VAT Output ${outGl}, VAT Input ${inGl} (both must be 0)`);

      const cf = cashFlow(periodId);
      const cashGl = data.accounts.filter(a => a.cash).reduce((s, a) => s + balanceOf(a.code, periodId), 0);
      push('cashflow', 'Cash Flow closing equals bank/cash GL', cashGl, cf.closing, Math.abs(cf.closing - cashGl) < 0.005);

      const bankRecons = data.banks.filter(b => b.kind === 'bank').map(b => bankReconciliation(b.id, periodId));
      const failedBankRecons = bankRecons.filter(r => !r.pass);
      push('bank-reconciliation', 'Bank books reconcile to imported statements', 'all bank accounts matched',
        failedBankRecons.length ? failedBankRecons.map(r => r.bank.name).join(', ') : 'all matched',
        failedBankRecons.length === 0,
        bankRecons.map(r => `${r.bank.name}: ${r.detail}`).join(' '));

      const bs = balanceSheet(periodId);
      push('bs', 'Balance Sheet balances (A = L + E)', bs.totalAssets, bs.totalLiabilities + bs.totalEquity, bs.balanced);

      const broken = [];
      for (const j of journals) {
        if (j.ref && !docIx.has(j.ref)) broken.push(`${j.id} -> missing doc ${j.ref}`);
        for (const l of j.lines) if (!acctIx.has(l.acct)) broken.push(`${j.id} -> missing account ${l.acct}`);
      }
      for (const d of data.sourceDocs) {
        for (const id of d.journals || []) if (!jIx.has(id)) broken.push(`${d.id} -> missing journal ${id}`);
        for (const id of d.links || []) if (!docIx.has(id)) broken.push(`${d.id} -> missing link ${id}`);
      }
      push('lineage', 'Lineage integrity (docs, journals, accounts all resolve)', 'no broken references',
        broken.length ? broken.join('; ') : 'all references resolve', broken.length === 0);

      return { checks, allPass: checks.every(c => c.pass) };
    }

    /* ---------- posting (manual journal voucher) ---------- */

    function validateJournal(input) {
      const errors = [];
      if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) errors.push('A valid date (YYYY-MM-DD) is required.');
      else {
        const p = period(periodOf(input.date));
        if (!p) errors.push(`No financial period exists for ${periodOf(input.date)}.`);
        else if (p.status !== 'open') errors.push(`Period ${p.label} is ${p.status.toUpperCase()} — posting is blocked (period lock).`);
      }
      const lines = (input.lines || []).filter(l => (l.dr || 0) !== 0 || (l.cr || 0) !== 0);
      if (lines.length < 2) errors.push('At least two lines with amounts are required.');
      let dr = 0, cr = 0;
      for (const l of lines) {
        if (!acctIx.has(l.acct)) errors.push(`Unknown account: ${l.acct || '(blank)'}`);
        if ((l.dr || 0) > 0 && (l.cr || 0) > 0) errors.push('A line cannot have both debit and credit.');
        if ((l.dr || 0) < 0 || (l.cr || 0) < 0) errors.push('Negative amounts are not allowed.');
        dr += l.dr || 0; cr += l.cr || 0;
      }
      if (Math.abs(dr - cr) > 0.005) errors.push(`Journal does not balance: Dr ${dr} vs Cr ${cr}.`);
      if (!input.narration || !input.narration.trim()) errors.push('Narration is required for audit trail.');
      return { ok: errors.length === 0, errors, lines, totals: { dr, cr } };
    }

    function buildJournal(input, seq, user) {
      const v = validateJournal(input);
      if (!v.ok) throw new Error(v.errors.join(' '));
      return {
        id: `JE-U${String(seq).padStart(3, '0')}`,
        date: input.date, period: periodOf(input.date),
        vtype: input.vtype || 'Journal', vno: `JV/USER/${String(seq).padStart(5, '0')}`,
        ref: input.ref || '', narration: input.narration.trim(),
        postedBy: user || 'demo-user', postedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        status: 'posted', manual: true,
        lines: v.lines.map(l => ({ acct: l.acct, dr: l.dr || 0, cr: l.cr || 0, cc: l.cc || undefined, party: l.party || undefined }))
      };
    }

    function journalsForDoc(docId) {
      const d = docById(docId);
      const ids = new Set(d && d.journals ? d.journals : []);
      for (const j of journals) if (j.ref === docId) ids.add(j.id);
      return [...ids].map(id => jIx.get(id)).filter(Boolean);
    }

    return {
      data, journals, acct, docById, journalById, period, periodOf,
      journalTotals, balances, balanceOf, periodMovement, ledger,
      customerLedger, vendorLedger, bankLedger, bankReconciliation, employeeLedger,
      trialBalance, profitAndLoss, balanceSheet, cashFlow,
      arAging, apAging, creditExposure, vatRegister,
      inventoryMovement, eventTimeline, ratios, budgetVsActual,
      reconciliationChecks, validateJournal, buildJournal, journalsForDoc
    };
  }

  g.PetraEngine = { create: createEngine };
})(typeof window !== 'undefined' ? window : globalThis);
