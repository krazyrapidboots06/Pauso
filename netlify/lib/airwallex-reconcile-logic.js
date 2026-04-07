export function extractSettlement(record, source) {
  const settlementCurrency = record.settlement_currency || record.currency || null;
  const settlementAmount = record.settlement_amount || record.net_settlement_amount || record.net || record.amount || null;
  const fee = record.fee || record.total_fee || record.airwallex_fee || 0;
  const fxRate = record.fx_rate || record.client_rate || null;
  const currencyPair = record.currency_pair || null;
  const settledAt = record.settled_at || record.created_at || null;
  const status = record.status || null;
  return {
    settlementCurrency,
    settlementAmount: settlementAmount != null ? Number(settlementAmount) : null,
    fee: Number(fee || 0),
    fxRate: fxRate != null ? Number(fxRate) : null,
    currencyPair, settledAt, status, source,
  };
}

export function applyReconciliation(je, settlement, coa) {
  if (!settlement.settlementAmount || !settlement.settlementCurrency) {
    return { updated: false, reason: "incomplete settlement data" };
  }
  const fee = Number(settlement.fee || 0);
  const grossAmount = Number(settlement.settlementAmount) + fee;
  const newCurrency = settlement.settlementCurrency;
  const updatedLines = (je.lines || []).map(line => {
    const origDebit = Number(line.debit || 0);
    const origCredit = Number(line.credit || 0);
    return { ...line, debit: origDebit > 0 ? grossAmount : 0, credit: origCredit > 0 ? grossAmount : 0 };
  });
  const updatedJE = {
    ...je, currency: newCurrency, lines: updatedLines,
    pendingReconciliation: false, reconciledAt: new Date().toISOString(),
    fxPending: { ...(je.fxPending || {}), settledAt: settlement.settledAt },
    fxDetails: {
      originalCurrency: je.fxPending?.originalCurrency || je.currency,
      originalAmount: je.fxPending?.originalAmount || null,
      settlementCurrency: newCurrency, settlementAmount: grossAmount,
      netAmount: Number(settlement.settlementAmount),
      fxRate: settlement.fxRate, currencyPair: settlement.currencyPair,
      fee, source: settlement.source,
    },
  };
  let feeJE = null;
  if (fee > 0) {
    const cashAcct = (coa || []).find(a => a.type === "Asset" && /cash|bank/i.test(a.name || "")) || { code: "1000", name: "Cash & Bank" };
    const feeAcct = (coa || []).find(a => a.type === "Expense" && (/processing|payment|gateway|merchant|bank.*charge|transaction/i.test(a.name || ""))) ||
      (coa || []).find(a => a.type === "Expense" && /fee/i.test(a.name || "")) ||
      (coa || []).find(a => a.type === "Expense") || { code: "5900", name: "Payment Processing Fees" };
    feeJE = {
      id: `JE-${Date.now()}-FEE`, date: new Date().toISOString().slice(0, 10),
      description: `Airwallex fee — ${je.reference}`,
      reference: je.reference, entity: je.entity, billingEntityId: je.billingEntityId,
      currency: newCurrency, status: "Posted", source: "airwallex-reconcile",
      lines: [
        { accountCode: feeAcct.code, account: feeAcct.code, accountName: feeAcct.name, debit: fee, credit: 0 },
        { accountCode: cashAcct.code, account: cashAcct.code, accountName: cashAcct.name, debit: 0, credit: fee },
      ],
      relatedJEId: je.id, createdAt: new Date().toISOString(),
    };
  }
  return { updated: true, updatedJE, feeJE, settlement };
}
