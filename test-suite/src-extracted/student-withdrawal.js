// student-withdrawal.js — pure version of the withdrawal-cancels-unpaid-fees logic
// from src/StudentsModule.jsx lines 220-237.

const UNPAID_STATUSES = ["Pending", "Overdue", "Partial"];

/**
 * Apply Withdrawn status to a student. Auto-cancels all unpaid fees
 * (Pending/Overdue/Partial) and stamps cancelledAt + cancelReason.
 * Paid fees are never touched.
 *
 * @param {object} data - { students, fees, ... }
 * @param {string} studentId
 * @returns {{ updatedData, cancelledCount, cancelledTotal }}
 */
export function withdrawStudent(data, studentId, today = new Date().toISOString().slice(0, 10)) {
  const students = data.students || [];
  const fees = data.fees || [];

  const student = students.find(s => s.id === studentId);
  if (!student) {
    return { updatedData: data, cancelledCount: 0, cancelledTotal: 0, reason: "student not found" };
  }

  const unpaidFees = fees.filter(f =>
    f.studentId === studentId && UNPAID_STATUSES.includes(f.status)
  );
  const cancelledTotal = unpaidFees.reduce(
    (s, f) => s + (Number(f.amount || 0) - Number(f.paid || 0)),
    0
  );

  const updatedData = {
    ...data,
    students: students.map(s => s.id === studentId ? { ...s, status: "Withdrawn" } : s),
    fees: fees.map(f =>
      f.studentId === studentId && UNPAID_STATUSES.includes(f.status)
        ? { ...f, status: "Cancelled", cancelledAt: today, cancelReason: "Student withdrawn" }
        : f
    ),
  };

  return { updatedData, cancelledCount: unpaidFees.length, cancelledTotal };
}
