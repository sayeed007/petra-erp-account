/* Node validation harness for the Petra accounting prototype.
   Runs the same engine the browser uses and asserts every month-close gate
   plus the exact expected figures from learning/03-one-month-dummy-data-model.md.
   Usage: node prototype/validate.mjs   (exits 1 on any failure) */
import './data.js';
import './engine.js';

const { PetraData, PetraEngine } = globalThis;
const eng = PetraEngine.create(PetraData);
const P = '2026-05';

let failures = 0;
function check(name, actual, expected) {
  const pass = typeof expected === 'number'
    ? Math.abs(actual - expected) < 0.005
    : actual === expected;
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  (actual=${actual}${expected !== undefined ? `, expected=${expected}` : ''})`);
}

console.log('--- Month-close gates (engine self-checks) ---');
const recon = eng.reconciliationChecks(P);
for (const c of recon.checks) {
  if (!c.pass) failures++;
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name}  (expected=${c.expected}, actual=${c.actual}) ${c.detail}`);
}

console.log('\n--- Expected figures from the learning model ---');
const tb = eng.trialBalance(P);
check('Trial Balance total debits', tb.totDr, 1314500);
check('Trial Balance total credits', tb.totCr, 1314500);

const pl = eng.profitAndLoss(P);
check('Net sales', pl.netSales, 170000);
check('Gross profit', pl.grossProfit, 66000);
check('Net profit (loss)', pl.netProfit, -69200);

const bs = eng.balanceSheet(P);
check('Total assets', bs.totalAssets, 1065300);
check('Total liabilities', bs.totalLiabilities, 84500);
check('Total equity', bs.totalEquity, 980800);

const cf = eng.cashFlow(P);
check('Cash flow opening', cf.opening, 550000);
check('Cash flow closing', cf.closing, 540800);
check('Net operating cash flow', cf.netOperating, -9200);

check('GL AR balance', eng.balanceOf('1100', P), 23500);
check('GL AP balance', eng.balanceOf('2000', P), 56500);
check('Rahim customer ledger closing', eng.customerLedger('CUST-001', P).closing, 23500);
check('Mishu customer ledger closing', eng.customerLedger('CUST-002', P).closing, 0);
check('Paper World vendor ledger closing', eng.vendorLedger('VEND-001', P).closing, 56500);
check('Bank ledger closing (City Bank)', eng.bankLedger('BANK-CBL-001', P).closing, 490800);

const vat = eng.vatRegister(P);
check('VAT output', vat.output, 25500);
check('VAT input', vat.input, 16500);
check('Net VAT payable', vat.net, 9000);

const inv = eng.inventoryMovement(P);
check('Inventory closing value', inv.totalValue, 501000);
check('Inventory GL value', inv.glValue, 501000);

const ar = eng.arAging(P);
check('AR aging total outstanding', ar.total, 23500);
const ap = eng.apAging(P);
check('AP aging total outstanding', ap.total, 56500);

const ratios = Object.fromEntries(eng.ratios(P).map(r => [r.id, r.value]));
check('Current ratio ~12.61', Math.round(ratios.current * 100) / 100, 12.61);
check('Quick ratio ~6.68', Math.round(ratios.quick * 100) / 100, 6.68);
check('Gross margin ~38.82%', Math.round(ratios.gm * 10000) / 100, 38.82);
check('Net margin ~-40.71%', Math.round(ratios.nm * 10000) / 100, -40.71);
check('DSO ~4.29 days', Math.round(ratios.dso * 100) / 100, 4.29);
check('DPO ~16.84 days', Math.round(ratios.dpo * 100) / 100, 16.84);
check('Collection efficiency ~83.09%', Math.round(ratios.colleff * 10000) / 100, 83.09);

console.log('\n--- Posting controls ---');
const locked = eng.validateJournal({
  date: '2026-05-20', narration: 'test',
  lines: [{ acct: '1020', dr: 100, cr: 0 }, { acct: '3000', dr: 0, cr: 100 }]
});
check('Posting into closed May 2026 is blocked', locked.ok, false);

const open = eng.validateJournal({
  date: '2026-06-05', narration: 'Petty cash expense test',
  lines: [{ acct: '6040', dr: 100, cr: 0 }, { acct: '1020', dr: 0, cr: 100 }]
});
check('Posting into open June 2026 is allowed', open.ok, true);

const unbalanced = eng.validateJournal({
  date: '2026-06-05', narration: 'bad',
  lines: [{ acct: '6040', dr: 100, cr: 0 }, { acct: '1020', dr: 0, cr: 90 }]
});
check('Unbalanced journal is rejected', unbalanced.ok, false);

// Post into June, confirm June TB stays balanced and May is untouched.
const j = eng.buildJournal({
  date: '2026-06-05', narration: 'Courier charge paid from petty cash',
  lines: [{ acct: '6040', dr: 500, cr: 0 }, { acct: '1020', dr: 0, cr: 500 }]
}, 1, 'tester');
const eng2 = PetraEngine.create(PetraData, [j]);
check('June TB balanced after user posting', eng2.trialBalance('2026-06').balanced, true);
check('May TB unchanged after June posting', eng2.trialBalance(P).totDr, 1314500);
check('June cash reduced by 500', eng2.balanceOf('1020', '2026-06'), 49500);

console.log('\n--- Open-period (June 2026) gates ---');
const reconJune = eng2.reconciliationChecks('2026-06');
for (const c of reconJune.checks) {
  if (!c.pass) failures++;
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  [Jun] ${c.name}  (expected=${c.expected}, actual=${c.actual})`);
}
check('June customer ledger carries May opening (Rahim)', eng2.customerLedger('CUST-001', '2026-06').opening, 23500);
check('June vendor ledger carries May opening (Paper World)', eng2.vendorLedger('VEND-001', '2026-06').opening, 56500);

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED'}`);
process.exit(failures === 0 ? 0 : 1);
