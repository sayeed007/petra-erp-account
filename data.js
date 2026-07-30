/* Petra Accounting Prototype — seed dataset (May 2026, reconciled month)
   Source of truth for figures: learning/03-one-month-dummy-data-model.md
   Attaches PetraData to globalThis (browser <script> and Node import both work). */
(function (g) {
  'use strict';

  const company = {
    name: 'Petra Products',
    address: 'House No#90, Main Road, Nolvog, Nishat Nagar, Turag, Dhaka',
    currency: 'BDT',
    vatRegNo: 'BIN-000123456-0101'
  };

  const periods = [
    { id: '2026-05', label: 'May 2026', start: '2026-05-01', end: '2026-05-31', status: 'closed' },
    { id: '2026-06', label: 'Jun 2026', start: '2026-06-01', end: '2026-06-30', status: 'open' }
  ];

  /* type: asset|liability|equity|revenue|contra|expense
     pnl: revenue|salesReturn|cogs|opex (only for P&L accounts)
     subledger: customer|vendor|bank|employee (control accounts)
     cash: true => cash/bank for Cash Flow */
  const accounts = [
    { code: '1010', name: 'City Bank - Operating Account', type: 'asset', group: 'Bank Accounts', normal: 'dr', subledger: 'bank', cash: true },
    { code: '1020', name: 'Cash in Hand - HO', type: 'asset', group: 'Cash-in-hand', normal: 'dr', subledger: 'bank', cash: true },
    { code: '1100', name: 'Accounts Receivable - Trade', type: 'asset', group: 'Sundry Debtors', normal: 'dr', subledger: 'customer' },
    { code: '1200', name: 'Inventory Asset - Stationery FG', type: 'asset', group: 'Current Assets', normal: 'dr', inventory: 'PROD-STN-PEN' },
    { code: '1210', name: 'Inventory Asset - Food FG', type: 'asset', group: 'Current Assets', normal: 'dr', inventory: 'PROD-FOOD-BIS' },
    { code: '1410', name: 'VAT Input Receivable', type: 'asset', group: 'VAT Current Account', normal: 'dr' },
    { code: '2000', name: 'Accounts Payable - Vendors', type: 'liability', group: 'Sundry Creditors', normal: 'cr', subledger: 'vendor' },
    { code: '2110', name: 'VAT Output Payable', type: 'liability', group: 'VAT Current Account', normal: 'cr' },
    { code: '2120', name: 'Net VAT Payable', type: 'liability', group: 'Current Liabilities', normal: 'cr' },
    { code: '2210', name: 'Salary Payable', type: 'liability', group: 'Liabilities For Expenses', normal: 'cr', subledger: 'employee' },
    { code: '2220', name: 'Provident Fund Payable', type: 'liability', group: 'Provident Fund', normal: 'cr' },
    { code: '2230', name: 'Income Tax Employees Payable', type: 'liability', group: 'Income Tax - Employees', normal: 'cr' },
    { code: '2240', name: 'Gratuity Payable', type: 'liability', group: 'Liabilities For Expenses', normal: 'cr' },
    { code: '3000', name: 'Owner Capital / Opening Equity', type: 'equity', group: 'Capital Account', normal: 'cr' },
    { code: '4010', name: 'Sales Revenue - Stationery', type: 'revenue', group: 'Sales Accounts', normal: 'cr', pnl: 'revenue' },
    { code: '4020', name: 'Sales Revenue - Food', type: 'revenue', group: 'Sales Accounts', normal: 'cr', pnl: 'revenue' },
    { code: '4090', name: 'Sales Return', type: 'contra', group: 'Sales Return', normal: 'dr', pnl: 'salesReturn' },
    { code: '5010', name: 'COGS - Stationery', type: 'expense', group: 'Direct Expenses', normal: 'dr', pnl: 'cogs' },
    { code: '5020', name: 'COGS - Food', type: 'expense', group: 'Direct Expenses', normal: 'dr', pnl: 'cogs' },
    { code: '6010', name: 'Salary & Wages Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6020', name: 'PF Employer Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6030', name: 'Gratuity Expense', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' },
    { code: '6040', name: 'Bank Charge Expense', type: 'expense', group: 'Bank Charges', normal: 'dr', pnl: 'opex' },
    { code: '6050', name: 'Damage Product - Food', type: 'expense', group: 'Indirect Expenses', normal: 'dr', pnl: 'opex' }
  ];

  const costCenters = [
    { id: 'CC-ACC', name: 'Accounts Department', type: 'dept' },
    { id: 'CC-SALES-RTL', name: 'Retail Sales Team', type: 'dept' },
    { id: 'CC-WH-DHK', name: 'Dhaka Warehouse', type: 'warehouse' },
    { id: 'CC-HR', name: 'HR & Admin', type: 'dept' }
  ];

  const territories = [
    { id: 'TERR-DHK-NORTH', name: 'Dhaka North Territory' },
    { id: 'TERR-COMILLA', name: 'Comilla Territory' }
  ];

  const customers = [
    { id: 'CUST-001', name: 'Rahim Distributor House', territory: 'TERR-DHK-NORTH', creditLimit: 200000, terms: 'Net 30', segment: 'Stationery' },
    { id: 'CUST-002', name: 'Mishu Enterprise', territory: 'TERR-COMILLA', creditLimit: 150000, terms: 'Net 30', segment: 'Food' }
  ];

  const vendors = [
    { id: 'VEND-001', name: 'Paper World Supplies', terms: 'Net 30', category: 'Stationery raw/FG' }
  ];

  const products = [
    { id: 'PROD-STN-PEN', name: 'Petra Classic Pen', category: 'Stationery', price: 100, cost: 60, openQty: 5000, openValue: 300000, vatRate: 15, account: '1200' },
    { id: 'PROD-FOOD-BIS', name: 'Petra Food Biscuit Carton', category: 'Food', price: 160, cost: 100, openQty: 2000, openValue: 200000, vatRate: 15, account: '1210' }
  ];

  const banks = [
    { id: 'BANK-CBL-001', name: 'City Bank - Operating Account', account: '1010', kind: 'bank', opening: 500000, accountNo: 'CBL-1254907434001' },
    { id: 'CASH-HO', name: 'Cash in Hand - HO', account: '1020', kind: 'cash', opening: 50000 }
  ];

  /* Imported bank statement used to prove reconciliation rather than assuming it.
     Each statement line links to the journal that created the book movement. */
  const bankStatements = [
    {
      id: 'BSTMT-CBL-2026-05', bank: 'BANK-CBL-001', period: '2026-05',
      statementDate: '2026-05-31', importedAt: '2026-06-01 09:15',
      openingBalance: 500000, closingBalance: 490800,
      lines: [
        { id: 'BSL-001', date: '2026-05-05', bankRef: 'CBL-TRX-0505-1842', description: 'Rahim customer deposit', inflow: 80000, outflow: 0, journal: 'JE-003' },
        { id: 'BSL-002', date: '2026-05-09', bankRef: 'CBL-TRX-0509-0731', description: 'Paper World vendor payment', inflow: 0, outflow: 70000, journal: 'JE-005' },
        { id: 'BSL-003', date: '2026-05-11', bankRef: 'CBL-TRX-0511-2210', description: 'Mishu customer deposit', inflow: 92000, outflow: 0, journal: 'JE-008' },
        { id: 'BSL-004', date: '2026-05-25', bankRef: 'CBL-TRX-0525-9914', description: 'Salary batch payment', inflow: 0, outflow: 110000, journal: 'JE-013' },
        { id: 'BSL-005', date: '2026-05-31', bankRef: 'CBL-CHG-0531', description: 'Monthly bank service charge', inflow: 0, outflow: 1200, journal: 'JE-014' }
      ]
    }
  ];

  const employees = [
    { id: 'EMP-001', name: 'Nusrat Jahan', designation: 'Accounts Officer', costCenter: 'CC-ACC', gross: 40000, pfEmployee: 2000, tax: 1500, net: 36500, pfEmployer: 2000, gratuity: 1000 },
    { id: 'EMP-002', name: 'Arif Hossain', designation: 'Sales Executive', costCenter: 'CC-SALES-RTL', gross: 45000, pfEmployee: 2250, tax: 1500, net: 41250, pfEmployer: 2250, gratuity: 1125 },
    { id: 'EMP-003', name: 'Salma Akter', designation: 'Warehouse Keeper', costCenter: 'CC-WH-DHK', gross: 35000, pfEmployee: 1750, tax: 1000, net: 32250, pfEmployer: 1750, gratuity: 875 }
  ];

  const vatConfig = [
    { category: 'Stationery', txnType: 'Sales', rate: 15 },
    { category: 'Stationery', txnType: 'Purchase', rate: 15 },
    { category: 'Food', txnType: 'Sales', rate: 15 },
    { category: 'Food', txnType: 'Purchase', rate: 15 }
  ];

  /* ---- Source documents. `links` = lineage graph edges. `journals` = generated JEs. ---- */
  const sourceDocs = [
    {
      id: 'OPEN-2026-05', type: 'opening', module: 'Accounting', date: '2026-05-01',
      title: 'Opening balances as at 01-May-2026',
      description: 'Opening bank, cash, and finished-goods inventory carried into May 2026.',
      journals: ['JE-000'], links: []
    },
    {
      id: 'DEM-001', type: 'demand', module: 'Sales', date: '2026-05-01',
      title: 'Sales demand — Rahim Distributor House',
      description: 'Normal Field Force demand: 1,000 Petra Classic Pens. Credit invoice within limit; mandatory deposit evidence attached for Accounts verification.',
      party: 'CUST-001', territory: 'TERR-DHK-NORTH',
      items: [{ product: 'PROD-STN-PEN', qty: 1000, price: 100 }],
      depositSlip: {
        id: 'DSLIP-001', bank: 'BANK-CBL-001', amount: 80000,
        uploadedAt: '2026-05-01 10:02', uploadedBy: 'mso_dhk_01',
        status: 'Verified', verifiedBy: 'accounts1', verifiedAt: '2026-05-01 15:02'
      },
      approvals: [
        { role: 'Sales Coordinator', user: 'coordinator1', action: 'Approved', at: '2026-05-01 11:20' },
        { role: 'Accounts', user: 'accounts1', action: 'Approved (credit limit OK, VAT config OK)', at: '2026-05-01 15:05' },
        { role: 'Warehouse', user: 'wh_dhk', action: 'Stock reserved', at: '2026-05-01 16:40' }
      ],
      journals: [], links: ['GP-001', 'INV-001']
    },
    {
      id: 'GP-001', type: 'gatepass', module: 'Inventory', date: '2026-05-02',
      title: 'Gate pass — delivery of 1,000 pens',
      description: 'Stock issue from Dhaka Warehouse against DEM-001. Triggers COGS posting.',
      party: 'CUST-001', costCenter: 'CC-WH-DHK',
      items: [{ product: 'PROD-STN-PEN', qty: 1000, cost: 60 }],
      journals: ['JE-002'], links: ['DEM-001', 'INV-001']
    },
    {
      id: 'INV-001', type: 'invoice', module: 'Sales', date: '2026-05-02',
      title: 'Sales invoice — Rahim Distributor House',
      description: 'Stationery credit sale: 1,000 pens @ 100. VAT 15%.',
      party: 'CUST-001', territory: 'TERR-DHK-NORTH', costCenter: 'CC-SALES-RTL',
      items: [{ product: 'PROD-STN-PEN', qty: 1000, price: 100 }],
      subtotal: 100000, vat: 15000, gross: 115000, dueDate: '2026-06-01',
      vatType: 'output',
      journals: ['JE-001', 'JE-002'], links: ['DEM-001', 'GP-001', 'RCPT-001', 'CN-001']
    },
    {
      id: 'RCPT-001', type: 'receipt', module: 'AR', date: '2026-05-05',
      title: 'Customer receipt — Rahim (partial)',
      description: 'Bank transfer received against INV-001. Releases credit limit.',
      party: 'CUST-001', bank: 'BANK-CBL-001', amount: 80000,
      allocations: [{ doc: 'INV-001', amount: 80000 }],
      journals: ['JE-003'], links: ['INV-001']
    },
    {
      id: 'PO-001', type: 'po', module: 'Purchase', date: '2026-05-04',
      title: 'Purchase order — Paper World Supplies',
      description: '2,000 Petra Classic Pens @ 55 + VAT. Credit PO, Net 30.',
      party: 'VEND-001',
      items: [{ product: 'PROD-STN-PEN', qty: 2000, price: 55 }],
      subtotal: 110000, vat: 16500, gross: 126500,
      journals: [], links: ['GRN-001', 'BILL-001']
    },
    {
      id: 'GRN-001', type: 'grn', module: 'Purchase', date: '2026-05-06',
      title: 'Goods receipt note — 2,000 pens',
      description: 'Received into Dhaka Warehouse against PO-001. Accepted 2,000 / rejected 0.',
      party: 'VEND-001', costCenter: 'CC-WH-DHK',
      items: [{ product: 'PROD-STN-PEN', qtyReceived: 2000, qtyAccepted: 2000, qtyRejected: 0 }],
      journals: [], links: ['PO-001', 'BILL-001']
    },
    {
      id: 'BILL-001', type: 'bill', module: 'Purchase', date: '2026-05-07',
      title: 'Vendor bill — Paper World Supplies',
      description: 'Posted after three-way match (PO-001 / GRN-001 / bill).',
      party: 'VEND-001',
      items: [{ product: 'PROD-STN-PEN', qty: 2000, price: 55 }],
      subtotal: 110000, vat: 16500, gross: 126500, dueDate: '2026-06-06',
      vatType: 'input',
      threeWayMatch: {
        status: 'Matched',
        po: { doc: 'PO-001', qty: 2000, amount: 110000 },
        grn: { doc: 'GRN-001', qty: 2000 },
        bill: { qty: 2000, amount: 110000 }
      },
      paymentSchedule: {
        plannedDate: '2026-06-06', plannedAmount: 56500,
        status: 'Scheduled', approvalStatus: 'Pending Finance approval'
      },
      journals: ['JE-004'], links: ['PO-001', 'GRN-001', 'APPAY-001']
    },
    {
      id: 'APPAY-001', type: 'ap-payment', module: 'AP', date: '2026-05-09',
      title: 'Vendor payment — Paper World Supplies (partial)',
      description: 'Bank payment against BILL-001. Approved per payment schedule.',
      party: 'VEND-001', bank: 'BANK-CBL-001', amount: 70000,
      allocations: [{ doc: 'BILL-001', amount: 70000 }],
      approvals: [
        { role: 'Accounts Payable', user: 'ap_officer1', action: 'Payment proposed', at: '2026-05-08 14:10' },
        { role: 'Finance Head', user: 'fin_head', action: 'Approved partial payment', at: '2026-05-09 09:20' }
      ],
      journals: ['JE-005'], links: ['BILL-001']
    },
    {
      id: 'DEM-002', type: 'demand', module: 'Sales', date: '2026-05-09',
      title: 'Sales demand — Mishu Enterprise',
      description: 'Normal sales demand: 500 biscuit cartons. Advance deposit slip attached.',
      party: 'CUST-002', territory: 'TERR-COMILLA',
      items: [{ product: 'PROD-FOOD-BIS', qty: 500, price: 160 }],
      depositSlip: {
        id: 'DSLIP-002', bank: 'BANK-CBL-001', amount: 92000,
        uploadedAt: '2026-05-09 09:32', uploadedBy: 'mso_comilla_02',
        status: 'Verified', verifiedBy: 'accounts1', verifiedAt: '2026-05-09 12:25'
      },
      approvals: [
        { role: 'Sales Coordinator', user: 'coordinator1', action: 'Approved', at: '2026-05-09 10:10' },
        { role: 'Accounts', user: 'accounts1', action: 'Approved (deposit slip verified)', at: '2026-05-09 12:30' },
        { role: 'Warehouse', user: 'wh_dhk', action: 'Stock reserved', at: '2026-05-09 14:00' }
      ],
      journals: [], links: ['GP-002', 'INV-002']
    },
    {
      id: 'GP-002', type: 'gatepass', module: 'Inventory', date: '2026-05-10',
      title: 'Gate pass — delivery of 500 cartons',
      description: 'Stock issue from Dhaka Warehouse against DEM-002.',
      party: 'CUST-002', costCenter: 'CC-WH-DHK',
      items: [{ product: 'PROD-FOOD-BIS', qty: 500, cost: 100 }],
      journals: ['JE-007'], links: ['DEM-002', 'INV-002']
    },
    {
      id: 'INV-002', type: 'invoice', module: 'Sales', date: '2026-05-10',
      title: 'Sales invoice — Mishu Enterprise',
      description: 'Food sale: 500 cartons @ 160. VAT 15%.',
      party: 'CUST-002', territory: 'TERR-COMILLA', costCenter: 'CC-SALES-RTL',
      items: [{ product: 'PROD-FOOD-BIS', qty: 500, price: 160 }],
      subtotal: 80000, vat: 12000, gross: 92000, dueDate: '2026-06-09',
      vatType: 'output',
      journals: ['JE-006', 'JE-007'], links: ['DEM-002', 'GP-002', 'RCPT-002']
    },
    {
      id: 'RCPT-002', type: 'receipt', module: 'AR', date: '2026-05-11',
      title: 'Customer receipt — Mishu (full settlement)',
      description: 'Bank transfer received against INV-002.',
      party: 'CUST-002', bank: 'BANK-CBL-001', amount: 92000,
      allocations: [{ doc: 'INV-002', amount: 92000 }],
      journals: ['JE-008'], links: ['INV-002']
    },
    {
      id: 'RET-001', type: 'return', module: 'Sales', date: '2026-05-13',
      title: 'Sales return request — 100 pens',
      description: 'Return of 100 reusable pens from INV-001. Approved; goods received back.',
      party: 'CUST-001',
      items: [{ product: 'PROD-STN-PEN', qty: 100, price: 100, cost: 60 }],
      journals: [], links: ['INV-001', 'CN-001']
    },
    {
      id: 'CN-001', type: 'credit-note', module: 'AR', date: '2026-05-14',
      title: 'Credit note — Rahim Distributor House',
      description: 'Credit note for 100 returned pens: 10,000 + VAT reversal 1,500. Stock restored.',
      party: 'CUST-001',
      items: [{ product: 'PROD-STN-PEN', qty: 100, price: 100, cost: 60 }],
      subtotal: 10000, vat: 1500, gross: 11500,
      vatType: 'output-reversal',
      allocations: [{ doc: 'INV-001', amount: 11500 }],
      journals: ['JE-009', 'JE-010'], links: ['RET-001', 'INV-001']
    },
    {
      id: 'ADJ-001', type: 'adjustment', module: 'Inventory', date: '2026-05-15',
      title: 'Inventory adjustment — food damage write-off',
      description: '50 damaged biscuit cartons written off after approval.',
      costCenter: 'CC-WH-DHK',
      items: [{ product: 'PROD-FOOD-BIS', qty: 50, cost: 100 }],
      approvals: [{ role: 'Warehouse Manager', user: 'wh_mgr', action: 'Approved write-off', at: '2026-05-15 10:00' }],
      journals: ['JE-011'], links: []
    },
    {
      id: 'PAYRUN-2026-05', type: 'payroll-run', module: 'HRM', date: '2026-05-18',
      title: 'Payroll run — May 2026',
      description: 'Monthly payroll approved by Finance. Gross 120,000; net payable 110,000.',
      slips: [
        { employee: 'EMP-001', gross: 40000, pfEmployee: 2000, tax: 1500, net: 36500, pfEmployer: 2000, gratuity: 1000 },
        { employee: 'EMP-002', gross: 45000, pfEmployee: 2250, tax: 1500, net: 41250, pfEmployer: 2250, gratuity: 1125 },
        { employee: 'EMP-003', gross: 35000, pfEmployee: 1750, tax: 1000, net: 32250, pfEmployer: 1750, gratuity: 875 }
      ],
      approvals: [{ role: 'Finance', user: 'fin_head', action: 'Payroll approved', at: '2026-05-18 17:00' }],
      journals: ['JE-012'], links: ['SALPAY-2026-05']
    },
    {
      id: 'SALPAY-2026-05', type: 'salary-payment', module: 'HRM', date: '2026-05-25',
      title: 'Salary disbursement — May 2026',
      description: 'Net salaries 110,000 disbursed from City Bank.',
      bank: 'BANK-CBL-001', amount: 110000,
      journals: ['JE-013'], links: ['PAYRUN-2026-05']
    },
    {
      id: 'BANKCHG-001', type: 'bank-charge', module: 'Bank', date: '2026-05-31',
      title: 'Bank service charge — May 2026',
      description: 'Monthly service charge auto-posted from City Bank.',
      bank: 'BANK-CBL-001', amount: 1200,
      journals: ['JE-014'], links: []
    },
    {
      id: 'VATCLOSE-2026-05', type: 'vat-close', module: 'VAT', date: '2026-05-31',
      title: 'VAT close — May 2026',
      description: 'Output VAT 25,500 less input VAT 16,500 closed to Net VAT Payable 9,000.',
      journals: ['JE-015'], links: ['INV-001', 'INV-002', 'CN-001', 'BILL-001']
    }
  ];

  /* ---- Journals. Every journal balances; every line points at a COA account. ---- */
  const journals = [
    {
      id: 'JE-000', date: '2026-05-01', period: '2026-05', isOpening: true,
      vtype: 'Journal', vno: 'JV/26-27/00001', ref: 'OPEN-2026-05',
      narration: 'Opening balances brought forward as at 01-May-2026',
      postedBy: 'system', postedAt: '2026-05-01 09:00', status: 'posted',
      lines: [
        { acct: '1010', dr: 500000, cr: 0, party: 'BANK-CBL-001' },
        { acct: '1020', dr: 50000, cr: 0, party: 'CASH-HO' },
        { acct: '1200', dr: 300000, cr: 0 },
        { acct: '1210', dr: 200000, cr: 0 },
        { acct: '3000', dr: 0, cr: 1050000 }
      ]
    },
    {
      id: 'JE-001', date: '2026-05-02', period: '2026-05',
      vtype: 'Sales', vno: 'PPT26005001', ref: 'INV-001',
      narration: 'Stationery credit sale to Rahim Distributor House — 1,000 pens @ 100 + VAT 15%',
      postedBy: 'system', postedAt: '2026-05-02 12:00', status: 'posted',
      lines: [
        { acct: '1100', dr: 115000, cr: 0, party: 'CUST-001', cc: 'CC-SALES-RTL', terr: 'TERR-DHK-NORTH' },
        { acct: '4010', dr: 0, cr: 100000, cc: 'CC-SALES-RTL', terr: 'TERR-DHK-NORTH' },
        { acct: '2110', dr: 0, cr: 15000 }
      ]
    },
    {
      id: 'JE-002', date: '2026-05-02', period: '2026-05',
      vtype: 'Journal', vno: 'JV/26-27/00002', ref: 'INV-001',
      narration: 'COGS on INV-001 delivery (GP-001): 1,000 pens @ cost 60',
      postedBy: 'system', postedAt: '2026-05-02 12:00', status: 'posted',
      lines: [
        { acct: '5010', dr: 60000, cr: 0, cc: 'CC-WH-DHK' },
        { acct: '1200', dr: 0, cr: 60000 }
      ]
    },
    {
      id: 'JE-003', date: '2026-05-05', period: '2026-05',
      vtype: 'Bank Receipt', vno: 'BRV/26-27/00001', ref: 'RCPT-001',
      narration: 'Bank receipt from Rahim Distributor House against INV-001',
      postedBy: 'accounts1', postedAt: '2026-05-05 14:30', status: 'posted',
      lines: [
        { acct: '1010', dr: 80000, cr: 0, party: 'BANK-CBL-001' },
        { acct: '1100', dr: 0, cr: 80000, party: 'CUST-001' }
      ]
    },
    {
      id: 'JE-004', date: '2026-05-07', period: '2026-05',
      vtype: 'Purchase', vno: 'PV/26-27/00001', ref: 'BILL-001',
      narration: 'Vendor bill Paper World Supplies — 2,000 pens @ 55 + VAT (three-way matched)',
      postedBy: 'accounts1', postedAt: '2026-05-07 16:00', status: 'posted',
      lines: [
        { acct: '1200', dr: 110000, cr: 0, cc: 'CC-WH-DHK' },
        { acct: '1410', dr: 16500, cr: 0 },
        { acct: '2000', dr: 0, cr: 126500, party: 'VEND-001' }
      ]
    },
    {
      id: 'JE-005', date: '2026-05-09', period: '2026-05',
      vtype: 'Bank Payment', vno: 'BPV/26-27/00001', ref: 'APPAY-001',
      narration: 'Part payment to Paper World Supplies against BILL-001',
      postedBy: 'accounts1', postedAt: '2026-05-09 11:00', status: 'posted',
      lines: [
        { acct: '2000', dr: 70000, cr: 0, party: 'VEND-001' },
        { acct: '1010', dr: 0, cr: 70000, party: 'BANK-CBL-001' }
      ]
    },
    {
      id: 'JE-006', date: '2026-05-10', period: '2026-05',
      vtype: 'Sales', vno: 'PPT26005002', ref: 'INV-002',
      narration: 'Food sale to Mishu Enterprise — 500 cartons @ 160 + VAT 15%',
      postedBy: 'system', postedAt: '2026-05-10 12:30', status: 'posted',
      lines: [
        { acct: '1100', dr: 92000, cr: 0, party: 'CUST-002', cc: 'CC-SALES-RTL', terr: 'TERR-COMILLA' },
        { acct: '4020', dr: 0, cr: 80000, cc: 'CC-SALES-RTL', terr: 'TERR-COMILLA' },
        { acct: '2110', dr: 0, cr: 12000 }
      ]
    },
    {
      id: 'JE-007', date: '2026-05-10', period: '2026-05',
      vtype: 'Journal', vno: 'JV/26-27/00003', ref: 'INV-002',
      narration: 'COGS on INV-002 delivery (GP-002): 500 cartons @ cost 100',
      postedBy: 'system', postedAt: '2026-05-10 12:30', status: 'posted',
      lines: [
        { acct: '5020', dr: 50000, cr: 0, cc: 'CC-WH-DHK' },
        { acct: '1210', dr: 0, cr: 50000 }
      ]
    },
    {
      id: 'JE-008', date: '2026-05-11', period: '2026-05',
      vtype: 'Bank Receipt', vno: 'BRV/26-27/00002', ref: 'RCPT-002',
      narration: 'Bank receipt from Mishu Enterprise settling INV-002 in full',
      postedBy: 'accounts1', postedAt: '2026-05-11 15:10', status: 'posted',
      lines: [
        { acct: '1010', dr: 92000, cr: 0, party: 'BANK-CBL-001' },
        { acct: '1100', dr: 0, cr: 92000, party: 'CUST-002' }
      ]
    },
    {
      id: 'JE-009', date: '2026-05-14', period: '2026-05',
      vtype: 'Credit Note', vno: 'CN/26-27/00001', ref: 'CN-001',
      narration: 'Credit note to Rahim — return of 100 pens from INV-001 with VAT reversal',
      postedBy: 'accounts1', postedAt: '2026-05-14 10:45', status: 'posted',
      lines: [
        { acct: '4090', dr: 10000, cr: 0, cc: 'CC-SALES-RTL', terr: 'TERR-DHK-NORTH' },
        { acct: '2110', dr: 1500, cr: 0 },
        { acct: '1100', dr: 0, cr: 11500, party: 'CUST-001' }
      ]
    },
    {
      id: 'JE-010', date: '2026-05-14', period: '2026-05',
      vtype: 'Journal', vno: 'JV/26-27/00004', ref: 'CN-001',
      narration: 'Restock of 100 reusable pens returned on CN-001; COGS reversal @ 60',
      postedBy: 'system', postedAt: '2026-05-14 10:45', status: 'posted',
      lines: [
        { acct: '1200', dr: 6000, cr: 0 },
        { acct: '5010', dr: 0, cr: 6000, cc: 'CC-WH-DHK' }
      ]
    },
    {
      id: 'JE-011', date: '2026-05-15', period: '2026-05',
      vtype: 'Journal', vno: 'JV/26-27/00005', ref: 'ADJ-001',
      narration: 'Write-off of 50 damaged food cartons per approved adjustment ADJ-001',
      postedBy: 'accounts1', postedAt: '2026-05-15 11:30', status: 'posted',
      lines: [
        { acct: '6050', dr: 5000, cr: 0, cc: 'CC-WH-DHK' },
        { acct: '1210', dr: 0, cr: 5000 }
      ]
    },
    {
      id: 'JE-012', date: '2026-05-18', period: '2026-05',
      vtype: 'Payroll', vno: 'PRV/26-27/00001', ref: 'PAYRUN-2026-05',
      narration: 'May 2026 payroll approval — salary, employer PF, gratuity and statutory liabilities',
      postedBy: 'fin_head', postedAt: '2026-05-18 17:05', status: 'posted',
      lines: [
        { acct: '6010', dr: 120000, cr: 0, cc: 'CC-HR' },
        { acct: '6020', dr: 6000, cr: 0, cc: 'CC-HR' },
        { acct: '6030', dr: 3000, cr: 0, cc: 'CC-HR' },
        { acct: '2210', dr: 0, cr: 110000 },
        { acct: '2220', dr: 0, cr: 12000 },
        { acct: '2230', dr: 0, cr: 4000 },
        { acct: '2240', dr: 0, cr: 3000 }
      ]
    },
    {
      id: 'JE-013', date: '2026-05-25', period: '2026-05',
      vtype: 'Bank Payment', vno: 'BPV/26-27/00002', ref: 'SALPAY-2026-05',
      narration: 'Net salary disbursement for May 2026',
      postedBy: 'accounts1', postedAt: '2026-05-25 12:00', status: 'posted',
      lines: [
        { acct: '2210', dr: 110000, cr: 0 },
        { acct: '1010', dr: 0, cr: 110000, party: 'BANK-CBL-001' }
      ]
    },
    {
      id: 'JE-014', date: '2026-05-31', period: '2026-05',
      vtype: 'Bank Payment', vno: 'BPV/26-27/00003', ref: 'BANKCHG-001',
      narration: 'City Bank monthly service charge (auto-posted)',
      postedBy: 'system', postedAt: '2026-05-31 18:00', status: 'posted',
      lines: [
        { acct: '6040', dr: 1200, cr: 0, cc: 'CC-ACC' },
        { acct: '1010', dr: 0, cr: 1200, party: 'BANK-CBL-001' }
      ]
    },
    {
      id: 'JE-015', date: '2026-05-31', period: '2026-05',
      vtype: 'Journal', vno: 'JV/26-27/00006', ref: 'VATCLOSE-2026-05',
      narration: 'VAT close May 2026: output 25,500 less input 16,500 = net payable 9,000',
      postedBy: 'accounts1', postedAt: '2026-05-31 19:00', status: 'posted',
      lines: [
        { acct: '2110', dr: 25500, cr: 0 },
        { acct: '1410', dr: 0, cr: 16500 },
        { acct: '2120', dr: 0, cr: 9000 }
      ]
    }
  ];

  /* ---- Planning versions (Original / Revised / Forecast), May 2026 ---- */
  const budgets = [
    {
      version: 'Original', period: '2026-05',
      lines: [
        { acct: '4010', amount: 120000 },
        { acct: '4020', amount: 90000 },
        { acct: '5010', amount: 65000 },
        { acct: '5020', amount: 55000 },
        { acct: '6010', cc: 'CC-HR', amount: 125000 },
        { acct: '6020', cc: 'CC-HR', amount: 6500 },
        { acct: '6030', cc: 'CC-HR', amount: 3200 },
        { acct: '6040', amount: 1500 },
        { acct: '6050', amount: 2000 }
      ]
    },
    {
      version: 'Revised', period: '2026-05',
      basis: 'Management revision approved for the May 2026 operating plan.',
      lines: [
        { acct: '4010', amount: 105000 },
        { acct: '4020', amount: 82000 },
        { acct: '5010', amount: 58000 },
        { acct: '5020', amount: 52000 },
        { acct: '6010', cc: 'CC-HR', amount: 121000 },
        { acct: '6020', cc: 'CC-HR', amount: 6200 },
        { acct: '6030', cc: 'CC-HR', amount: 3100 },
        { acct: '6040', amount: 1300 },
        { acct: '6050', amount: 5000 }
      ]
    },
    {
      version: 'Forecast', period: '2026-05',
      basis: 'Illustrative one-period forecast scenario. A production forecast requires historical actuals, sales trends, and inventory-turnover history; the final methodology is a client clarification.',
      lines: [
        { acct: '4010', amount: 110000 },
        { acct: '4020', amount: 85000 },
        { acct: '5010', amount: 60000 },
        { acct: '5020', amount: 53000 },
        { acct: '6010', cc: 'CC-HR', amount: 122000 },
        { acct: '6020', cc: 'CC-HR', amount: 6250 },
        { acct: '6030', cc: 'CC-HR', amount: 3150 },
        { acct: '6040', amount: 1400 },
        { acct: '6050', amount: 3500 }
      ]
    }
  ];

  g.PetraData = {
    company, periods, accounts, costCenters, territories,
    customers, vendors, products, banks, bankStatements, employees,
    vatConfig, sourceDocs, journals, budgets
  };
})(typeof window !== 'undefined' ? window : globalThis);
