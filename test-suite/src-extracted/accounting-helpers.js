// accounting-helpers.js — pure helpers extracted from src/AccountingModule.jsx
// These are 1:1 copies of the helpers in AccountingModule.jsx so they can be unit tested.
// If you ever change them in AccountingModule.jsx, mirror the change here (or vice versa).
//
// To eliminate duplication long-term, move these helpers into their own file
// (e.g. src/accounting-helpers.js) and import from both AccountingModule and tests.

export const ENTITY_CURRENCIES = { TH: "THB", HK: "HKD" };
export const ENTITY_NAMES = { TH: "ADVEX Thailand", HK: "ADVEX Hong Kong" };
export const CURRENCY_SYMBOLS = { THB: "฿", HKD: "HK$" };
export const FEE_EXCLUDED_STATUSES = ["Cancelled", "Written Off"];

export const getEntityCurrency = (entityCode) => ENTITY_CURRENCIES[entityCode] || "THB";
export const getCurrencySymbol = (currency) => CURRENCY_SYMBOLS[currency] || "฿";

export const formatEntityCurrency = (amount, currency) => {
  const sym = getCurrencySymbol(currency);
  return `${sym}${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Resolve a JE's entity code ("TH" | "HK" | "all" | null)
export const getJEEntityCode = (je, billingEntities) => {
  if (!je) return null;
  if (je.entity === "all") return "all";
  if (je.entity) return je.entity;
  if (je.billingEntityId) {
    const be = (billingEntities || []).find(e => e.id === je.billingEntityId);
    return be?.country || null;
  }
  return null;
};

// Read a JE line's account code from either `accountCode` (new) or `account` (old)
export const getLineAccountCode = (line) => line?.accountCode || line?.account || "";

// Resolve fee's entity code via fee → program → billingEntity → country
export const getFeeEntityCode = (fee, programs, billingEntities) => {
  const prog = (programs || []).find(p => p.id === fee?.programId);
  if (!prog) return null;
  const be = (billingEntities || []).find(e => e.id === prog.billingEntityId);
  return be?.country || null;
};

// Resolve student's entity code via student → program → billingEntity → country
export const getStudentEntityCode = (student, programs, billingEntities) => {
  const progId = student?.programId || student?.enrollment?.programId;
  if (!progId) return null;
  const prog = (programs || []).find(p => p.id === progId);
  if (!prog) return null;
  const be = (billingEntities || []).find(e => e.id === prog.billingEntityId);
  return be?.country || null;
};

// JE "Posted" filter — accepts explicit "Posted" AND backward-compat: no status field at all
export const isJEPosted = (je) => {
  if (!je?.status) return true;
  return je.status === "Posted" || je.status === "SUCCESS";
};

// Check if a JE is pending FX reconciliation
export const isJEPendingReconciliation = (je) => {
  return je?.pendingReconciliation === true;
};
