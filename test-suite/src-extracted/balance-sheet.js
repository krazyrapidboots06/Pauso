// balance-sheet.js — pure Balance Sheet calculation extracted from BalanceSheetTab useMemo
// Mirrors src/AccountingModule.jsx lines 140-220 exactly.
// Inputs: data + asOfDate + entity. Output: same `sheet` object the React component uses.

import {
  getJEEntityCode,
  getLineAccountCode,
  getFeeEntityCode,
  isJEPosted,
  FEE_EXCLUDED_STATUSES,
} from "./accounting-helpers.js";

export function computeBalanceSheet(data, asOfDate, entity) {
  const fees = data.fees || [];
  const je = (data.journalEntries || []).filter(e => isJEPosted(e) && e.date <= asOfDate);
  const coa = data.chartOfAccounts || [];

  const filterJEByEntity = (items) => {
    if (entity === "consolidated") return items;
    return items.filter(item => {
      const code = getJEEntityCode(item, data.billingEntities);
      return code === "all" || code === entity || code === null;
    });
  };
  const filterFeesByEntity = (items) => {
    if (entity === "consolidated") return items;
    return items.filter(fee => {
      const code = getFeeEntityCode(fee, data.programs, data.billingEntities);
      return code === entity || code === null;
    });
  };

  const filteredJE = filterJEByEntity(je);
  const filteredFees = filterFeesByEntity(fees).filter(f => !FEE_EXCLUDED_STATUSES.includes(f.status));

  const acctBalances = {};
  filteredJE.forEach(entry => {
    (entry.lines || []).forEach(line => {
      const code = getLineAccountCode(line);
      if (!code) return;
      if (!acctBalances[code]) acctBalances[code] = { debit: 0, credit: 0 };
      acctBalances[code].debit += Number(line.debit || 0);
      acctBalances[code].credit += Number(line.credit || 0);
    });
  });

  const getBalance = (code) => {
    const b = acctBalances[code];
    if (!b) return 0;
    const acct = coa.find(a => a.code === code);
    const type = acct?.type || "Asset";
    if (type === "Asset" || type === "Expense") return b.debit - b.credit;
    return b.credit - b.debit;
  };

  const sumByType = (type) => {
    return coa.filter(a => a.type === type && a.status === "Active").reduce((s, a) => s + getBalance(a.code), 0);
  };

  const cash = getBalance("1000");
  const ar = filteredFees.reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);
  const otherAssets = sumByType("Asset") - cash - ar;
  const totalAssets = cash + ar + (otherAssets > 0 ? otherAssets : 0);

  const ap = getBalance("2000");
  const deferredRevenue = getBalance("2100");
  const commissionPayable = getBalance("2200");
  const otherLiabilities = sumByType("Liability") - ap - deferredRevenue - commissionPayable;
  const totalLiabilities = ap + deferredRevenue + commissionPayable + (otherLiabilities > 0 ? otherLiabilities : 0);

  const ownerEquity = getBalance("3000");
  const feeRevenueAccrual = ar;

  const jeRevenue = sumByType("Revenue");
  const jeExpense = sumByType("Expense");
  const totalRevenue = jeRevenue + feeRevenueAccrual;
  const totalExpense = jeExpense;
  const retainedEarnings = totalRevenue - totalExpense;
  const totalEquity = ownerEquity + retainedEarnings;

  return {
    cash, ar, otherAssets, totalAssets,
    ap, deferredRevenue, commissionPayable, otherLiabilities, totalLiabilities,
    ownerEquity, retainedEarnings, totalEquity,
    totalRevenue, totalExpense, feeRevenueAccrual,
  };
}
