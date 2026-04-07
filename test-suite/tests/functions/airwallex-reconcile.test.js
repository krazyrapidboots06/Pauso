import { describe, it, expect } from "vitest";
import { extractSettlement, applyReconciliation } from "../../../netlify/lib/airwallex-reconcile-logic.js";

const makePendingJE = (ov = {}) => ({
  id: "JE-1234", date: "2026-04-06",
  description: "Airwallex payment — Somchai Test (RCP-ABC)",
  reference: "int_abc123", entity: "TH", billingEntityId: "BE-TH",
  currency: "THB", status: "Posted", source: "airwallex-webhook",
  pendingReconciliation: true,
  fxPending: { originalCurrency: "THB", originalAmount: 50000, settledAt: null },
  lines: [
    { accountCode: "1000", account: "1000", accountName: "Cash & Bank", debit: 50000, credit: 0 },
    { accountCode: "1100", account: "1100", accountName: "AR", debit: 0, credit: 50000 },
  ],
  ...ov,
});

const COA = [
  { code: "1000", name: "Cash & Bank", type: "Asset", status: "Active" },
  { code: "1100", name: "Accounts Receivable", type: "Asset", status: "Active" },
  { code: "5600", name: "Payment Gateway Fee", type: "Expense", status: "Active" },
  { code: "5900", name: "Other Expense", type: "Expense", status: "Active" },
];

describe("extractSettlement", () => {
  it("extracts from standard settlement record", () => {
    const s = extractSettlement({
      settlement_currency: "HKD", settlement_amount: 1050.5,
      fee: 15.25, fx_rate: 0.021, currency_pair: "THBHKD",
      settled_at: "2026-04-07T10:00:00Z", status: "SETTLED",
    }, "settlement_records");
    expect(s.settlementCurrency).toBe("HKD");
    expect(s.settlementAmount).toBe(1050.5);
    expect(s.fee).toBe(15.25);
    expect(s.fxRate).toBe(0.021);
  });
  it("uses fallback field names", () => {
    const s = extractSettlement({
      currency: "HKD", net_settlement_amount: 900,
      total_fee: 10, client_rate: 0.022,
    }, "financial_transactions");
    expect(s.settlementCurrency).toBe("HKD");
    expect(s.settlementAmount).toBe(900);
    expect(s.fee).toBe(10);
  });
  it("handles missing fields", () => {
    const s = extractSettlement({}, "settlement_records");
    expect(s.settlementCurrency).toBeNull();
    expect(s.settlementAmount).toBeNull();
    expect(s.fee).toBe(0);
  });
});

describe("applyReconciliation", () => {
  it("updates JE with settlement amounts", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementCurrency: "HKD", settlementAmount: 1050,
      fee: 15, fxRate: 0.021, source: "settlement_records",
    }, COA);
    expect(r.updated).toBe(true);
    expect(r.updatedJE.currency).toBe("HKD");
    expect(r.updatedJE.pendingReconciliation).toBe(false);
    expect(r.updatedJE.lines[0].debit).toBe(1065);
    expect(r.updatedJE.lines[1].credit).toBe(1065);
  });
  it("stores fxDetails", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementCurrency: "HKD", settlementAmount: 1050,
      fee: 15, fxRate: 0.021, source: "settlement_records",
    }, COA);
    expect(r.updatedJE.fxDetails.originalCurrency).toBe("THB");
    expect(r.updatedJE.fxDetails.settlementAmount).toBe(1065);
    expect(r.updatedJE.fxDetails.netAmount).toBe(1050);
    expect(r.updatedJE.fxDetails.fee).toBe(15);
  });
  it("creates fee JE when fee > 0", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementCurrency: "HKD", settlementAmount: 1000,
      fee: 25, source: "settlement_records",
    }, COA);
    expect(r.feeJE).not.toBeNull();
    expect(r.feeJE.lines[0].debit).toBe(25);
    expect(r.feeJE.lines[1].credit).toBe(25);
    expect(r.feeJE.lines[0].accountCode).toBe("5600");
  });
  it("no fee JE when fee is 0", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementCurrency: "HKD", settlementAmount: 1000,
      fee: 0, source: "settlement_records",
    }, COA);
    expect(r.feeJE).toBeNull();
  });
  it("returns not updated when incomplete", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementAmount: null, settlementCurrency: null, fee: 0,
    }, COA);
    expect(r.updated).toBe(false);
  });
  it("main JE stays balanced", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementCurrency: "HKD", settlementAmount: 1050,
      fee: 15, source: "settlement_records",
    }, COA);
    const dr = r.updatedJE.lines.reduce((s, l) => s + l.debit, 0);
    const cr = r.updatedJE.lines.reduce((s, l) => s + l.credit, 0);
    expect(dr).toBeCloseTo(cr, 2);
  });
  it("fee JE uses dual schema", () => {
    const r = applyReconciliation(makePendingJE(), {
      settlementCurrency: "HKD", settlementAmount: 500,
      fee: 10, source: "settlement_records",
    }, COA);
    r.feeJE.lines.forEach(l => expect(l.account).toBe(l.accountCode));
  });
});
