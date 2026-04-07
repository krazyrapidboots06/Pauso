// webhook-processor.js — pure version of processSuccessfulPayment from airwallex-webhook.mjs
// Takes `data` in, returns `{ updatedData, result }` instead of using readData/writeData/email side effects.
// Mirrors lines 117-255 of netlify/functions/airwallex-webhook.mjs.

export function processSuccessfulPayment(data, { metadata, amount, currency, paymentId, paidAt }) {
  const studentId = metadata.studentId || metadata.student_id;
  const feeIdsRaw = metadata.feeIds || metadata.fee_ids || "";
  const feeIds = feeIdsRaw ? String(feeIdsRaw).split(",").map(s => s.trim()).filter(Boolean) : [];

  if (!studentId || feeIds.length === 0) {
    return { updatedData: data, result: { updated: false, reason: "missing metadata" } };
  }

  // Idempotency — same payment ID already recorded
  const alreadyProcessed = (data.fees || []).some(f => feeIds.includes(f.id) && f.gatewayRef === paymentId);
  if (alreadyProcessed) {
    return { updatedData: data, result: { updated: false, reason: "already processed", duplicate: true } };
  }

  // Guard — fee already paid via different channel (manual, Stripe, etc.)
  const alreadyPaid = (data.fees || []).filter(f => feeIds.includes(f.id) && f.status === "Paid");
  if (alreadyPaid.length > 0) {
    return { updatedData: data, result: { updated: false, reason: "fee already paid via different channel", duplicate: true } };
  }

  const student = (data.students || []).find(s => s.id === studentId);
  if (!student) {
    return { updatedData: data, result: { updated: false, reason: "student not found" } };
  }

  const today = new Date().toISOString().slice(0, 10);
  const receiptNo = `RCP-${Date.now().toString(36).toUpperCase()}`;
  const paidFees = [];

  const updatedFees = (data.fees || []).map(f => {
    if (!feeIds.includes(f.id)) return f;
    const remaining = (f.amount || 0) - (f.paid || 0);
    paidFees.push({ ...f, amountJustPaid: remaining });
    return {
      ...f,
      paid: (f.paid || 0) + remaining,
      status: "Paid",
      paidDate: today,
      method: "Airwallex",
      gatewayRef: paymentId,
      receiptNo,
    };
  });

  const firstFee = paidFees[0];
  const prog = (data.programs || []).find(p => p.id === firstFee?.programId);
  const be = prog ? (data.billingEntities || []).find(e => e.id === prog.billingEntityId) : null;

  const settlementAmount = Number(amount);
  const settlementCurrency = currency;
  const entityCode = be?.country || null;

  const coa = data.chartOfAccounts || [];
  const cashAcct = coa.find(a =>
    a.type === "Asset" && /cash|bank/i.test(a.name || "")
  ) || coa.find(a => a.code === "1000") || { code: "1000", name: "Cash & Bank" };
  const arAcct = coa.find(a =>
    a.type === "Asset" && /receivable/i.test(a.name || "")
  ) || coa.find(a => a.code === "1100") || { code: "1100", name: "Accounts Receivable — Student Fees" };

  const je = {
    id: `JE-${Date.now()}`,
    date: today,
    description: `Airwallex payment — ${student.firstName} ${student.lastName} (${receiptNo})`,
    reference: paymentId,
    entity: entityCode,
    billingEntityId: prog?.billingEntityId || "",
    currency: settlementCurrency,
    status: "Posted",
    source: "airwallex-webhook",
    pendingReconciliation: true,
    fxPending: {
      originalCurrency: settlementCurrency,
      originalAmount: settlementAmount,
      settledAt: null,
    },
    lines: [
      { accountCode: cashAcct.code, account: cashAcct.code, accountName: cashAcct.name, debit: settlementAmount, credit: 0 },
      { accountCode: arAcct.code, account: arAcct.code, accountName: arAcct.name, debit: 0, credit: settlementAmount },
    ],
    createdAt: new Date().toISOString(),
  };

  const updatedData = {
    ...data,
    fees: updatedFees,
    journalEntries: [...(data.journalEntries || []), je],
  };

  return {
    updatedData,
    result: { updated: true, receiptNo, feeIds, jeId: je.id, paidFeesCount: paidFees.length },
  };
}
