// balance-sheet.test.js — tests for the Balance Sheet computation
import { describe, it, expect } from "vitest";
import { computeBalanceSheet } from "../../src-extracted/balance-sheet.js";
import { makeBaseData, makeFee, makeJE } from "../fixtures/fixtures.js";

const TODAY = "2026-04-30";

describe("computeBalanceSheet — empty data", () => {
  it("returns all zeros when no fees and no JEs", () => {
    const data = makeBaseData();
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.cash).toBe(0);
    expect(sheet.ar).toBe(0);
    expect(sheet.totalAssets).toBe(0);
    expect(sheet.totalLiabilities).toBe(0);
    expect(sheet.totalEquity).toBe(0);
  });

  it("is balanced when empty (Assets = Liabilities + Equity = 0)", () => {
    const data = makeBaseData();
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.totalAssets).toBe(sheet.totalLiabilities + sheet.totalEquity);
  });
});

describe("computeBalanceSheet — AR from unpaid fees", () => {
  it("counts unpaid Pending fee as AR", () => {
    const data = makeBaseData({
      fees: [makeFee({ amount: 50000, paid: 0, status: "Pending" })],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.ar).toBe(50000);
  });

  it("counts partial fee balance correctly", () => {
    const data = makeBaseData({
      fees: [makeFee({ amount: 50000, paid: 20000, status: "Partial" })],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.ar).toBe(30000);
  });

  it("excludes Cancelled fees from AR (FEE_EXCLUDED_STATUSES)", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", amount: 10000, status: "Pending" }),
        makeFee({ id: "F2", amount: 20000, status: "Cancelled" }),
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.ar).toBe(10000); // F2 excluded
  });

  it("excludes Written Off fees from AR", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", amount: 10000, status: "Pending" }),
        makeFee({ id: "F2", amount: 20000, status: "Written Off" }),
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.ar).toBe(10000);
  });

  it("does not include negative balances (overpaid fees)", () => {
    // If fee.paid > fee.amount (refund pending), AR contribution should be 0, not negative
    const data = makeBaseData({
      fees: [makeFee({ amount: 1000, paid: 1500, status: "Paid" })],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.ar).toBe(0);
  });
});

describe("computeBalanceSheet — accrual revenue from AR", () => {
  it("recognizes feeRevenueAccrual equal to AR", () => {
    const data = makeBaseData({
      fees: [makeFee({ amount: 50000, status: "Pending" })],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.feeRevenueAccrual).toBe(50000);
    expect(sheet.totalRevenue).toBe(50000); // accrued, no JE revenue
  });

  it("retainedEarnings reflects revenue accrual", () => {
    const data = makeBaseData({
      fees: [makeFee({ amount: 50000, status: "Pending" })],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.retainedEarnings).toBe(50000); // 50000 revenue - 0 expense
    expect(sheet.totalEquity).toBe(50000);
  });

  it("Balance Sheet equation holds with AR + accrual", () => {
    const data = makeBaseData({
      fees: [makeFee({ amount: 50000, status: "Pending" })],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    // Assets = AR (50000)
    // Liabilities = 0
    // Equity = retained earnings (50000)
    expect(sheet.totalAssets).toBe(sheet.totalLiabilities + sheet.totalEquity);
  });
});

describe("computeBalanceSheet — Cash from JEs", () => {
  it("counts JE Cash debits as cash balance", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { accountCode: "1000", debit: 25000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 25000 },
          ],
        }),
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.cash).toBe(25000);
  });

  it("nets cash debits against credits", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          id: "JE-1",
          lines: [
            { accountCode: "1000", debit: 50000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 50000 },
          ],
        }),
        makeJE({
          id: "JE-2",
          lines: [
            { accountCode: "5300", debit: 10000, credit: 0 }, // Marketing expense
            { accountCode: "1000", debit: 0, credit: 10000 }, // Cash out
          ],
        }),
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.cash).toBe(40000); // 50000 in - 10000 out
  });
});

describe("computeBalanceSheet — entity filtering", () => {
  it("filters fees by entity (TH only excludes HK fees)", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", programId: "PROG-TH-1", amount: 10000, status: "Pending" }),
        makeFee({ id: "F2", programId: "PROG-HK-1", amount: 20000, status: "Pending" }),
      ],
    });
    const sheetTH = computeBalanceSheet(data, TODAY, "TH");
    const sheetHK = computeBalanceSheet(data, TODAY, "HK");
    expect(sheetTH.ar).toBe(10000);
    expect(sheetHK.ar).toBe(20000);
  });

  it("consolidated entity sums both", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", programId: "PROG-TH-1", amount: 10000, status: "Pending" }),
        makeFee({ id: "F2", programId: "PROG-HK-1", amount: 20000, status: "Pending" }),
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "consolidated");
    expect(sheet.ar).toBe(30000);
  });

  it("filters JEs by entity field", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          id: "JE-TH",
          entity: "TH",
          lines: [
            { accountCode: "1000", debit: 100, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 100 },
          ],
        }),
        makeJE({
          id: "JE-HK",
          entity: "HK",
          lines: [
            { accountCode: "1000", debit: 200, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 200 },
          ],
        }),
      ],
    });
    const sheetTH = computeBalanceSheet(data, TODAY, "TH");
    const sheetHK = computeBalanceSheet(data, TODAY, "HK");
    expect(sheetTH.cash).toBe(100);
    expect(sheetHK.cash).toBe(200);
  });
});

describe("computeBalanceSheet — date filter", () => {
  it("excludes JEs after asOfDate", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          id: "JE-1",
          date: "2026-03-15",
          lines: [
            { accountCode: "1000", debit: 1000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 1000 },
          ],
        }),
        makeJE({
          id: "JE-2",
          date: "2026-05-15", // after asOfDate
          lines: [
            { accountCode: "1000", debit: 9999, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 9999 },
          ],
        }),
      ],
    });
    const sheet = computeBalanceSheet(data, "2026-04-30", "TH");
    expect(sheet.cash).toBe(1000); // JE-2 excluded
  });
});

describe("computeBalanceSheet — Posted filter", () => {
  it("excludes Draft JEs", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          status: "Draft",
          lines: [
            { accountCode: "1000", debit: 99999, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 99999 },
          ],
        }),
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.cash).toBe(0);
  });

  it("includes status-less JEs (backward compat)", () => {
    const data = makeBaseData({
      journalEntries: [
        {
          id: "JE-OLD",
          date: "2026-04-01",
          entity: "TH",
          // no status field
          lines: [
            { accountCode: "1000", debit: 5000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 5000 },
          ],
        },
      ],
    });
    const sheet = computeBalanceSheet(data, TODAY, "TH");
    expect(sheet.cash).toBe(5000);
  });
});

describe("computeBalanceSheet — full lifecycle integration", () => {
  it("balanced after fee assigned + payment + revenue recognition", () => {
    // This simulates the full happy path:
    // 1. Fee assigned: AR Dr 50000 / Deferred Rev Cr 50000
    // 2. Payment received: Cash Dr 50000 / AR Cr 50000
    // 3. Revenue recognized: Deferred Rev Dr 50000 / Revenue Cr 50000
    const data = makeBaseData({
      fees: [makeFee({ amount: 50000, paid: 50000, status: "Paid" })],
      journalEntries: [
        makeJE({
          id: "JE-1", date: "2026-04-01",
          lines: [
            { accountCode: "1100", debit: 50000, credit: 0 },
            { accountCode: "2100", debit: 0, credit: 50000 },
          ],
        }),
        makeJE({
          id: "JE-2", date: "2026-04-05",
          lines: [
            { accountCode: "1000", debit: 50000, credit: 0 },
            { accountCode: "1100", debit: 0, credit: 50000 },
          ],
        }),
        makeJE({
          id: "JE-3", date: "2026-04-05",
          lines: [
            { accountCode: "2100", debit: 50000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 50000 },
          ],
        }),
      ],
    });

    const sheet = computeBalanceSheet(data, TODAY, "TH");
    // After full cycle: Cash 50000, AR 0, Deferred Rev 0, Revenue 50000
    expect(sheet.cash).toBe(50000);
    expect(sheet.ar).toBe(0); // fee is Paid → contributes 0
    expect(sheet.deferredRevenue).toBe(0); // 50000 in, 50000 out
    expect(sheet.totalAssets).toBe(50000);
    // Equity = 50000 (revenue from JE) + 0 (no AR accrual) = 50000
    expect(sheet.totalEquity).toBe(50000);
    // Balance Sheet equation
    expect(sheet.totalAssets).toBeCloseTo(sheet.totalLiabilities + sheet.totalEquity, 2);
  });
});
