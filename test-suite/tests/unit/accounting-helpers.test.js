// accounting-helpers.test.js — pure helper tests (~22 cases)
import { describe, it, expect } from "vitest";
import {
  getEntityCurrency,
  getCurrencySymbol,
  formatEntityCurrency,
  getJEEntityCode,
  getLineAccountCode,
  getFeeEntityCode,
  getStudentEntityCode,
  isJEPosted,
  isJEPendingReconciliation,
  FEE_EXCLUDED_STATUSES,
} from "../../../src/lib/accounting-helpers.js";

describe("ENTITY_CURRENCIES + getEntityCurrency", () => {
  it("returns THB for TH", () => {
    expect(getEntityCurrency("TH")).toBe("THB");
  });
  it("returns HKD for HK", () => {
    expect(getEntityCurrency("HK")).toBe("HKD");
  });
  it("defaults to THB for unknown entity", () => {
    expect(getEntityCurrency("XX")).toBe("THB");
    expect(getEntityCurrency(null)).toBe("THB");
    expect(getEntityCurrency(undefined)).toBe("THB");
  });
});

describe("getCurrencySymbol", () => {
  it("returns ฿ for THB and HK$ for HKD", () => {
    expect(getCurrencySymbol("THB")).toBe("฿");
    expect(getCurrencySymbol("HKD")).toBe("HK$");
  });
  it("defaults to ฿ for unknown currency", () => {
    expect(getCurrencySymbol("USD")).toBe("฿");
  });
});

describe("formatEntityCurrency", () => {
  it("formats with 2 decimals for THB", () => {
    expect(formatEntityCurrency(1234.5, "THB")).toBe("฿1,234.50");
  });
  it("formats with 2 decimals for HKD", () => {
    expect(formatEntityCurrency(99999, "HKD")).toBe("HK$99,999.00");
  });
  it("handles 0", () => {
    expect(formatEntityCurrency(0, "THB")).toBe("฿0.00");
  });
  it("handles null/undefined as 0", () => {
    expect(formatEntityCurrency(null, "THB")).toBe("฿0.00");
    expect(formatEntityCurrency(undefined, "HKD")).toBe("HK$0.00");
  });
});

describe("getJEEntityCode — backward compatibility", () => {
  const billingEntities = [
    { id: "BE-001", country: "TH" },
    { id: "BE-002", country: "HK" },
  ];

  it("returns je.entity when set (new format)", () => {
    expect(getJEEntityCode({ entity: "TH" }, billingEntities)).toBe("TH");
    expect(getJEEntityCode({ entity: "HK" }, billingEntities)).toBe("HK");
  });
  it("returns 'all' when entity is 'all'", () => {
    expect(getJEEntityCode({ entity: "all" }, billingEntities)).toBe("all");
  });
  it("falls back to billingEntityId lookup (old format)", () => {
    expect(getJEEntityCode({ billingEntityId: "BE-001" }, billingEntities)).toBe("TH");
    expect(getJEEntityCode({ billingEntityId: "BE-002" }, billingEntities)).toBe("HK");
  });
  it("prefers new format over old when both present", () => {
    expect(getJEEntityCode({ entity: "HK", billingEntityId: "BE-001" }, billingEntities)).toBe("HK");
  });
  it("returns null for unknown billingEntityId", () => {
    expect(getJEEntityCode({ billingEntityId: "BE-999" }, billingEntities)).toBe(null);
  });
  it("returns null for empty JE", () => {
    expect(getJEEntityCode({}, billingEntities)).toBe(null);
    expect(getJEEntityCode(null, billingEntities)).toBe(null);
  });
});

describe("getLineAccountCode — dual schema", () => {
  it("reads new accountCode field", () => {
    expect(getLineAccountCode({ accountCode: "1000" })).toBe("1000");
  });
  it("falls back to old account field", () => {
    expect(getLineAccountCode({ account: "1100" })).toBe("1100");
  });
  it("prefers accountCode over account when both present", () => {
    expect(getLineAccountCode({ accountCode: "1000", account: "9999" })).toBe("1000");
  });
  it("returns empty string for empty/null line", () => {
    expect(getLineAccountCode({})).toBe("");
    expect(getLineAccountCode(null)).toBe("");
  });
});

describe("isJEPosted — backward-compat status filter", () => {
  it("returns true for explicit Posted", () => {
    expect(isJEPosted({ status: "Posted" })).toBe(true);
  });
  it("returns true for SUCCESS (legacy)", () => {
    expect(isJEPosted({ status: "SUCCESS" })).toBe(true);
  });
  it("returns true when status is missing (backward compat)", () => {
    expect(isJEPosted({})).toBe(true);
    expect(isJEPosted({ status: null })).toBe(true);
    expect(isJEPosted({ status: "" })).toBe(true);
  });
  it("returns false for Draft", () => {
    expect(isJEPosted({ status: "Draft" })).toBe(false);
  });
  it("returns false for Voided", () => {
    expect(isJEPosted({ status: "Voided" })).toBe(false);
  });
  it("returns false for null JE", () => {
    expect(isJEPosted(null)).toBe(false);
    expect(isJEPosted(undefined)).toBe(false);
  });
});

describe("isJEPendingReconciliation", () => {
  it("returns true only when explicitly true", () => {
    expect(isJEPendingReconciliation({ pendingReconciliation: true })).toBe(true);
    expect(isJEPendingReconciliation({ pendingReconciliation: false })).toBe(false);
    expect(isJEPendingReconciliation({})).toBe(false);
    expect(isJEPendingReconciliation(null)).toBe(false);
  });
});

describe("getFeeEntityCode + getStudentEntityCode", () => {
  const programs = [
    { id: "PROG-1", billingEntityId: "BE-TH" },
    { id: "PROG-2", billingEntityId: "BE-HK" },
  ];
  const billingEntities = [
    { id: "BE-TH", country: "TH" },
    { id: "BE-HK", country: "HK" },
  ];

  it("resolves fee → program → entity", () => {
    expect(getFeeEntityCode({ programId: "PROG-1" }, programs, billingEntities)).toBe("TH");
    expect(getFeeEntityCode({ programId: "PROG-2" }, programs, billingEntities)).toBe("HK");
  });
  it("returns null for unknown program", () => {
    expect(getFeeEntityCode({ programId: "PROG-999" }, programs, billingEntities)).toBe(null);
  });
  it("resolves student.programId", () => {
    expect(getStudentEntityCode({ programId: "PROG-1" }, programs, billingEntities)).toBe("TH");
  });
  it("resolves student.enrollment.programId fallback", () => {
    expect(getStudentEntityCode(
      { enrollment: { programId: "PROG-2" } }, programs, billingEntities
    )).toBe("HK");
  });
  it("returns null when student has no program", () => {
    expect(getStudentEntityCode({}, programs, billingEntities)).toBe(null);
  });
});

describe("FEE_EXCLUDED_STATUSES constant", () => {
  it("excludes Cancelled and Written Off", () => {
    expect(FEE_EXCLUDED_STATUSES).toEqual(["Cancelled", "Written Off"]);
  });
});
