/* Petra Accounting Prototype — isolated event-to-double-entry scenario (July 2026).
   The reconciled May/June PetraData dataset is intentionally not changed.
   Attaches PetraLifecycleData to globalThis for both browser and Node validation. */
(function (g) {
  'use strict';

  const company = {
    name: 'Petra Products',
    address: 'Illustrative accounting lifecycle — not an approved production posting policy',
    currency: 'BDT',
    vatRegNo: 'DEMO-BIN'
  };

  const periods = [
    { id: '2026-07', label: 'Jul 2026 lifecycle', start: '2026-07-01', end: '2026-07-31', status: 'closed' }
  ];

  const accounts = [
    { code: '1010', name: 'Bank - Operating Account', type: 'asset', group: 'Bank Accounts', normal: 'dr', subledger: 'bank', cash: true },
    { code: '1020', name: 'Petty Cash - Head Office', type: 'asset', group: 'Cash-in-hand', normal: 'dr', subledger: 'bank', cash: true },
    { code: '1030', name: 'LC Margin / Restricted Bank Deposit', type: 'asset', group: 'Other Current Assets', normal: 'dr' },
    { code: '1100', name: 'Accounts Receivable - Trade', type: 'asset', group: 'Sundry Debtors', normal: 'dr', subledger: 'customer' },
    { code: '1200', name: 'Inventory - Local Item A', type: 'asset', group: 'Inventory', normal: 'dr', inventory: 'LIF-PROD-LA' },
    { code: '1210', name: 'Inventory - Local Item B', type: 'asset', group: 'Inventory', normal: 'dr', inventory: 'LIF-PROD-LB' },
    { code: '1220', name: 'Inventory - Imported Item A', type: 'asset', group: 'Inventory', normal: 'dr', inventory: 'LIF-PROD-IA' },
    { code: '1230', name: 'Inventory - Imported Item B', type: 'asset', group: 'Inventory', normal: 'dr', inventory: 'LIF-PROD-IB' },
    { code: '1300', name: 'Goods in Transit - Imports', type: 'asset', group: 'Inventory in Transit', normal: 'dr' },
    { code: '1410', name: 'VAT Input Receivable', type: 'asset', group: 'VAT Current Account', normal: 'dr' },
    { code: '1500', name: 'Prepaid Rent', type: 'asset', group: 'Other Current Assets', normal: 'dr' },
    { code: '1600', name: 'Office Equipment at Cost', type: 'asset', group: 'Property, Plant and Equipment', normal: 'dr' },
    { code: '1610', name: 'Accumulated Depreciation - Office Equipment', type: 'asset', group: 'Property, Plant and Equipment', normal: 'cr', bsSign: -1 },
    { code: '2000', name: 'Accounts Payable - Vendors', type: 'liability', group: 'Sundry Creditors', normal: 'cr', subledger: 'vendor' },
    { code: '2050', name: 'LC / Import Bank Payable', type: 'liability', group: 'Import Liabilities', normal: 'cr' },
    { code: '2100', name: 'Accrued Utilities Payable', type: 'liability', group: 'Liabilities for Expenses', normal: 'cr' },
    { code: '2110', name: 'VAT Output Payable', type: 'liability', group: 'VAT Current Account', normal: 'cr' },
    { code: '2120', name: 'Net VAT Payable', type: 'liability', group: 'Current Liabilities', normal: 'cr' },
    { code: '2210', name: 'Salary Payable', type: 'liability', group: 'Liabilities for Expenses', normal: 'cr', subledger: 'employee' },
    { code: '2220', name: 'Provident Fund Payable', type: 'liability', group: 'Provident Fund', normal: 'cr' },
    { code: '2230', name: 'Employee Income Tax Payable', type: 'liability', group: 'Income Tax - Employees', normal: 'cr' },
    { code: '2240', name: 'Gratuity Payable', type: 'liability', group: 'Liabilities for Expenses', normal: 'cr' },
    { code: '3000', name: 'Owner Capital', type: 'equity', group: 'Capital Account', normal: 'cr' },
    { code: '4010', name: 'Sales Revenue', type: 'revenue', group: 'Sales Accounts', normal: 'cr', pnl: 'revenue' },
    { code: '4080', name: 'Bank Interest Income', type: 'revenue', group: 'Other Income', normal: 'cr', pnl: 'otherIncome' },
    { code: '4090', name: 'Sales Return', type: 'contra', group: 'Sales Return', normal: 'dr', pnl: 'salesReturn' },
    { code: '5010', name: 'COGS - Local Item A', type: 'expense', group: 'Direct Expenses', normal: 'dr', pnl: 'cogs' },
    { code: '5020', name: 'COGS - Local Item B', type: 'expense', group: 'Direct Expenses', normal: 'dr', pnl: 'cogs' },
    { code: '5030', name: 'COGS - Imported Item A', type: 'expense', group: 'Direct Expenses', normal: 'dr', pnl: 'cogs' },
    { code: '5040', name: 'COGS - Imported Item B', type: 'expense', group: 'Direct Expenses', normal: 'dr', pnl: 'cogs' },
    { code: '6010', name: 'Salary and Wages Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6020', name: 'PF Employer Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6030', name: 'Gratuity Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6040', name: 'LC Opening and Bank Charges', type: 'expense', group: 'Bank Charges', normal: 'dr', pnl: 'opex' },
    { code: '6050', name: 'Foreign Exchange Loss', type: 'expense', group: 'Finance Costs', normal: 'dr', pnl: 'opex' },
    { code: '6060', name: 'Office Supplies Expense', type: 'expense', group: 'Administrative Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6070', name: 'Local Conveyance Expense', type: 'expense', group: 'Administrative Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6080', name: 'Repairs and Maintenance Expense', type: 'expense', group: 'Administrative Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6090', name: 'Cash Shortage Expense', type: 'expense', group: 'Administrative Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6100', name: 'Depreciation Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6110', name: 'Rent Expense', type: 'expense', group: 'Administrative Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6120', name: 'Utilities Expense', type: 'expense', group: 'Administrative Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6130', name: 'Bank Service Charge Expense', type: 'expense', group: 'Bank Charges', normal: 'dr', pnl: 'opex' }
  ];

  const costCenters = [
    { id: 'LIF-CC-ACC', name: 'Accounts Department', type: 'dept' },
    { id: 'LIF-CC-SALES', name: 'Sales Department', type: 'dept' },
    { id: 'LIF-CC-WH', name: 'Dhaka Warehouse', type: 'warehouse' },
    { id: 'LIF-CC-HR', name: 'HR and Administration', type: 'dept' }
  ];
  const territories = [{ id: 'LIF-TERR-DHK', name: 'Dhaka Territory' }];
  const customers = [
    { id: 'LIF-CUST-A', name: 'Customer A', creditLimit: 250000, terms: 'Net 30', territory: 'LIF-TERR-DHK' },
    { id: 'LIF-CUST-B', name: 'Customer B', creditLimit: 150000, terms: 'Net 30', territory: 'LIF-TERR-DHK' },
    { id: 'LIF-CUST-C', name: 'Customer C', creditLimit: 225000, terms: 'Net 30', territory: 'LIF-TERR-DHK' },
    { id: 'LIF-CUST-D', name: 'Customer D', creditLimit: 100000, terms: 'Net 30', territory: 'LIF-TERR-DHK' },
    { id: 'LIF-CUST-E', name: 'Customer E', creditLimit: 100000, terms: 'Net 30', territory: 'LIF-TERR-DHK' }
  ];
  const vendors = [
    { id: 'LIF-VEND-LA', name: 'Local Supplier A', terms: 'Net 30' },
    { id: 'LIF-VEND-LB', name: 'Local Supplier B', terms: 'Net 30' },
    { id: 'LIF-VEND-IA', name: 'International Supplier A', terms: 'Documentary LC' },
    { id: 'LIF-VEND-IB', name: 'International Supplier B', terms: 'Documentary LC' },
    { id: 'LIF-VEND-CLR', name: 'Customs and Clearing Agent', terms: 'Due on receipt' }
  ];
  const products = [
    { id: 'LIF-PROD-LA', name: 'Local Item A', category: 'Local', price: 160, cost: 100, openQty: 0, openValue: 0, vatRate: 15, account: '1200' },
    { id: 'LIF-PROD-LB', name: 'Local Item B', category: 'Local', price: 300, cost: 200, openQty: 0, openValue: 0, vatRate: 15, account: '1210' },
    { id: 'LIF-PROD-IA', name: 'Imported Item A', category: 'Imported', price: 750, cost: 500, openQty: 0, openValue: 0, vatRate: 15, account: '1220' },
    { id: 'LIF-PROD-IB', name: 'Imported Item B', category: 'Imported', price: 760, cost: 500, openQty: 0, openValue: 0, vatRate: 15, account: '1230' }
  ];
  const banks = [
    { id: 'LIF-BANK-001', name: 'Operating Bank', account: '1010', kind: 'bank', opening: 0, accountNo: 'DEMO-OPERATING' },
    { id: 'LIF-CASH-HO', name: 'Petty Cash - Head Office', account: '1020', kind: 'cash', opening: 0 }
  ];
  const employees = [
    { id: 'LIF-EMP-001', name: 'Lifecycle Employee 1', costCenter: 'LIF-CC-ACC', gross: 32000, pfEmployee: 1600, tax: 1000, net: 29400, pfEmployer: 1600, gratuity: 800 },
    { id: 'LIF-EMP-002', name: 'Lifecycle Employee 2', costCenter: 'LIF-CC-HR', gross: 28000, pfEmployee: 1400, tax: 1000, net: 25600, pfEmployer: 1400, gratuity: 700 }
  ];
  const vatConfig = [
    { category: 'Local', txnType: 'Purchase', rate: 15, note: 'Illustrative demo rate' },
    { category: 'Imported', txnType: 'Import', rate: 15, note: 'Illustrative demo rate; HS-code treatment requires confirmation' },
    { category: 'All', txnType: 'Sales', rate: 15, note: 'Illustrative demo rate' }
  ];

  const sourceDocs = [];
  function addDoc(id, type, module, date, title, description, extra) {
    const d = { id, type, module, date, title, description, journals: [], links: [], ...(extra || {}) };
    sourceDocs.push(d);
    return d;
  }

  const journals = [];
  function addJournal(no, date, vtype, ref, narration, lines, extra) {
    const id = `LIF-JE-${String(no).padStart(3, '0')}`;
    const j = {
      id, date, period: '2026-07', vtype, vno: `LIF/${String(no).padStart(5, '0')}`,
      ref, narration, postedBy: 'system', postedAt: `${date} 17:00`, status: 'posted',
      lines, ...(extra || {})
    };
    journals.push(j);
    const d = sourceDocs.find(x => x.id === ref);
    if (d) d.journals.push(id);
    return id;
  }

  const events = [];
  function addEvent(step, date, module, title, docIds, postingStatus, journalIds, effect, policy, control) {
    events.push({
      id: `LIF-E-${String(step).padStart(3, '0')}`, step, date, module, title,
      docIds: Array.isArray(docIds) ? docIds : [docIds],
      postingStatus, journalIds: journalIds || [], effect,
      policy: policy || 'SOW-confirmed', control: control || ''
    });
  }

  /* ---- Opening and local procurement ---- */
  addDoc('LIF-CAP-001', 'capital', 'Accounting', '2026-07-01', 'Owner capital introduced',
    'Owner deposits BDT 10,00,000 into the operating bank account.');
  const j001 = addJournal(1, '2026-07-01', 'Opening Journal', 'LIF-CAP-001',
    'Business opened with owner capital deposited into bank', [
      { acct: '1010', dr: 1000000, cr: 0, party: 'LIF-BANK-001' },
      { acct: '3000', dr: 0, cr: 1000000 }
    ], { isOpening: true });
  addEvent(1, '2026-07-01', 'Accounting', 'Owner opens the business', 'LIF-CAP-001', 'posting', [j001],
    'Bank and owner equity increase by BDT 10,00,000.');

  addDoc('LIF-QUOTE-001', 'quotation', 'Sales', '2026-07-01', 'Initial customer quotation',
    'Commercial quotation issued; no enforceable sale or accounting recognition yet.');
  addEvent(2, '2026-07-01', 'Sales', 'Quotation issued', 'LIF-QUOTE-001', 'non-posting', [],
    'No asset, liability, income or expense changes.', 'SOW-confirmed', 'Commercial control only.');

  addDoc('LIF-PR-001', 'pr', 'Purchase', '2026-07-02', 'Purchase requisition — local items',
    'Internal request for Local Item A and Local Item B.');
  addEvent(3, '2026-07-02', 'Purchase', 'Purchase requisition approved', 'LIF-PR-001', 'non-posting', [],
    'Budget and approval control; no GL entry.', 'SOW-confirmed', 'Approved requisition is not a purchase.');

  addDoc('LIF-PO-LA', 'po', 'Purchase', '2026-07-03', 'Purchase order — Local Item A',
    'Order 1,000 units at BDT 100 from Local Supplier A.', {
      party: 'LIF-VEND-LA', items: [{ product: 'LIF-PROD-LA', qty: 1000, price: 100 }],
      subtotal: 100000, vat: 15000, gross: 115000
    });
  addEvent(4, '2026-07-03', 'Purchase', 'Local purchase order A issued', 'LIF-PO-LA', 'non-posting', [],
    'Commitment recorded operationally; no asset or payable yet.', 'SOW-confirmed', 'PO approval control.');

  addDoc('LIF-GRN-LA', 'grn', 'Purchase', '2026-07-04', 'Partial GRN — Local Item A',
    'First controlled receipt against PO; accounting waits for the matched bill under this scenario policy.', {
      party: 'LIF-VEND-LA', items: [{ product: 'LIF-PROD-LA', qtyReceived: 1000, qtyAccepted: 1000, qtyRejected: 0 }]
    });
  addEvent(5, '2026-07-04', 'Purchase', 'Local Item A received and inspected', 'LIF-GRN-LA', 'non-posting', [],
    'Warehouse quantity control updates; no GL entry until three-way-matched bill.', 'SOW-confirmed', 'Quality acceptance recorded.');

  addDoc('LIF-BILL-LA', 'bill', 'Purchase', '2026-07-05', 'Vendor bill — Local Item A',
    'Three-way-matched bill for 1,000 units at BDT 100 plus illustrative VAT.', {
      party: 'LIF-VEND-LA', items: [{ product: 'LIF-PROD-LA', qty: 1000, price: 100 }],
      subtotal: 100000, vat: 15000, gross: 115000, dueDate: '2026-08-04', vatType: 'input',
      threeWayMatch: {
        status: 'Matched',
        po: { doc: 'LIF-PO-LA', qty: 1000, amount: 100000 },
        grn: { doc: 'LIF-GRN-LA', qty: 1000 },
        bill: { qty: 1000, amount: 100000 }
      }
    });
  const j002 = addJournal(2, '2026-07-05', 'Purchase', 'LIF-BILL-LA',
    'Local Item A vendor bill recognized after three-way match', [
      { acct: '1200', dr: 100000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1410', dr: 15000, cr: 0 },
      { acct: '2000', dr: 0, cr: 115000, party: 'LIF-VEND-LA' }
    ]);
  addEvent(6, '2026-07-05', 'Purchase', 'Local vendor bill A posted', 'LIF-BILL-LA', 'posting', [j002],
    'Inventory and recoverable VAT increase; Accounts Payable increases.');

  addDoc('LIF-PO-LB', 'po', 'Purchase', '2026-07-05', 'Purchase order — Local Item B',
    'Order 500 units at BDT 200 from Local Supplier B.', {
      party: 'LIF-VEND-LB', items: [{ product: 'LIF-PROD-LB', qty: 500, price: 200 }],
      subtotal: 100000, vat: 15000, gross: 115000
    });
  addEvent(7, '2026-07-05', 'Purchase', 'Local purchase order B issued', 'LIF-PO-LB', 'non-posting', [],
    'Commitment recorded operationally; no asset or payable yet.', 'SOW-confirmed', 'PO approval control.');

  addDoc('LIF-GRN-LB', 'grn', 'Purchase', '2026-07-06', 'Partial GRN — Local Item B',
    'Controlled receipt of 500 accepted units against PO.', {
      party: 'LIF-VEND-LB', items: [{ product: 'LIF-PROD-LB', qtyReceived: 500, qtyAccepted: 500, qtyRejected: 0 }]
    });
  addEvent(8, '2026-07-06', 'Purchase', 'Local Item B received and inspected', 'LIF-GRN-LB', 'non-posting', [],
    'Warehouse quantity control updates; no GL entry until three-way-matched bill.', 'SOW-confirmed', 'Quality acceptance recorded.');

  addDoc('LIF-BILL-LB', 'bill', 'Purchase', '2026-07-07', 'Vendor bill — Local Item B',
    'Three-way-matched bill for 500 units at BDT 200 plus illustrative VAT.', {
      party: 'LIF-VEND-LB', items: [{ product: 'LIF-PROD-LB', qty: 500, price: 200 }],
      subtotal: 100000, vat: 15000, gross: 115000, dueDate: '2026-08-06', vatType: 'input',
      threeWayMatch: {
        status: 'Matched',
        po: { doc: 'LIF-PO-LB', qty: 500, amount: 100000 },
        grn: { doc: 'LIF-GRN-LB', qty: 500 },
        bill: { qty: 500, amount: 100000 }
      }
    });
  const j003 = addJournal(3, '2026-07-07', 'Purchase', 'LIF-BILL-LB',
    'Local Item B vendor bill recognized after three-way match', [
      { acct: '1210', dr: 100000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1410', dr: 15000, cr: 0 },
      { acct: '2000', dr: 0, cr: 115000, party: 'LIF-VEND-LB' }
    ]);
  addEvent(9, '2026-07-07', 'Purchase', 'Local vendor bill B posted', 'LIF-BILL-LB', 'posting', [j003],
    'Inventory and recoverable VAT increase; Accounts Payable increases.');

  /* ---- Import A through LC ---- */
  addDoc('LIF-LC-A', 'lc-application', 'Import', '2026-07-07', 'LC application — Imported Item A',
    'Documentary LC application for International Supplier A; approval alone does not create a GL entry.', { party: 'LIF-VEND-IA' });
  addEvent(10, '2026-07-07', 'Import', 'LC A approved and opened', 'LIF-LC-A', 'non-posting', [],
    'LC commitment becomes operationally active; no recognized asset or liability yet.', 'Configurable accounting policy', 'Bank and import approvals complete.');

  addDoc('LIF-LCM-A', 'lc-margin', 'Import', '2026-07-08', 'LC margin placed — Import A',
    'BDT 30,000 transferred from operating bank to restricted LC margin.', { bank: 'LIF-BANK-001', amount: 30000 });
  const j004 = addJournal(4, '2026-07-08', 'Bank Transfer', 'LIF-LCM-A', 'LC margin placed for Import A', [
    { acct: '1030', dr: 30000, cr: 0 },
    { acct: '1010', dr: 0, cr: 30000, party: 'LIF-BANK-001' }
  ]);
  addEvent(11, '2026-07-08', 'Import', 'LC A margin placed', 'LIF-LCM-A', 'posting', [j004],
    'Available bank decreases; restricted LC margin asset increases.', 'Configurable accounting policy');

  addDoc('LIF-LCCHG-A', 'bank-charge', 'Import', '2026-07-08', 'LC opening charge — Import A',
    'Illustrative LC issuance and bank charge.', { bank: 'LIF-BANK-001', amount: 3000 });
  const j005 = addJournal(5, '2026-07-08', 'Bank Payment', 'LIF-LCCHG-A', 'LC A opening charge expensed', [
    { acct: '6040', dr: 3000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1010', dr: 0, cr: 3000, party: 'LIF-BANK-001' }
  ]);
  addEvent(12, '2026-07-08', 'Import', 'LC A bank charge posted', 'LIF-LCCHG-A', 'posting', [j005],
    'Bank decreases and LC charge expense reduces profit.', 'Configurable accounting policy');

  addDoc('LIF-IMP-DOC-A', 'import-documents', 'Import', '2026-07-09', 'Shipping documents accepted — Import A',
    'Compliant supplier documents accepted and import obligation recognized at transaction-date BDT value.', { party: 'LIF-VEND-IA', amount: 115000 });
  const j006 = addJournal(6, '2026-07-09', 'Import', 'LIF-IMP-DOC-A', 'Import A documents accepted', [
    { acct: '1300', dr: 115000, cr: 0 },
    { acct: '2050', dr: 0, cr: 115000 }
  ]);
  addEvent(13, '2026-07-09', 'Import', 'Import A documents accepted', 'LIF-IMP-DOC-A', 'posting', [j006],
    'Goods in transit and LC/import payable increase.', 'Configurable accounting policy');

  addDoc('LIF-CUSTOMS-A', 'customs', 'Import', '2026-07-10', 'Customs assessment — Import A',
    'Illustrative nonrecoverable duty capitalized and recoverable import VAT paid.', {
      party: 'LIF-VEND-IA', bank: 'LIF-BANK-001', subtotal: 20000, vat: 18000, gross: 38000, vatType: 'input'
    });
  const j007 = addJournal(7, '2026-07-10', 'Import', 'LIF-CUSTOMS-A', 'Import A duty and input VAT paid', [
    { acct: '1300', dr: 20000, cr: 0 },
    { acct: '1410', dr: 18000, cr: 0 },
    { acct: '1010', dr: 0, cr: 38000, party: 'LIF-BANK-001' }
  ]);
  addEvent(14, '2026-07-10', 'Import', 'Import A customs cleared', 'LIF-CUSTOMS-A', 'posting', [j007],
    'Nonrecoverable duty increases landed cost; VAT Input increases; Bank decreases.', 'Configurable accounting policy');

  addDoc('LIF-BILL-CLR-A', 'bill', 'Import', '2026-07-10', 'Clearing bill — Import A',
    'Direct clearing and freight cost plus illustrative VAT.', {
      party: 'LIF-VEND-CLR', subtotal: 15000, vat: 2250, gross: 17250, dueDate: '2026-07-15', vatType: 'input'
    });
  const j008 = addJournal(8, '2026-07-10', 'Purchase', 'LIF-BILL-CLR-A', 'Import A clearing bill recognized', [
    { acct: '1300', dr: 15000, cr: 0 },
    { acct: '1410', dr: 2250, cr: 0 },
    { acct: '2000', dr: 0, cr: 17250, party: 'LIF-VEND-CLR' }
  ]);
  addEvent(15, '2026-07-10', 'Import', 'Import A clearing bill posted', 'LIF-BILL-CLR-A', 'posting', [j008],
    'Direct landed cost and VAT Input increase; clearing-agent AP increases.', 'Configurable accounting policy');

  addDoc('LIF-LANDED-A', 'landed-cost', 'Inventory', '2026-07-11', 'Import A landed-cost GRN',
    '300 Imported Item A units received at total landed cost BDT 1,50,000.', {
      party: 'LIF-VEND-IA', items: [{ product: 'LIF-PROD-IA', qty: 300, price: 500 }]
    });
  const j009 = addJournal(9, '2026-07-11', 'Inventory', 'LIF-LANDED-A', 'Import A transferred from goods in transit to inventory', [
    { acct: '1220', dr: 150000, cr: 0, cc: 'LIF-CC-WH' },
    { acct: '1300', dr: 0, cr: 150000 }
  ]);
  addEvent(16, '2026-07-11', 'Inventory', 'Imported Item A received', 'LIF-LANDED-A', 'posting', [j009],
    'Goods in Transit clears into on-hand Inventory without changing total assets.', 'Configurable accounting policy');

  addDoc('LIF-FX-A', 'fx-revaluation', 'Import', '2026-07-12', 'LC payable revaluation — Import A',
    'Settlement-rate movement increases the monetary LC payable by BDT 5,000.', { amount: 5000 });
  const j010 = addJournal(10, '2026-07-12', 'Journal', 'LIF-FX-A', 'Import A LC payable revalued before settlement', [
    { acct: '6050', dr: 5000, cr: 0 },
    { acct: '2050', dr: 0, cr: 5000 }
  ]);
  addEvent(17, '2026-07-12', 'Import', 'LC A exchange difference recognized', 'LIF-FX-A', 'posting', [j010],
    'LC payable increases and FX loss reduces profit.', 'Configurable accounting policy');

  addDoc('LIF-LCSET-A', 'lc-settlement', 'Import', '2026-07-12', 'LC settlement — Import A',
    'LC payable settled using BDT 30,000 margin and BDT 90,000 operating bank.', { bank: 'LIF-BANK-001', amount: 120000 });
  const j011 = addJournal(11, '2026-07-12', 'Bank Payment', 'LIF-LCSET-A', 'Import A LC liability settled', [
    { acct: '2050', dr: 120000, cr: 0 },
    { acct: '1030', dr: 0, cr: 30000 },
    { acct: '1010', dr: 0, cr: 90000, party: 'LIF-BANK-001' }
  ]);
  addEvent(18, '2026-07-12', 'Import', 'LC A settled', 'LIF-LCSET-A', 'posting', [j011],
    'LC payable and margin clear; remaining settlement reduces Bank.', 'Configurable accounting policy');

  /* ---- Import B through LC ---- */
  addDoc('LIF-LC-B', 'lc-application', 'Import', '2026-07-13', 'LC application — Imported Item B',
    'Documentary LC application for International Supplier B.', { party: 'LIF-VEND-IB' });
  addEvent(19, '2026-07-13', 'Import', 'LC B approved and opened', 'LIF-LC-B', 'non-posting', [],
    'LC commitment becomes operationally active; no recognized asset or liability yet.', 'Configurable accounting policy', 'Bank and import approvals complete.');

  addDoc('LIF-LCM-B', 'lc-margin', 'Import', '2026-07-13', 'LC margin placed — Import B',
    'BDT 25,000 transferred to restricted LC margin.', { bank: 'LIF-BANK-001', amount: 25000 });
  const j012 = addJournal(12, '2026-07-13', 'Bank Transfer', 'LIF-LCM-B', 'LC margin placed for Import B', [
    { acct: '1030', dr: 25000, cr: 0 },
    { acct: '1010', dr: 0, cr: 25000, party: 'LIF-BANK-001' }
  ]);
  addEvent(20, '2026-07-13', 'Import', 'LC B margin placed', 'LIF-LCM-B', 'posting', [j012],
    'Available bank decreases; restricted LC margin asset increases.', 'Configurable accounting policy');

  addDoc('LIF-LCCHG-B', 'bank-charge', 'Import', '2026-07-13', 'LC opening charge — Import B',
    'Illustrative LC issuance and bank charge.', { bank: 'LIF-BANK-001', amount: 2000 });
  const j013 = addJournal(13, '2026-07-13', 'Bank Payment', 'LIF-LCCHG-B', 'LC B opening charge expensed', [
    { acct: '6040', dr: 2000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1010', dr: 0, cr: 2000, party: 'LIF-BANK-001' }
  ]);
  addEvent(21, '2026-07-13', 'Import', 'LC B bank charge posted', 'LIF-LCCHG-B', 'posting', [j013],
    'Bank decreases and LC charge expense reduces profit.', 'Configurable accounting policy');

  addDoc('LIF-IMP-DOC-B', 'import-documents', 'Import', '2026-07-14', 'Shipping documents accepted — Import B',
    'Supplier documents accepted and import obligation recognized.', { party: 'LIF-VEND-IB', amount: 100000 });
  const j014 = addJournal(14, '2026-07-14', 'Import', 'LIF-IMP-DOC-B', 'Import B documents accepted', [
    { acct: '1300', dr: 100000, cr: 0 },
    { acct: '2050', dr: 0, cr: 100000 }
  ]);
  addEvent(22, '2026-07-14', 'Import', 'Import B documents accepted', 'LIF-IMP-DOC-B', 'posting', [j014],
    'Goods in transit and LC/import payable increase.', 'Configurable accounting policy');

  addDoc('LIF-CUSTOMS-B', 'customs', 'Import', '2026-07-14', 'Customs assessment — Import B',
    'Illustrative nonrecoverable duty capitalized and recoverable import VAT paid.', {
      party: 'LIF-VEND-IB', bank: 'LIF-BANK-001', subtotal: 15000, vat: 15000, gross: 30000, vatType: 'input'
    });
  const j015 = addJournal(15, '2026-07-14', 'Import', 'LIF-CUSTOMS-B', 'Import B duty and input VAT paid', [
    { acct: '1300', dr: 15000, cr: 0 },
    { acct: '1410', dr: 15000, cr: 0 },
    { acct: '1010', dr: 0, cr: 30000, party: 'LIF-BANK-001' }
  ]);
  addEvent(23, '2026-07-14', 'Import', 'Import B customs cleared', 'LIF-CUSTOMS-B', 'posting', [j015],
    'Nonrecoverable duty increases landed cost; VAT Input increases; Bank decreases.', 'Configurable accounting policy');

  addDoc('LIF-BILL-CLR-B', 'bill', 'Import', '2026-07-14', 'Clearing bill — Import B',
    'Direct clearing and freight cost plus illustrative VAT.', {
      party: 'LIF-VEND-CLR', subtotal: 10000, vat: 1500, gross: 11500, dueDate: '2026-07-15', vatType: 'input'
    });
  const j016 = addJournal(16, '2026-07-14', 'Purchase', 'LIF-BILL-CLR-B', 'Import B clearing bill recognized', [
    { acct: '1300', dr: 10000, cr: 0 },
    { acct: '1410', dr: 1500, cr: 0 },
    { acct: '2000', dr: 0, cr: 11500, party: 'LIF-VEND-CLR' }
  ]);
  addEvent(24, '2026-07-14', 'Import', 'Import B clearing bill posted', 'LIF-BILL-CLR-B', 'posting', [j016],
    'Direct landed cost and VAT Input increase; clearing-agent AP increases.', 'Configurable accounting policy');

  addDoc('LIF-LANDED-B', 'landed-cost', 'Inventory', '2026-07-15', 'Import B landed-cost GRN',
    '250 Imported Item B units received at total landed cost BDT 1,25,000.', {
      party: 'LIF-VEND-IB', items: [{ product: 'LIF-PROD-IB', qty: 250, price: 500 }]
    });
  const j017 = addJournal(17, '2026-07-15', 'Inventory', 'LIF-LANDED-B', 'Import B transferred from goods in transit to inventory', [
    { acct: '1230', dr: 125000, cr: 0, cc: 'LIF-CC-WH' },
    { acct: '1300', dr: 0, cr: 125000 }
  ]);
  addEvent(25, '2026-07-15', 'Inventory', 'Imported Item B received', 'LIF-LANDED-B', 'posting', [j017],
    'Goods in Transit clears into on-hand Inventory without changing total assets.', 'Configurable accounting policy');

  addDoc('LIF-LCSET-B', 'lc-settlement', 'Import', '2026-07-15', 'LC settlement — Import B',
    'LC payable settled using BDT 25,000 margin and BDT 75,000 operating bank.', { bank: 'LIF-BANK-001', amount: 100000 });
  const j018 = addJournal(18, '2026-07-15', 'Bank Payment', 'LIF-LCSET-B', 'Import B LC liability settled', [
    { acct: '2050', dr: 100000, cr: 0 },
    { acct: '1030', dr: 0, cr: 25000 },
    { acct: '1010', dr: 0, cr: 75000, party: 'LIF-BANK-001' }
  ]);
  addEvent(26, '2026-07-15', 'Import', 'LC B settled', 'LIF-LCSET-B', 'posting', [j018],
    'LC payable and margin clear; remaining settlement reduces Bank.', 'Configurable accounting policy');

  addDoc('LIF-PAY-CLR', 'ap-payment', 'AP', '2026-07-15', 'Clearing-agent payment',
    'Both clearing bills settled from operating bank.', {
      party: 'LIF-VEND-CLR', bank: 'LIF-BANK-001', amount: 28750,
      allocations: [{ doc: 'LIF-BILL-CLR-A', amount: 17250 }, { doc: 'LIF-BILL-CLR-B', amount: 11500 }]
    });
  const j019 = addJournal(19, '2026-07-15', 'Bank Payment', 'LIF-PAY-CLR', 'Clearing-agent bills paid', [
    { acct: '2000', dr: 28750, cr: 0, party: 'LIF-VEND-CLR' },
    { acct: '1010', dr: 0, cr: 28750, party: 'LIF-BANK-001' }
  ]);
  addEvent(27, '2026-07-15', 'AP', 'Clearing bills paid', 'LIF-PAY-CLR', 'posting', [j019],
    'Accounts Payable and Bank decrease; no second expense is recognized.');

  addDoc('LIF-PAY-LA', 'ap-payment', 'AP', '2026-07-15', 'Local Supplier A payment',
    'Vendor bill A settled in full.', {
      party: 'LIF-VEND-LA', bank: 'LIF-BANK-001', amount: 115000,
      allocations: [{ doc: 'LIF-BILL-LA', amount: 115000 }]
    });
  const j020 = addJournal(20, '2026-07-15', 'Bank Payment', 'LIF-PAY-LA', 'Local Supplier A bill paid in full', [
    { acct: '2000', dr: 115000, cr: 0, party: 'LIF-VEND-LA' },
    { acct: '1010', dr: 0, cr: 115000, party: 'LIF-BANK-001' }
  ]);
  addEvent(28, '2026-07-15', 'AP', 'Local vendor bill A paid', 'LIF-PAY-LA', 'posting', [j020],
    'Accounts Payable and Bank decrease; purchase cost is not posted again.');

  addDoc('LIF-PAY-LB', 'ap-payment', 'AP', '2026-07-16', 'Local Supplier B partial payment',
    'BDT 80,000 paid against the BDT 1,15,000 bill.', {
      party: 'LIF-VEND-LB', bank: 'LIF-BANK-001', amount: 80000,
      allocations: [{ doc: 'LIF-BILL-LB', amount: 80000 }]
    });
  const j021 = addJournal(21, '2026-07-16', 'Bank Payment', 'LIF-PAY-LB', 'Local Supplier B bill partly paid', [
    { acct: '2000', dr: 80000, cr: 0, party: 'LIF-VEND-LB' },
    { acct: '1010', dr: 0, cr: 80000, party: 'LIF-BANK-001' }
  ]);
  addEvent(29, '2026-07-16', 'AP', 'Local vendor bill B partly paid', 'LIF-PAY-LB', 'posting', [j021],
    'Accounts Payable and Bank decrease; BDT 35,000 remains payable.');

  /* ---- Sales orders and six partial fulfilments ---- */
  addDoc('LIF-SO-BATCH', 'sales-order', 'Sales', '2026-07-16', 'Five customer sales orders approved',
    'Five credit orders approved within limits. Each will be fulfilled and invoiced in controlled partial shipments.');
  addEvent(30, '2026-07-16', 'Sales', 'Five credit sales orders approved', 'LIF-SO-BATCH', 'non-posting', [],
    'Credit and stock controls pass; no revenue or receivable exists before fulfilment/invoice.', 'SOW-confirmed', 'Credit limit and warehouse approval.');

  function addSale(step, key, date, customer, title, items, subtotal, vat, gross, cogsLines) {
    const gpId = `LIF-GP-${key}`;
    const invId = `LIF-INV-${key}`;
    addDoc(gpId, 'gatepass', 'Inventory', date, `${title} — gate pass`,
      'Partial shipment released from the warehouse; triggers COGS and inventory relief.', {
        party: customer, costCenter: 'LIF-CC-WH',
        items: items.map(i => ({ product: i.product, qty: i.qty, cost: i.cost }))
      });
    addDoc(invId, 'invoice', 'Sales', date, `${title} — credit invoice`,
      'Credit invoice raised for this partial shipment.', {
        party: customer, territory: 'LIF-TERR-DHK', costCenter: 'LIF-CC-SALES',
        items: items.map(i => ({ product: i.product, qty: i.qty, price: i.price })),
        subtotal, vat, gross, dueDate: '2026-08-31', vatType: 'output'
      });
    const n = 22 + ((step - 31) * 2);
    const salesJournal = addJournal(n, date, 'Sales', invId, `${title}: credit invoice and VAT`, [
      { acct: '1100', dr: gross, cr: 0, party: customer, cc: 'LIF-CC-SALES', terr: 'LIF-TERR-DHK' },
      { acct: '4010', dr: 0, cr: subtotal, cc: 'LIF-CC-SALES', terr: 'LIF-TERR-DHK' },
      { acct: '2110', dr: 0, cr: vat }
    ]);
    const cogsJournal = addJournal(n + 1, date, 'Inventory', gpId, `${title}: COGS on partial fulfilment`, cogsLines);
    addEvent(step, date, 'Sales + Inventory', title, [gpId, invId], 'posting', [salesJournal, cogsJournal],
      'Credit invoice creates AR, revenue and VAT; physical fulfilment creates COGS and reduces inventory.');
  }

  addSale(31, 'A1', '2026-07-17', 'LIF-CUST-A', 'Customer A — partial shipment 1',
    [
      { product: 'LIF-PROD-LA', qty: 400, price: 160, cost: 100 },
      { product: 'LIF-PROD-LB', qty: 100, price: 300, cost: 200 }
    ], 94000, 14100, 108100, [
      { acct: '5010', dr: 40000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '5020', dr: 20000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1200', dr: 0, cr: 40000 },
      { acct: '1210', dr: 0, cr: 20000 }
    ]);
  addSale(32, 'A2', '2026-07-18', 'LIF-CUST-A', 'Customer A — partial shipment 2',
    [
      { product: 'LIF-PROD-LA', qty: 200, price: 160, cost: 100 },
      { product: 'LIF-PROD-IA', qty: 50, price: 750, cost: 500 }
    ], 69500, 10425, 79925, [
      { acct: '5010', dr: 20000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '5030', dr: 25000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1200', dr: 0, cr: 20000 },
      { acct: '1220', dr: 0, cr: 25000 }
    ]);
  addSale(33, 'B1', '2026-07-19', 'LIF-CUST-B', 'Customer B — partial shipment',
    [
      { product: 'LIF-PROD-LB', qty: 200, price: 300, cost: 200 },
      { product: 'LIF-PROD-IB', qty: 50, price: 760, cost: 500 }
    ], 98000, 14700, 112700, [
      { acct: '5020', dr: 40000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '5040', dr: 25000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1210', dr: 0, cr: 40000 },
      { acct: '1230', dr: 0, cr: 25000 }
    ]);
  addSale(34, 'C1', '2026-07-20', 'LIF-CUST-C', 'Customer C — partial shipment',
    [
      { product: 'LIF-PROD-IA', qty: 100, price: 750, cost: 500 },
      { product: 'LIF-PROD-IB', qty: 100, price: 760, cost: 500 }
    ], 151000, 22650, 173650, [
      { acct: '5030', dr: 50000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '5040', dr: 50000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1220', dr: 0, cr: 50000 },
      { acct: '1230', dr: 0, cr: 50000 }
    ]);
  addSale(35, 'D1', '2026-07-21', 'LIF-CUST-D', 'Customer D — partial shipment',
    [
      { product: 'LIF-PROD-LA', qty: 200, price: 160, cost: 100 },
      { product: 'LIF-PROD-IA', qty: 50, price: 750, cost: 500 }
    ], 69500, 10425, 79925, [
      { acct: '5010', dr: 20000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '5030', dr: 25000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1200', dr: 0, cr: 20000 },
      { acct: '1220', dr: 0, cr: 25000 }
    ]);
  addSale(36, 'E1', '2026-07-22', 'LIF-CUST-E', 'Customer E — partial shipment',
    [
      { product: 'LIF-PROD-LB', qty: 100, price: 300, cost: 200 },
      { product: 'LIF-PROD-IB', qty: 50, price: 760, cost: 500 }
    ], 68000, 10200, 78200, [
      { acct: '5020', dr: 20000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '5040', dr: 25000, cr: 0, cc: 'LIF-CC-WH' },
      { acct: '1210', dr: 0, cr: 20000 },
      { acct: '1230', dr: 0, cr: 25000 }
    ]);

  addDoc('LIF-RET-A', 'return', 'Sales', '2026-07-23', 'Customer A return request',
    'Customer requests return of 20 reusable Local Item A units; approval itself has no GL entry.', {
      party: 'LIF-CUST-A', items: [{ product: 'LIF-PROD-LA', qty: 20, price: 160, cost: 100 }]
    });
  addEvent(37, '2026-07-23', 'Sales', 'Customer A return approved', 'LIF-RET-A', 'non-posting', [],
    'Return authorization only; accounting waits for accepted goods and credit note.', 'SOW-confirmed', 'Quality inspection required.');

  addDoc('LIF-CN-A', 'credit-note', 'AR', '2026-07-24', 'Customer A credit note and restock',
    'Accepted return: revenue/VAT reversed and reusable inventory restored.', {
      party: 'LIF-CUST-A', items: [{ product: 'LIF-PROD-LA', qty: 20, price: 160, cost: 100 }],
      subtotal: 3200, vat: 480, gross: 3680, vatType: 'output-reversal',
      allocations: [{ doc: 'LIF-INV-A1', amount: 3680 }]
    });
  const j034 = addJournal(34, '2026-07-24', 'Credit Note', 'LIF-CN-A', 'Customer A sales return and VAT reversal', [
    { acct: '4090', dr: 3200, cr: 0, cc: 'LIF-CC-SALES' },
    { acct: '2110', dr: 480, cr: 0 },
    { acct: '1100', dr: 0, cr: 3680, party: 'LIF-CUST-A' }
  ]);
  const j035 = addJournal(35, '2026-07-24', 'Inventory', 'LIF-CN-A', 'Customer A returned stock restored at cost', [
    { acct: '1200', dr: 2000, cr: 0, cc: 'LIF-CC-WH' },
    { acct: '5010', dr: 0, cr: 2000, cc: 'LIF-CC-WH' }
  ]);
  addEvent(38, '2026-07-24', 'AR + Inventory', 'Customer A credit note posted and stock restored', 'LIF-CN-A', 'reversal', [j034, j035],
    'AR, revenue and VAT decrease; Inventory increases and COGS decreases.');

  function addReceipt(step, key, date, customer, amount, allocations, title) {
    const id = `LIF-RCPT-${key}`;
    addDoc(id, 'receipt', 'AR', date, title, 'Customer bank receipt allocated against credit invoice(s).', {
      party: customer, bank: 'LIF-BANK-001', amount, allocations
    });
    const no = 36 + (step - 39);
    const jid = addJournal(no, date, 'Bank Receipt', id, title, [
      { acct: '1010', dr: amount, cr: 0, party: 'LIF-BANK-001' },
      { acct: '1100', dr: 0, cr: amount, party: customer }
    ]);
    addEvent(step, date, 'AR', title, id, 'posting', [jid],
      'Bank increases and Accounts Receivable decreases; revenue is not recorded again.');
  }
  addReceipt(39, 'A', '2026-07-25', 'LIF-CUST-A', 120000,
    [{ doc: 'LIF-INV-A1', amount: 104420 }, { doc: 'LIF-INV-A2', amount: 15580 }],
    'Customer A mixed invoice receipt');
  addReceipt(40, 'B', '2026-07-25', 'LIF-CUST-B', 80000,
    [{ doc: 'LIF-INV-B1', amount: 80000 }], 'Customer B partial receipt');
  addReceipt(41, 'C', '2026-07-26', 'LIF-CUST-C', 100000,
    [{ doc: 'LIF-INV-C1', amount: 100000 }], 'Customer C partial receipt');
  addReceipt(42, 'D', '2026-07-26', 'LIF-CUST-D', 79925,
    [{ doc: 'LIF-INV-D1', amount: 79925 }], 'Customer D full receipt');
  addReceipt(43, 'E', '2026-07-27', 'LIF-CUST-E', 40000,
    [{ doc: 'LIF-INV-E1', amount: 40000 }], 'Customer E partial receipt');

  /* ---- Payroll, petty cash and month-end events ---- */
  addDoc('LIF-PAYRUN-07', 'payroll-run', 'HRM', '2026-07-27', 'July payroll approved',
    'Gross salary BDT 60,000 plus employer PF and gratuity; net salary payable BDT 55,000.', {
      slips: [
        { employee: 'LIF-EMP-001', gross: 32000, pfEmployee: 1600, tax: 1000, net: 29400, pfEmployer: 1600, gratuity: 800 },
        { employee: 'LIF-EMP-002', gross: 28000, pfEmployee: 1400, tax: 1000, net: 25600, pfEmployer: 1400, gratuity: 700 }
      ]
    });
  const j041 = addJournal(41, '2026-07-27', 'Payroll', 'LIF-PAYRUN-07', 'July payroll approval and liability recognition', [
    { acct: '6010', dr: 60000, cr: 0, cc: 'LIF-CC-HR' },
    { acct: '6020', dr: 3000, cr: 0, cc: 'LIF-CC-HR' },
    { acct: '6030', dr: 1500, cr: 0, cc: 'LIF-CC-HR' },
    { acct: '2210', dr: 0, cr: 55000 },
    { acct: '2220', dr: 0, cr: 6000 },
    { acct: '2230', dr: 0, cr: 2000 },
    { acct: '2240', dr: 0, cr: 1500 }
  ]);
  addEvent(44, '2026-07-27', 'HRM', 'Payroll approved and accrued', 'LIF-PAYRUN-07', 'posting', [j041],
    'Salary, PF and gratuity expenses increase; payroll and statutory liabilities increase.');

  addDoc('LIF-SALPAY-07', 'salary-payment', 'HRM', '2026-07-28', 'Net salary disbursed',
    'Net salary payable settled from operating bank.', { bank: 'LIF-BANK-001', amount: 55000 });
  const j042 = addJournal(42, '2026-07-28', 'Bank Payment', 'LIF-SALPAY-07', 'July net salaries paid', [
    { acct: '2210', dr: 55000, cr: 0 },
    { acct: '1010', dr: 0, cr: 55000, party: 'LIF-BANK-001' }
  ]);
  addEvent(45, '2026-07-28', 'HRM', 'Net salary paid', 'LIF-SALPAY-07', 'posting', [j042],
    'Salary Payable and Bank decrease; salary expense is not recorded again.');

  addDoc('LIF-PC-FUND', 'cash-transfer', 'Cash', '2026-07-28', 'Petty-cash imprest funded',
    'BDT 20,000 transferred from bank to Head Office petty cash.', { bank: 'LIF-BANK-001', amount: 20000 });
  const j043 = addJournal(43, '2026-07-28', 'Contra', 'LIF-PC-FUND', 'Petty-cash imprest funded from bank', [
    { acct: '1020', dr: 20000, cr: 0, party: 'LIF-CASH-HO' },
    { acct: '1010', dr: 0, cr: 20000, party: 'LIF-BANK-001' }
  ]);
  addEvent(46, '2026-07-28', 'Cash', 'Petty cash funded', 'LIF-PC-FUND', 'posting', [j043],
    'Petty Cash increases and Bank decreases; total cash is unchanged.');

  addDoc('LIF-PC-EXP', 'petty-expense', 'Cash', '2026-07-29', 'Petty-cash expenses',
    'Approved office supplies, conveyance and repairs paid from petty cash.', { amount: 9000 });
  const j044 = addJournal(44, '2026-07-29', 'Cash Payment', 'LIF-PC-EXP', 'Approved petty-cash expenses posted', [
    { acct: '6060', dr: 4000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '6070', dr: 3000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '6080', dr: 2000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1020', dr: 0, cr: 9000, party: 'LIF-CASH-HO' }
  ]);
  addEvent(47, '2026-07-29', 'Cash', 'Petty-cash expenses posted', 'LIF-PC-EXP', 'posting', [j044],
    'Operating expenses increase and Petty Cash decreases.');

  addDoc('LIF-PC-SHORT', 'cash-adjustment', 'Cash', '2026-07-29', 'Petty-cash shortage approved',
    'Physical count is BDT 500 below book; Finance Head approves the adjustment.', { amount: 500 });
  const j045 = addJournal(45, '2026-07-29', 'Journal', 'LIF-PC-SHORT', 'Approved petty-cash shortage adjusted', [
    { acct: '6090', dr: 500, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1020', dr: 0, cr: 500, party: 'LIF-CASH-HO' }
  ]);
  addEvent(48, '2026-07-29', 'Cash', 'Petty-cash shortage adjusted', 'LIF-PC-SHORT', 'posting', [j045],
    'Cash Shortage Expense increases and Petty Cash decreases.', 'SOW-confirmed', 'Finance Head approval required.');

  addDoc('LIF-PC-REPLENISH', 'cash-transfer', 'Cash', '2026-07-29', 'Petty cash replenished',
    'Imprest restored to BDT 20,000 after approved vouchers and shortage adjustment.', { bank: 'LIF-BANK-001', amount: 9500 });
  const j046 = addJournal(46, '2026-07-29', 'Contra', 'LIF-PC-REPLENISH', 'Petty cash replenished from bank', [
    { acct: '1020', dr: 9500, cr: 0, party: 'LIF-CASH-HO' },
    { acct: '1010', dr: 0, cr: 9500, party: 'LIF-BANK-001' }
  ]);
  addEvent(49, '2026-07-29', 'Cash', 'Petty cash replenished', 'LIF-PC-REPLENISH', 'posting', [j046],
    'Petty Cash increases and Bank decreases; total cash is unchanged.');

  addDoc('LIF-ASSET-001', 'asset-purchase', 'Fixed Assets', '2026-07-29', 'Office equipment purchased',
    'Office equipment purchased for BDT 60,000 plus illustrative recoverable VAT.', {
      bank: 'LIF-BANK-001', subtotal: 60000, vat: 9000, gross: 69000, vatType: 'input'
    });
  const j047 = addJournal(47, '2026-07-29', 'Asset Purchase', 'LIF-ASSET-001', 'Office equipment acquired for cash', [
    { acct: '1600', dr: 60000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1410', dr: 9000, cr: 0 },
    { acct: '1010', dr: 0, cr: 69000, party: 'LIF-BANK-001' }
  ]);
  addEvent(50, '2026-07-29', 'Fixed Assets', 'Office equipment purchased', 'LIF-ASSET-001', 'posting', [j047],
    'Fixed assets and VAT Input increase; Bank decreases.');

  addDoc('LIF-RENT-PREPAY', 'prepayment', 'Accounting', '2026-07-29', 'Three-month rent prepaid',
    'BDT 24,000 paid for three months; initially recognized as an asset.', { bank: 'LIF-BANK-001', amount: 24000 });
  const j048 = addJournal(48, '2026-07-29', 'Bank Payment', 'LIF-RENT-PREPAY', 'Three-month rent prepaid', [
    { acct: '1500', dr: 24000, cr: 0 },
    { acct: '1010', dr: 0, cr: 24000, party: 'LIF-BANK-001' }
  ]);
  addEvent(51, '2026-07-29', 'Accounting', 'Rent paid in advance', 'LIF-RENT-PREPAY', 'posting', [j048],
    'Prepaid Rent increases and Bank decreases; no immediate full expense.');

  addDoc('LIF-RENT-AMORT', 'prepayment-amortization', 'Accounting', '2026-07-31', 'One month rent recognized',
    'One of three prepaid months is charged to July expense.', { amount: 8000 });
  const j049 = addJournal(49, '2026-07-31', 'Journal', 'LIF-RENT-AMORT', 'July portion of prepaid rent recognized', [
    { acct: '6110', dr: 8000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1500', dr: 0, cr: 8000 }
  ]);
  addEvent(52, '2026-07-31', 'Accounting', 'Prepaid rent amortized', 'LIF-RENT-AMORT', 'posting', [j049],
    'Rent Expense increases and Prepaid Rent decreases.');

  addDoc('LIF-UTILITY-ACCRUAL', 'expense-accrual', 'Accounting', '2026-07-31', 'Utility expense accrued',
    'July utility service consumed but not yet billed or paid.', { amount: 6000 });
  const j050 = addJournal(50, '2026-07-31', 'Journal', 'LIF-UTILITY-ACCRUAL', 'July utility expense accrued', [
    { acct: '6120', dr: 6000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '2100', dr: 0, cr: 6000 }
  ]);
  addEvent(53, '2026-07-31', 'Accounting', 'Utility expense accrued', 'LIF-UTILITY-ACCRUAL', 'posting', [j050],
    'Utility Expense and Accrued Utilities Payable increase; Bank is unchanged.');

  addDoc('LIF-BANKCHG-07', 'bank-charge', 'Bank', '2026-07-31', 'Monthly bank service charge',
    'Bank service charge auto-posted from the statement.', { bank: 'LIF-BANK-001', amount: 1500 });
  const j051 = addJournal(51, '2026-07-31', 'Bank Payment', 'LIF-BANKCHG-07', 'Monthly bank charge auto-posted', [
    { acct: '6130', dr: 1500, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1010', dr: 0, cr: 1500, party: 'LIF-BANK-001' }
  ]);
  addEvent(54, '2026-07-31', 'Bank', 'Bank charge posted', 'LIF-BANKCHG-07', 'posting', [j051],
    'Bank Charge Expense increases and Bank decreases.');

  addDoc('LIF-BANKINT-07', 'bank-interest', 'Bank', '2026-07-31', 'Bank interest received',
    'Interest credited by the operating bank.', { bank: 'LIF-BANK-001', amount: 2000 });
  const j052 = addJournal(52, '2026-07-31', 'Bank Receipt', 'LIF-BANKINT-07', 'Bank interest income recognized', [
    { acct: '1010', dr: 2000, cr: 0, party: 'LIF-BANK-001' },
    { acct: '4080', dr: 0, cr: 2000 }
  ]);
  addEvent(55, '2026-07-31', 'Bank', 'Bank interest credited', 'LIF-BANKINT-07', 'posting', [j052],
    'Bank and Other Income increase.');

  addDoc('LIF-VATCLOSE-07', 'vat-close', 'VAT', '2026-07-31', 'July VAT net settlement',
    'VAT Output BDT 82,020 less VAT Input BDT 75,750 transferred to Net VAT Payable BDT 6,270.');
  const j053 = addJournal(53, '2026-07-31', 'Journal', 'LIF-VATCLOSE-07', 'July VAT input/output netted', [
    { acct: '2110', dr: 82020, cr: 0 },
    { acct: '1410', dr: 0, cr: 75750 },
    { acct: '2120', dr: 0, cr: 6270 }
  ]);
  addEvent(56, '2026-07-31', 'VAT', 'VAT input and output netted', 'LIF-VATCLOSE-07', 'posting', [j053],
    'VAT Input and Output controls clear; Net VAT Payable becomes BDT 6,270.', 'Configurable accounting policy');

  addDoc('LIF-DEP-07', 'depreciation', 'Fixed Assets', '2026-07-31', 'July depreciation posted',
    'Illustrative one-month depreciation on office equipment.', { amount: 1000 });
  const j054 = addJournal(54, '2026-07-31', 'Journal', 'LIF-DEP-07', 'July office-equipment depreciation', [
    { acct: '6100', dr: 1000, cr: 0, cc: 'LIF-CC-ACC' },
    { acct: '1610', dr: 0, cr: 1000 }
  ]);
  addEvent(57, '2026-07-31', 'Fixed Assets', 'Depreciation posted', 'LIF-DEP-07', 'posting', [j054],
    'Depreciation Expense and Accumulated Depreciation increase.');

  /* Reconcile the lifecycle bank book to a generated, fixed demonstration statement. */
  const statementLines = journals.filter(j => !j.isOpening).flatMap((j, index) => {
    const line = j.lines.find(l => l.acct === '1010');
    if (!line) return [];
    return [{
      id: `LIF-BSL-${String(index + 1).padStart(3, '0')}`, date: j.date,
      bankRef: `DEMO-${j.id}`, description: j.narration,
      inflow: line.dr || 0, outflow: line.cr || 0, journal: j.id
    }];
  });
  const bankStatements = [{
    id: 'LIF-BSTMT-2026-07', bank: 'LIF-BANK-001', period: '2026-07',
    statementDate: '2026-07-31', importedAt: '2026-08-01 09:00',
    openingBalance: 1000000, closingBalance: 726175, lines: statementLines
  }];

  const P = {
    confirmed: 'SOW-confirmed',
    configurable: 'Configurable accounting policy',
    clarification: 'Client clarification required'
  };
  const postingRules = [];
  function rule(category, event, trigger, debitHeads, creditHeads, control, policy) {
    postingRules.push({
      id: `LIF-RULE-${String(postingRules.length + 1).padStart(3, '0')}`,
      category, event, trigger, debitHeads, creditHeads, control, policy: policy || P.confirmed
    });
  }

  rule('Capital & financing', 'Owner capital introduced', 'Approved bank deposit', 'Bank / contributed assets', 'Owner Capital', 'Evidence of source and authorization');
  rule('Capital & financing', 'Owner drawing or dividend', 'Approved distribution', 'Owner Drawings / Retained Earnings', 'Bank', 'Legal and board approval', P.clarification);
  rule('Capital & financing', 'Bank loan received', 'Loan disbursement', 'Bank', 'Bank Loan Payable', 'Facility and covenant approval', P.configurable);
  rule('Capital & financing', 'Loan principal paid', 'Bank settlement', 'Bank Loan Payable', 'Bank', 'Approved repayment schedule', P.configurable);
  rule('Capital & financing', 'Loan interest accrued', 'Period-end accrual', 'Finance Cost', 'Interest Payable', 'Effective-rate policy', P.configurable);
  rule('Sales & AR', 'Quotation or sales order', 'Commercial approval only', 'No GL entry', 'No GL entry', 'Credit and price approval');
  rule('Sales & AR', 'Customer advance received', 'Cleared bank receipt', 'Bank', 'Customer Advance Liability', 'Customer and order allocation', P.configurable);
  rule('Sales & AR', 'Credit invoice issued', 'Approved invoice', 'Accounts Receivable', 'Sales Revenue + VAT Output', 'Price, tax and credit validation');
  rule('Sales & AR', 'Cash invoice issued', 'Invoice and immediate receipt', 'Cash / Bank', 'Sales Revenue + VAT Output', 'Cash control and invoice sequence');
  rule('Sales & AR', 'Physical item fulfilment', 'Approved gate pass / delivery', 'Cost of Goods Sold', 'Inventory', 'Quantity, batch and warehouse control');
  rule('Sales & AR', 'Partial customer receipt', 'Cleared receipt allocated', 'Bank', 'Accounts Receivable', 'Invoice allocation and bank evidence');
  rule('Sales & AR', 'Sales return accepted', 'Credit note approval', 'Sales Return + VAT Output', 'Accounts Receivable / Customer Refund', 'Return inspection and approval');
  rule('Sales & AR', 'Reusable return restocked', 'Warehouse receipt', 'Inventory', 'Cost of Goods Sold', 'Quality acceptance');
  rule('Sales & AR', 'Sales discount after invoice', 'Approved credit note', 'Sales Discount / Revenue Contra', 'Accounts Receivable', 'Reason and approval threshold', P.clarification);
  rule('Sales & AR', 'Customer refund paid', 'Approved refund', 'Customer Advance / Accounts Receivable', 'Bank', 'No open offsetting invoice');
  rule('Sales & AR', 'Bad debt provision', 'Expected-credit-loss assessment', 'Impairment Loss', 'Allowance for Doubtful Accounts', 'Approved methodology', P.clarification);
  rule('Sales & AR', 'Bad debt written off', 'Authorized write-off', 'Allowance / Bad Debt Expense', 'Accounts Receivable', 'Recovery and approval evidence', P.clarification);
  rule('Sales & AR', 'Sales commission accrued', 'Eligible sale and scheme approval', 'Commission Expense', 'Commission Payable', 'Scheme and return adjustment', P.configurable);
  rule('Purchase & AP', 'PR, RFQ or PO approved', 'Procurement workflow', 'No GL entry', 'No GL entry', 'Budget and authority control');
  rule('Purchase & AP', 'Supplier advance paid', 'Approved advance payment', 'Supplier Advance', 'Bank', 'PO and advance authorization', P.configurable);
  rule('Purchase & AP', 'GRN before matched bill', 'Warehouse acceptance', 'No GL entry under scenario policy', 'No GL entry', 'Quantity and quality control', P.configurable);
  rule('Purchase & AP', 'Local vendor bill posted', 'Successful three-way match', 'Inventory / Expense + VAT Input', 'Accounts Payable', 'PO × GRN × invoice match');
  rule('Purchase & AP', 'Vendor bill paid', 'Approved payment run', 'Accounts Payable', 'Bank', 'Due date, approval and allocation');
  rule('Purchase & AP', 'Purchase return', 'Approved debit note and dispatch', 'Accounts Payable / Vendor Receivable', 'Inventory + VAT Input', 'Return and tax evidence', P.configurable);
  rule('Purchase & AP', 'Early-payment discount', 'Payment settlement', 'Accounts Payable', 'Bank + Purchase Discount / Inventory', 'Configured discount policy', P.clarification);
  rule('Import & LC', 'LC application approved', 'Bank/import approval', 'No GL entry', 'No GL entry', 'Documentary LC control', P.configurable);
  rule('Import & LC', 'LC margin placed', 'Bank debit confirmation', 'LC Margin Asset', 'Bank', 'Restricted-fund reconciliation', P.configurable);
  rule('Import & LC', 'LC opening charge', 'Bank advice', 'LC Charge Expense / Landed Cost', 'Bank', 'Capitalization policy', P.clarification);
  rule('Import & LC', 'Shipping documents accepted', 'Compliant documents', 'Goods in Transit', 'LC / Import Payable', 'PI, invoice and transport documents', P.configurable);
  rule('Import & LC', 'Customs duty paid', 'Bill of entry assessment', 'Goods in Transit / Landed Cost', 'Bank / Customs Payable', 'HS-code assessment', P.clarification);
  rule('Import & LC', 'Recoverable import VAT paid', 'Customs assessment', 'VAT Input', 'Bank / Customs Payable', 'Eligibility and documentation', P.clarification);
  rule('Import & LC', 'Clearing and freight billed', 'Approved agent bill', 'Goods in Transit + VAT Input', 'Accounts Payable', 'Direct-cost test', P.configurable);
  rule('Import & LC', 'Imported goods received', 'Landed-cost GRN', 'Inventory', 'Goods in Transit', 'Quantity and landed-cost allocation', P.configurable);
  rule('Import & LC', 'Foreign payable revalued', 'Period/settlement exchange rate', 'FX Loss or LC Payable', 'LC Payable or FX Gain', 'Approved exchange-rate source', P.clarification);
  rule('Import & LC', 'LC settled', 'Bank settlement advice', 'LC / Import Payable', 'LC Margin + Bank', 'Bank, margin and payable reconciliation', P.configurable);
  rule('Inventory', 'Warehouse transfer', 'Approved transfer', 'Receiving Inventory Location', 'Issuing Inventory Location', 'No company-wide value change', P.configurable);
  rule('Inventory', 'Stock shortage', 'Approved physical count', 'Inventory Loss Expense', 'Inventory', 'Count and investigation approval');
  rule('Inventory', 'Stock surplus', 'Approved physical count', 'Inventory', 'Inventory Gain', 'Count and investigation approval', P.configurable);
  rule('Inventory', 'Damage or expiry write-off', 'Approved adjustment', 'Inventory Write-off Expense', 'Inventory', 'Batch, expiry and authorization');
  rule('Cash & bank', 'Bank-to-cash transfer', 'Contra voucher', 'Petty Cash', 'Bank', 'Both books must reconcile');
  rule('Cash & bank', 'Petty-cash expense', 'Approved vouchers', 'Relevant Expense Heads', 'Petty Cash', 'Voucher and custodian control');
  rule('Cash & bank', 'Petty-cash shortage', 'Approved count adjustment', 'Cash Shortage Expense', 'Petty Cash', 'Finance Head approval');
  rule('Cash & bank', 'Petty-cash overage', 'Approved count adjustment', 'Petty Cash', 'Cash Overage Income', 'Finance Head approval', P.configurable);
  rule('Cash & bank', 'Petty cash replenished', 'Approved imprest statement', 'Petty Cash', 'Bank', 'Voucher total and count reconciliation');
  rule('Cash & bank', 'Bank charge', 'Imported statement line', 'Bank Charge Expense', 'Bank', 'Auto-post rule and reconciliation');
  rule('Cash & bank', 'Bank interest received', 'Imported statement line', 'Bank', 'Interest Income', 'Tax and certificate treatment', P.configurable);
  rule('Cash & bank', 'Unpresented cheque identified', 'Bank reconciliation', 'No new GL entry initially', 'No new GL entry initially', 'Reconciliation timing item', P.configurable);
  rule('Payroll & HR', 'Payroll approved', 'Approved HRM payroll run', 'Salary + PF + Gratuity Expenses', 'Salary + PF + Tax + Gratuity Payables', 'HRM calculation and Finance approval');
  rule('Payroll & HR', 'Net salary paid', 'Approved bank batch', 'Salary Payable', 'Bank', 'Employee allocation and bank evidence');
  rule('Payroll & HR', 'Employee advance paid', 'Approved request', 'Employee Advance', 'Bank', 'Recovery schedule', P.configurable);
  rule('Payroll & HR', 'Employee advance recovered', 'Payroll deduction', 'Salary Payable', 'Employee Advance', 'Employee-wise reconciliation', P.configurable);
  rule('Payroll & HR', 'PF or tax remitted', 'Statutory payment', 'PF / Tax Payable', 'Bank', 'Return and payment evidence', P.configurable);
  rule('Payroll & HR', 'Final settlement accrued', 'Approved separation calculation', 'Settlement Expenses', 'Employee Settlement Payable', 'HR and Finance approval', P.configurable);
  rule('Expenses & assets', 'Fixed asset purchased', 'Approved invoice/payment', 'Fixed Asset + VAT Input', 'AP / Bank', 'Capitalization threshold', P.configurable);
  rule('Expenses & assets', 'Depreciation posted', 'Period-end depreciation run', 'Depreciation Expense', 'Accumulated Depreciation', 'Useful life and method', P.configurable);
  rule('Expenses & assets', 'Asset disposed', 'Approved disposal', 'Bank / Receivable + Accumulated Depreciation + Loss', 'Asset Cost + Gain', 'Disposal approval and tax', P.configurable);
  rule('Expenses & assets', 'Expense prepaid', 'Payment before consumption', 'Prepaid Expense', 'Bank / AP', 'Service-period evidence');
  rule('Expenses & assets', 'Prepayment amortized', 'Period-end schedule', 'Expense', 'Prepaid Expense', 'Amortization schedule');
  rule('Expenses & assets', 'Expense accrued', 'Service received, bill pending', 'Expense', 'Accrued Expense Payable', 'Estimate and reversal control');
  rule('Expenses & assets', 'Accrual reversed', 'Next-period reversal', 'Accrued Expense Payable', 'Expense', 'Link to original accrual');
  rule('VAT & close', 'VAT input/output netted', 'Approved VAT close', 'VAT Output', 'VAT Input + Net VAT Payable', 'VAT register reconciliation', P.configurable);
  rule('VAT & close', 'VAT paid', 'Treasury payment', 'Net VAT Payable', 'Bank', 'Return and payment reference', P.configurable);
  rule('VAT & close', 'Withholding tax deducted', 'Applicable payment', 'AP / Expense', 'Withholding Tax Payable', 'Rate and eligibility', P.clarification);
  rule('VAT & close', 'Withholding tax remitted', 'Treasury payment', 'Withholding Tax Payable', 'Bank', 'Challan and return reference', P.configurable);
  rule('VAT & close', 'Period locked', 'All reconciliation gates pass', 'No GL entry', 'No GL entry', 'Immutable close control');

  g.PetraLifecycleData = {
    company, periods, accounts, costCenters, territories,
    customers, vendors, products, banks, bankStatements, employees,
    vatConfig, sourceDocs, journals, budgets: [], events, postingRules
  };
})(typeof window !== 'undefined' ? window : globalThis);
