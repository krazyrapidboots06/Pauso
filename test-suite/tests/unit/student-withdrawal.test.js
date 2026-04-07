// student-withdrawal.test.js — tests for the withdraw-cancels-unpaid-fees rule
import { describe, it, expect } from "vitest";
import { withdrawStudent } from "../../src-extracted/student-withdrawal.js";
import { makeBaseData, makeFee } from "../fixtures/fixtures.js";

const TODAY = "2026-04-07";

describe("withdrawStudent — happy path", () => {
  it("marks student as Withdrawn", () => {
    const data = makeBaseData();
    const { updatedData } = withdrawStudent(data, "STU-001", TODAY);
    const stu = updatedData.students.find(s => s.id === "STU-001");
    expect(stu.status).toBe("Withdrawn");
  });

  it("cancels all Pending/Overdue/Partial fees", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", studentId: "STU-001", status: "Pending", amount: 1000 }),
        makeFee({ id: "F2", studentId: "STU-001", status: "Overdue", amount: 2000 }),
        makeFee({ id: "F3", studentId: "STU-001", status: "Partial", amount: 3000, paid: 1000 }),
      ],
    });
    const { updatedData, cancelledCount, cancelledTotal } = withdrawStudent(data, "STU-001", TODAY);
    expect(cancelledCount).toBe(3);
    // Outstanding total: 1000 + 2000 + (3000-1000) = 5000
    expect(cancelledTotal).toBe(5000);
    updatedData.fees.forEach(f => {
      expect(f.status).toBe("Cancelled");
      expect(f.cancelledAt).toBe(TODAY);
      expect(f.cancelReason).toBe("Student withdrawn");
    });
  });

  it("does NOT touch Paid fees (preserves history)", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", studentId: "STU-001", status: "Paid", amount: 1000, paid: 1000 }),
        makeFee({ id: "F2", studentId: "STU-001", status: "Pending", amount: 2000 }),
      ],
    });
    const { updatedData, cancelledCount, cancelledTotal } = withdrawStudent(data, "STU-001", TODAY);
    expect(cancelledCount).toBe(1);
    expect(cancelledTotal).toBe(2000);
    const paidFee = updatedData.fees.find(f => f.id === "F1");
    expect(paidFee.status).toBe("Paid"); // unchanged
    expect(paidFee.cancelledAt).toBeUndefined();
  });

  it("does NOT touch other students' fees", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", studentId: "STU-001", status: "Pending" }),
        makeFee({ id: "F2", studentId: "STU-002", status: "Pending" }),
      ],
    });
    const { updatedData } = withdrawStudent(data, "STU-001", TODAY);
    const otherFee = updatedData.fees.find(f => f.id === "F2");
    expect(otherFee.status).toBe("Pending"); // untouched
  });
});

describe("withdrawStudent — edge cases", () => {
  it("returns reason 'student not found' for unknown ID", () => {
    const data = makeBaseData();
    const result = withdrawStudent(data, "STU-NONEXISTENT", TODAY);
    expect(result.reason).toBe("student not found");
    expect(result.cancelledCount).toBe(0);
  });

  it("handles student with 0 fees", () => {
    const data = makeBaseData();
    const { updatedData, cancelledCount, cancelledTotal } = withdrawStudent(data, "STU-001", TODAY);
    expect(cancelledCount).toBe(0);
    expect(cancelledTotal).toBe(0);
    expect(updatedData.students.find(s => s.id === "STU-001").status).toBe("Withdrawn");
  });

  it("does NOT touch already-Cancelled fees", () => {
    const data = makeBaseData({
      fees: [
        makeFee({ id: "F1", studentId: "STU-001", status: "Cancelled", amount: 1000 }),
      ],
    });
    const { cancelledCount } = withdrawStudent(data, "STU-001", TODAY);
    expect(cancelledCount).toBe(0);
  });
});
