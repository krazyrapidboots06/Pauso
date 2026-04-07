// fixtures.js — minimal realistic data for tests, mirroring production schemas

export function makeBaseData(overrides = {}) {
  return {
    chartOfAccounts: [
      // Standard COA from production
      { code: "1000", name: "Cash & Bank", type: "Asset", status: "Active" },
      { code: "1100", name: "Accounts Receivable — Student Fees", type: "Asset", status: "Active" },
      { code: "2000", name: "Accounts Payable", type: "Liability", status: "Active" },
      { code: "2100", name: "Deferred Revenue", type: "Liability", status: "Active" },
      { code: "2200", name: "Agency Commission Payable", type: "Liability", status: "Active" },
      { code: "3000", name: "Owner's Equity", type: "Equity", status: "Active" },
      { code: "3100", name: "Retained Earnings", type: "Equity", status: "Active" },
      { code: "4000", name: "Tuition Revenue", type: "Revenue", status: "Active" },
      { code: "4100", name: "Registration Revenue", type: "Revenue", status: "Active" },
      { code: "4200", name: "Material Fee Revenue", type: "Revenue", status: "Active" },
      { code: "4900", name: "Other Income", type: "Revenue", status: "Active" },
      { code: "5000", name: "Salary Expense", type: "Expense", status: "Active" },
      { code: "5300", name: "Marketing Expense", type: "Expense", status: "Active" },
      { code: "5500", name: "Marketing", type: "Expense", status: "Active" },
      { code: "5900", name: "Other Expense", type: "Expense", status: "Active" },
    ],
    billingEntities: [
      { id: "BE-TH", name: "ADVEX Thailand", country: "TH", currency: "THB" },
      { id: "BE-HK", name: "ADVEX Hong Kong", country: "HK", currency: "HKD" },
    ],
    programs: [
      { id: "PROG-TH-1", name: "Diploma in Business (TH)", billingEntityId: "BE-TH" },
      { id: "PROG-HK-1", name: "Diploma in Business (HK)", billingEntityId: "BE-HK" },
    ],
    students: [
      { id: "STU-001", firstName: "Somchai", lastName: "Test", status: "Active", programId: "PROG-TH-1", email: "somchai@test.com" },
      { id: "STU-002", firstName: "Lee", lastName: "Wong", status: "Active", programId: "PROG-HK-1", email: "lee@test.com" },
    ],
    fees: [],
    journalEntries: [],
    transactions: [],
    ...overrides,
  };
}

// A typical fee — Pending, due in the future
export function makeFee(overrides = {}) {
  return {
    id: "FEE-001",
    studentId: "STU-001",
    programId: "PROG-TH-1",
    description: "Tuition Term 1",
    amount: 50000,
    paid: 0,
    status: "Pending",
    dueDate: "2026-04-30",
    ...overrides,
  };
}

// A balanced manual journal entry
export function makeJE(overrides = {}) {
  return {
    id: "JE-MANUAL-1",
    date: "2026-04-01",
    description: "Test entry",
    entity: "TH",
    status: "Posted",
    lines: [
      { accountCode: "1000", accountName: "Cash & Bank", debit: 1000, credit: 0 },
      { accountCode: "4000", accountName: "Tuition Revenue", debit: 0, credit: 1000 },
    ],
    ...overrides,
  };
}
