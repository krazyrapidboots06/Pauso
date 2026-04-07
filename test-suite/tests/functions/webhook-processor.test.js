// webhook-processor.test.js — tests for processSuccessfulPayment (pure version)
import { describe, it, expect } from "vitest";
import { processSuccessfulPayment } from "../../../netlify/lib/webhook-processor.js";
import { makeBaseData, makeFee } from "../fixtures/fixtures.js";

const PAYMENT_ID = "int_abc123";
const PAY_INPUT = {
  metadata: { studentId: "STU-001", feeIds: "FEE-001" },
  amount: 50000,
  currency: "THB",
  paymentId: PAYMENT_ID,
  paidAt: "2026-04-07T10:00:00Z",
};

describe("processSuccessfulPayment — happy path", () => {
  it("marks fee as Paid with correct fields", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", amount: 50000, paid: 0, status: "Pending" })],
    });
    const { updatedData, result } = processSuccessfulPayment(data, PAY_INPUT);
    expect(result.updated).toBe(true);

    const fee = updatedData.fees.find(f => f.id === "FEE-001");
    expect(fee.status).toBe("Paid");
    expect(fee.paid).toBe(50000);
    expect(fee.method).toBe("Airwallex");
    expect(fee.gatewayRef).toBe(PAYMENT_ID);
    expect(fee.receiptNo).toMatch(/^RCP-/);
    expect(fee.paidDate).toBeTruthy();
  });

  it("creates a Posted JE with both new and old field names (dual schema)", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", amount: 50000, status: "Pending" })],
    });
    const { updatedData, result } = processSuccessfulPayment(data, PAY_INPUT);
    expect(result.jeId).toBeTruthy();

    const je = updatedData.journalEntries.find(j => j.id === result.jeId);
    expect(je.status).toBe("Posted");
    expect(je.entity).toBe("TH"); // resolved from program → BE-TH
    expect(je.billingEntityId).toBe("BE-TH"); // backward compat
    expect(je.source).toBe("airwallex-webhook");
    expect(je.pendingReconciliation).toBe(true);

    // JE has 2 lines: Cash Dr / AR Cr
    expect(je.lines).toHaveLength(2);
    expect(je.lines[0]).toMatchObject({ accountCode: "1000", account: "1000", debit: 50000 });
    expect(je.lines[1]).toMatchObject({ accountCode: "1100", account: "1100", credit: 50000 });
  });

  it("JE is balanced", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", amount: 50000, status: "Pending" })],
    });
    const { updatedData } = processSuccessfulPayment(data, PAY_INPUT);
    const je = updatedData.journalEntries[updatedData.journalEntries.length - 1];
    const dr = je.lines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const cr = je.lines.reduce((s, l) => s + Number(l.credit || 0), 0);
    expect(dr).toBe(cr);
  });

  it("flags JE with fxPending for reconciliation", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", status: "Pending" })],
    });
    const { updatedData } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      currency: "USD", // foreign currency
      amount: 1500,
    });
    const je = updatedData.journalEntries[updatedData.journalEntries.length - 1];
    expect(je.pendingReconciliation).toBe(true);
    expect(je.fxPending).toMatchObject({
      originalCurrency: "USD",
      originalAmount: 1500,
      settledAt: null,
    });
  });
});

describe("processSuccessfulPayment — multiple fees in one payment", () => {
  it("marks all listed feeIds as Paid", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "FEE-A", amount: 10000, status: "Pending" }),
        makeFee({ id: "FEE-B", amount: 20000, status: "Pending" }),
        makeFee({ id: "FEE-C", amount: 5000, status: "Pending" }), // not in payment
      ],
    });
    const { updatedData, result } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      metadata: { studentId: "STU-001", feeIds: "FEE-A,FEE-B" },
      amount: 30000,
    });
    expect(result.paidFeesCount).toBe(2);
    expect(updatedData.fees.find(f => f.id === "FEE-A").status).toBe("Paid");
    expect(updatedData.fees.find(f => f.id === "FEE-B").status).toBe("Paid");
    expect(updatedData.fees.find(f => f.id === "FEE-C").status).toBe("Pending"); // unchanged
  });

  it("all paid fees share the same receiptNo", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "FEE-A", amount: 10000, status: "Pending" }),
        makeFee({ id: "FEE-B", amount: 20000, status: "Pending" }),
      ],
    });
    const { updatedData } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      metadata: { studentId: "STU-001", feeIds: "FEE-A,FEE-B" },
      amount: 30000,
    });
    const a = updatedData.fees.find(f => f.id === "FEE-A");
    const b = updatedData.fees.find(f => f.id === "FEE-B");
    expect(a.receiptNo).toBe(b.receiptNo);
  });
});

describe("processSuccessfulPayment — idempotency", () => {
  it("rejects duplicate webhook for same payment", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", amount: 50000, status: "Pending" })],
    });
    const { updatedData: afterFirst } = processSuccessfulPayment(data, PAY_INPUT);
    const { result: secondResult } = processSuccessfulPayment(afterFirst, PAY_INPUT);
    expect(secondResult.updated).toBe(false);
    expect(secondResult.duplicate).toBe(true);
  });

  it("does NOT create a duplicate JE on replay", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", amount: 50000, status: "Pending" })],
    });
    const { updatedData: afterFirst } = processSuccessfulPayment(data, PAY_INPUT);
    const jeCountAfterFirst = afterFirst.journalEntries.length;
    const { updatedData: afterReplay } = processSuccessfulPayment(afterFirst, PAY_INPUT);
    expect(afterReplay.journalEntries.length).toBe(jeCountAfterFirst);
  });
});

describe("processSuccessfulPayment — error cases", () => {
  it("does nothing when metadata missing studentId", () => {
    const data = makeBaseData({ fees: [makeFee()] });
    const { result } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      metadata: { feeIds: "FEE-001" },
    });
    expect(result.updated).toBe(false);
    expect(result.reason).toBe("missing metadata");
  });

  it("does nothing when metadata missing feeIds", () => {
    const data = makeBaseData({ fees: [makeFee()] });
    const { result } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      metadata: { studentId: "STU-001" },
    });
    expect(result.updated).toBe(false);
  });

  it("does nothing when student not found", () => {
    const data = makeBaseData({ fees: [makeFee()] });
    const { result } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      metadata: { studentId: "STU-NONEXISTENT", feeIds: "FEE-001" },
    });
    expect(result.updated).toBe(false);
    expect(result.reason).toBe("student not found");
  });

  it("supports snake_case metadata keys (student_id / fee_ids)", () => {
    const data = makeBaseData({
      fees: [makeFee({ id: "FEE-001", status: "Pending" })],
    });
    const { result } = processSuccessfulPayment(data, {
      ...PAY_INPUT,
      metadata: { student_id: "STU-001", fee_ids: "FEE-001" },
    });
    expect(result.updated).toBe(true);
  });

  it("looks up COA dynamically (uses production-style names)", () => {
    // Production COA might have different account names — webhook should still find them
    const data = makeBaseData({
      chartOfAccounts: [
        { code: "1500", name: "Operating Bank Account", type: "Asset", status: "Active" },
        { code: "1200", name: "Trade Receivables", type: "Asset", status: "Active" },
        { code: "4000", name: "Tuition Revenue", type: "Revenue", status: "Active" },
      ],
      fees: [makeFee({ id: "FEE-001", status: "Pending" })],
    });
    const { updatedData } = processSuccessfulPayment(data, PAY_INPUT);
    const je = updatedData.journalEntries[updatedData.journalEntries.length - 1];
    // Should resolve to the bank/cash account by name pattern
    expect(je.lines[0].accountCode).toBe("1500");
    expect(je.lines[1].accountCode).toBe("1200");
  });
});
