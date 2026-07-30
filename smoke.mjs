/* Headless smoke test: stubs a minimal DOM, boots app.js, renders every screen
   in both periods and roles, and fails on exceptions or 'undefined'/'NaN' leaking
   into the HTML. Usage: node prototype/smoke.mjs */
const handlers = {};

function mkEl(id) {
  return {
    id, innerHTML: '', textContent: '', className: '', value: '',
    style: {}, dataset: {},
    classList: { add() { }, remove() { }, contains() { return false; } },
    setAttribute() { },
    addEventListener(ev, fn) { (handlers[id + ':' + ev] = fn); },
    querySelector() { return mkEl(''); },
    querySelectorAll() { return []; },
    insertAdjacentHTML() { },
    appendChild() { }, remove() { }, click() { }
  };
}

const els = new Map();
const getEl = id => { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); };

globalThis.window = globalThis;
globalThis.document = {
  getElementById: getEl,
  addEventListener(ev, fn) { handlers['document:' + ev] = fn; },
  createElement: () => mkEl('_created'),
  body: { classList: { add() { }, remove() { } }, appendChild() { } }
};
window.addEventListener = (ev, fn) => { handlers['window:' + ev] = fn; };
window.scrollTo = () => { };
globalThis.location = { hash: '#/dashboard' };

await import('./data.js');
await import('./lifecycle-data.js');
await import('./engine.js');
await import('./app.js');

const screens = ['tour', 'lifecycle', 'lifecycle?view=catalog', 'lifecycle?view=timeline&status=non-posting',
  'lifecycle?view=timeline&module=AP&acct=2000&event=LIF-E-028',
  'dashboard', 'flow', 'coverage', 'coa', 'dims', 'journals', 'gl', 'gl?acct=4010', 'sales',
  'purchase', 'inventory', 'payroll', 'payroll?emp=EMP-002', 'custled', 'custled?id=CUST-002',
  'vendled', 'bank', 'bank?id=CASH-HO', 'bankrec', 'vat', 'challan', 'challan?inv=INV-002', 'tb', 'pnl',
  'bs', 'cf', 'araging', 'apaging', 'outstanding', 'budget', 'budget?v=Revised', 'ratios',
  'budget?v=Forecast',
  'close', 'audit'];

let failures = 0;
function renderScreen(s) {
  location.hash = '#/' + s;
  handlers['window:hashchange']();
  const html = getEl('content').innerHTML;
  const probs = [];
  if (!html || html.length < 200) probs.push('empty/short output');
  if (/\bundefined\b/.test(html)) probs.push('literal "undefined" in HTML');
  if (/\bNaN\b/.test(html)) probs.push('NaN in HTML');
  if (probs.length) { failures++; console.log(`FAIL  ${s}: ${probs.join(', ')}`); }
  else console.log(`PASS  ${s} (${html.length} chars)`);
}

console.log('--- role: accounts, period: 2026-05 ---');
for (const s of screens) {
  try { renderScreen(s); }
  catch (e) { failures++; console.log(`FAIL  ${s}: threw ${e.message}`); }
}

console.log('--- lifecycle drill-down context ---');
try {
  handlers['document:click']({
    target: { closest() { return { id: '', dataset: { journal: 'LIF-JE-020', context: 'lifecycle' } }; } },
    stopPropagation() { }
  });
  const body = getEl('drawer-body').innerHTML;
  if (!body.includes('Local Supplier A bill paid in full') || !body.includes('Accounts Payable - Vendors')) {
    failures++; console.log('FAIL  lifecycle journal drawer did not resolve lifecycle data');
  } else console.log('PASS  lifecycle journal drawer resolves lifecycle voucher and heads');
} catch (e) {
  failures++; console.log(`FAIL  lifecycle journal drawer: threw ${e.message}`);
}
try {
  handlers['document:click']({
    target: { closest() { return { id: '', dataset: { doc: 'LIF-BILL-LA', context: 'lifecycle' } }; } },
    stopPropagation() { }
  });
  const body = getEl('drawer-body').innerHTML;
  if (!body.includes('Three-way match') || !body.includes('Local Item A')) {
    failures++; console.log('FAIL  lifecycle source-document drawer did not resolve lifecycle data');
  } else console.log('PASS  lifecycle source-document drawer resolves match and item details');
} catch (e) {
  failures++; console.log(`FAIL  lifecycle source-document drawer: threw ${e.message}`);
}

console.log('--- period: 2026-06 ---');
getEl('period-select').value = '2026-06';
handlers['period-select:change']();
for (const s of ['dashboard', 'tb', 'pnl', 'bs', 'cf', 'close', 'custled', 'inventory', 'vat', 'gl']) {
  try { renderScreen(s); }
  catch (e) { failures++; console.log(`FAIL  [Jun] ${s}: threw ${e.message}`); }
}

console.log('--- role: management ---');
getEl('role-select').value = 'management';
handlers['document:change'] || null;
// role select listener was registered directly on the element
handlers['role-select:change']({ target: { value: 'management' } });
for (const s of ['lifecycle', 'lifecycle?view=catalog', 'dashboard', 'ratios', 'close', 'journals' /* should redirect to dashboard */]) {
  try { renderScreen(s); }
  catch (e) { failures++; console.log(`FAIL  [mgmt] ${s}: threw ${e.message}`); }
}

console.log(failures === 0 ? '\nSMOKE TEST PASSED' : `\n${failures} SCREEN(S) FAILED`);
process.exit(failures ? 1 : 0);
