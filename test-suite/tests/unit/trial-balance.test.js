// trial-balance.test.js — tests for the Trial Balance computation
import { describe, it, expect } from "vitest";
import { computeTrialBalance } from "../../src-extracted/trial-balance.js";
import { makeBaseData, makeJE } from "../fixtures/fixtures.js";

const FROM = "2026-01-01";
const TO = "2026-12-31";

describe("computeTrialBalance — empty data", () => {
  it("returns empty rows and balanced=true", () => {
    const data = makeBaseData();
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    expect(tb.rows).toHaveLength(0);
    expect(tb.totalDebit).toBe(0);
    expect(tb.totalCredit).toBe(0);
    expect(tb.balanced).toBe(true);
  });
});

describe("computeTrialBalance — single balanced JE", () => {
  it("produces 2 rows with debit and credit equal", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { accountCode: "1000", debit: 5000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 5000 },
          ],
        }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    expect(tb.rows).toHaveLength(2);
    expect(tb.totalDebit).toBe(5000);
    expect(tb.totalCredit).toBe(5000);
    expect(tb.balanced).toBe(true);
  });

  it("rows are sorted by account code", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { accountCode: "5000", debit: 0, credit: 0 },
            { accountCode: "1000", debit: 100, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 100 },
          ],
        }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    const codes = tb.rows.map(r => r.code);
    // 5000 has 0/0 so it's filtered out by debit > 0 || credit > 0
    expect(codes).toEqual(["1000", "4000"]);
  });
});

describe("computeTrialBalance — debit/credit normality", () => {
  it("Asset accounts use debit-normal balance (debit - credit)", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { accountCode: "1000", debit: 1000, credit: 0 }, // cash inflow
            { accountCode: "4000", debit: 0, credit: 1000 },
          ],
        }),
        makeJE({
          id: "JE-2",
          lines: [
            { accountCode: "5000", debit: 300, credit: 0 },
            { accountCode: "1000", debit: 0, credit: 300 }, // cash outflow
          ],
        }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    const cashRow = tb.rows.find(r => r.code === "1000");
    expect(cashRow.balance).toBe(700); // 1000 - 300
    expect(cashRow.isDebitNormal).toBe(true);
  });

  it("Revenue accounts use credit-normal balance (credit - debit)", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { accountCode: "1000", debit: 5000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 5000 },
          ],
        }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    const revRow = tb.rows.find(r => r.code === "4000");
    expect(revRow.balance).toBe(5000);
    expect(revRow.isDebitNormal).toBe(false);
  });
});

describe("computeTrialBalance — period filter", () => {
  it("excludes JEs outside [fromDate, toDate]", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({ id: "JE-OLD", date: "2025-12-31", lines: [{ accountCode: "1000", debit: 999, credit: 0 }, { accountCode: "4000", debit: 0, credit: 999 }] }),
        makeJE({ id: "JE-NEW", date: "2026-06-15", lines: [{ accountCode: "1000", debit: 100, credit: 0 }, { accountCode: "4000", debit: 0, credit: 100 }] }),
        makeJE({ id: "JE-FUTURE", date: "2027-01-01", lines: [{ accountCode: "1000", debit: 888, credit: 0 }, { accountCode: "4000", debit: 0, credit: 888 }] }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", "2026-01-01", "2026-12-31");
    expect(tb.entryCount).toBe(1);
    expect(tb.totalDebit).toBe(100);
  });
});

describe("computeTrialBalance — entity filter", () => {
  it("filters by entity in non-consolidated mode", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({ id: "JE-TH", entity: "TH", lines: [{ accountCode: "1000", debit: 100, credit: 0 }, { accountCode: "4000", debit: 0, credit: 100 }] }),
        makeJE({ id: "JE-HK", entity: "HK", lines: [{ accountCode: "1000", debit: 200, credit: 0 }, { accountCode: "4000", debit: 0, credit: 200 }] }),
      ],
    });
    const tbTH = computeTrialBalance(data, "TH", FROM, TO);
    const tbHK = computeTrialBalance(data, "HK", FROM, TO);
    expect(tbTH.totalDebit).toBe(100);
    expect(tbHK.totalDebit).toBe(200);
  });

  it("consolidated includes both entities", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({ id: "JE-TH", entity: "TH", lines: [{ accountCode: "1000", debit: 100, credit: 0 }, { accountCode: "4000", debit: 0, credit: 100 }] }),
        makeJE({ id: "JE-HK", entity: "HK", lines: [{ accountCode: "1000", debit: 200, credit: 0 }, { accountCode: "4000", debit: 0, credit: 200 }] }),
      ],
    });
    const tb = computeTrialBalance(data, "consolidated", FROM, TO);
    expect(tb.totalDebit).toBe(300);
  });
});

describe("computeTrialBalance — unbalanced detection", () => {
  it("detects unbalanced JE (debits ≠ credits)", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { accountCode: "1000", debit: 1000, credit: 0 },
            { accountCode: "4000", debit: 0, credit: 999 }, // off by 1
          ],
        }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    expect(tb.balanced).toBe(false);
    expect(tb.totalDebit).toBe(1000);
    expect(tb.totalCredit).toBe(999);
  });
});

describe("computeTrialBalance — line account code dual schema", () => {
  it("reads old `account` field as fallback", () => {
    const data = makeBaseData({
      journalEntries: [
        makeJE({
          lines: [
            { account: "1000", debit: 500, credit: 0 }, // old format
            { accountCode: "4000", debit: 0, credit: 500 }, // new format
          ],
        }),
      ],
    });
    const tb = computeTrialBalance(data, "TH", FROM, TO);
    expect(tb.rows).toHaveLength(2);
    expect(tb.balanced).toBe(true);
  });
});
