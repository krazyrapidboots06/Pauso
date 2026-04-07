// trial-balance.js — pure Trial Balance calculation extracted from TrialBalanceTab useMemo
// Mirrors src/AccountingModule.jsx lines 761-799 exactly.

import {
  getJEEntityCode,
  getLineAccountCode,
  isJEPosted,
} from "./accounting-helpers.js";

export function computeTrialBalance(data, entity, fromDate, toDate) {
  const je = (data.journalEntries || []).filter(e => {
    if (!isJEPosted(e)) return false;
    if (e.date < fromDate || e.date > toDate) return false;
    if (entity === "consolidated") return true;
    const code = getJEEntityCode(e, data.billingEntities);
    return code === "all" || code === entity || code === null;
  });
  const coa = data.chartOfAccounts || [];

  const accts = {};
  je.forEach(entry => {
    (entry.lines || []).forEach(line => {
      const code = getLineAccountCode(line);
      if (!code) return;
      if (!accts[code]) accts[code] = { debit: 0, credit: 0 };
      accts[code].debit += Number(line.debit || 0);
      accts[code].credit += Number(line.credit || 0);
    });
  });

  const rows = Object.entries(accts)
    .map(([code, totals]) => {
      const account = coa.find(a => a.code === code) || { code, name: code, type: "Unknown" };
      const isDebitNormal = account.type === "Asset" || account.type === "Expense";
      const balance = isDebitNormal ? totals.debit - totals.credit : totals.credit - totals.debit;
      return { ...account, ...totals, balance, isDebitNormal };
    })
    .filter(r => r.debit > 0 || r.credit > 0)
    .sort((a, b) => a.code.localeCompare(b.code));

  const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01;

  return { rows, totalDebit, totalCredit, balanced, entryCount: je.length };
}
