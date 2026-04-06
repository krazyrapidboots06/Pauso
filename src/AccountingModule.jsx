// AccountingModule.jsx — Chart of Accounts, Balance Sheet, Financial Summary, Journal Entries
// Extracted as separate module for ADVEX SMS
import { useState, useMemo } from "react";
import ChartOfAccountsModule from "./ChartOfAccountsModule.jsx";
import JournalEntryModule from "./JournalEntryModule.jsx";

// (Category → COA mapping now in JournalEntryModule.jsx)

// ═══════════════════════════════════════════════════
//  EXPORT HELPERS — CSV + Print
// ═══════════════════════════════════════════════════
const downloadCSV = (filename, headers, rows, meta) => {
  const bom = "\uFEFF"; // UTF-8 BOM for Excel
  const metaLines = meta ? meta.map(m => m.join(",")).join("\n") + "\n\n" : "";
  const headerLine = headers.join(",");
  const dataLines = rows.map(r => r.map(cell => {
    const s = String(cell ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
  const csv = bom + metaLines + headerLine + "\n" + dataLines;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};

const printReport = (title, subtitle, tableHtml) => {
  const w = window.open("", "_blank", "width=900,height=700");
  w.document.write(`<!DOCTYPE html><html><head><title>${title}</title>
    <style>
      body { font-family: -apple-system, 'Segoe UI', sans-serif; margin: 40px; color: #1a1a1a; }
      h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 14px; font-weight: 400; color: #666; margin: 0 0 20px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { background: #f5f5f5; font-weight: 600; text-align: left; padding: 8px; border-bottom: 2px solid #ddd; }
      td { padding: 6px 8px; border-bottom: 1px solid #eee; }
      .text-right { text-align: right; }
      .text-mono { font-family: monospace; }
      .total-row { font-weight: 700; background: #f9f9f9; border-top: 2px solid #333; }
      .section-header { background: #edf2f7; font-weight: 600; color: #4a5568; }
      .badge { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 10px; font-weight: 600; }
      .meta { font-size: 11px; color: #888; margin-bottom: 4px; }
      @media print { body { margin: 20px; } }
    </style>
  </head><body>
    <h1>${title}</h1><h2>${subtitle}</h2>
    <div class="meta">Generated: ${new Date().toLocaleString()}</div>
    ${tableHtml}
    <script>window.print();<\/script>
  </body></html>`);
  w.document.close();
};

// ═══════════════════════════════════════════════════
//  ENTITY / CURRENCY HELPERS
// ═══════════════════════════════════════════════════
const ENTITY_CURRENCIES = { TH: "THB", HK: "HKD" };
const ENTITY_NAMES = { TH: "ADVEX Thailand", HK: "ADVEX Hong Kong" };
const CURRENCY_SYMBOLS = { THB: "฿", HKD: "HK$" };
const FEE_EXCLUDED_STATUSES = ["Cancelled", "Written Off"]; // excluded from AR/Revenue accrual
const getEntityCurrency = (entityCode) => ENTITY_CURRENCIES[entityCode] || "THB";
const getCurrencySymbol = (currency) => CURRENCY_SYMBOLS[currency] || "฿";
const formatEntityCurrency = (amount, currency) => {
  const sym = getCurrencySymbol(currency);
  return `${sym}${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// ═══════════════════════════════════════════════════
//  SCHEMA HELPERS — backward-compat for mixed JE formats
//  (supports both new `entity`/`accountCode` and old `billingEntityId`/`account`)
// ═══════════════════════════════════════════════════

// Resolve a JE's entity code ("TH" | "HK" | "all" | null)
// New format: je.entity === "TH"|"HK"|"all"
// Old format: je.billingEntityId === "BE-001" (look up via billingEntities → country)
const getJEEntityCode = (je, billingEntities) => {
  if (!je) return null;
  if (je.entity === "all") return "all";
  if (je.entity) return je.entity;
  if (je.billingEntityId) {
    const be = (billingEntities || []).find(e => e.id === je.billingEntityId);
    return be?.country || null;
  }
  return null; // unassigned — treated as "all entities"
};

// Read a JE line's account code from either `accountCode` (new) or `account` (old)
const getLineAccountCode = (line) => line?.accountCode || line?.account || "";

// Resolve fee's entity code via fee → program → billingEntity → country
const getFeeEntityCode = (fee, programs, billingEntities) => {
  const prog = (programs || []).find(p => p.id === fee?.programId);
  if (!prog) return null;
  const be = (billingEntities || []).find(e => e.id === prog.billingEntityId);
  return be?.country || null;
};

// Resolve student's entity code via student → program → billingEntity → country
const getStudentEntityCode = (student, programs, billingEntities) => {
  const progId = student?.programId || student?.enrollment?.programId;
  if (!progId) return null;
  const prog = (programs || []).find(p => p.id === progId);
  if (!prog) return null;
  const be = (billingEntities || []).find(e => e.id === prog.billingEntityId);
  return be?.country || null;
};

// JE "Posted" filter — accepts explicit "Posted" AND backward-compat: no status field at all
// (Rejects explicit Draft/Voided; accepts undefined/null/"Posted"/"SUCCESS")
const isJEPosted = (je) => {
  if (!je?.status) return true; // backward compat for JEs without status field
  return je.status === "Posted" || je.status === "SUCCESS";
};

// Check if a JE is pending FX reconciliation (from Airwallex webhook)
const isJEPendingReconciliation = (je) => {
  return je?.pendingReconciliation === true;
};

const EntitySelector = ({ entity, setEntity, billingEntities, consolidated }) => (
  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
    {[
      { key: "TH", label: "🇹🇭 ADVEX Thailand (THB)" },
      { key: "HK", label: "🇭🇰 ADVEX Hong Kong (HKD)" },
      ...(consolidated ? [{ key: "consolidated", label: "📊 Consolidated" }] : []),
    ].map(e => (
      <button key={e.key} className={`btn btn-sm ${entity === e.key ? "btn-primary" : "btn-ghost"}`} onClick={() => setEntity(e.key)} style={{ fontSize: 12 }}>{e.label}</button>
    ))}
  </div>
);

const BalanceSheetTab = ({ data }) => {
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().slice(0, 10));
  const [entity, setEntity] = useState("TH");
  const [consolCurrency, setConsolCurrency] = useState("THB"); // for consolidated view

  const activeCurrency = entity === "consolidated" ? consolCurrency : getEntityCurrency(entity);
  const fmtC = (amount) => formatEntityCurrency(amount, activeCurrency);

  const sheet = useMemo(() => {
    const fees = data.fees || [];
    const je = (data.journalEntries || []).filter(e => isJEPosted(e) && e.date <= asOfDate);
    const coa = data.chartOfAccounts || [];

    // Entity filter — resolves through billingEntities relationships (backward compat)
    const filterJEByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(item => {
        const code = getJEEntityCode(item, data.billingEntities);
        return code === "all" || code === entity || code === null; // null = unassigned, include as fallback
      });
    };
    const filterFeesByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(fee => {
        const code = getFeeEntityCode(fee, data.programs, data.billingEntities);
        return code === entity || code === null;
      });
    };

    const filteredJE = filterJEByEntity(je);
    const filteredFees = filterFeesByEntity(fees).filter(f => !FEE_EXCLUDED_STATUSES.includes(f.status));

    // Build account balances from journal entry lines
    const acctBalances = {};
    filteredJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        if (!code) return;
        if (!acctBalances[code]) acctBalances[code] = { debit: 0, credit: 0 };
        acctBalances[code].debit += Number(line.debit || 0);
        acctBalances[code].credit += Number(line.credit || 0);
      });
    });

    // Get balance for an account code (normal balance direction)
    const getBalance = (code) => {
      const b = acctBalances[code];
      if (!b) return 0;
      const acct = coa.find(a => a.code === code);
      const type = acct?.type || "Asset";
      // Assets & Expenses: Debit-normal → balance = debit - credit
      // Liabilities, Equity, Revenue: Credit-normal → balance = credit - debit
      if (type === "Asset" || type === "Expense") return b.debit - b.credit;
      return b.credit - b.debit;
    };

    // Sum balances by account type
    const sumByType = (type) => {
      return coa.filter(a => a.type === type && a.status === "Active").reduce((s, a) => s + getBalance(a.code), 0);
    };

    // Specific named balances
    const cash = getBalance("1000"); // Cash & Bank
    const ar = filteredFees.reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0); // AR from fees (more accurate)
    const otherAssets = sumByType("Asset") - cash - ar; // remaining assets
    const totalAssets = cash + ar + (otherAssets > 0 ? otherAssets : 0);

    const ap = getBalance("2000");
    const deferredRevenue = getBalance("2100");
    const commissionPayable = getBalance("2200");
    const otherLiabilities = sumByType("Liability") - ap - deferredRevenue - commissionPayable;
    const totalLiabilities = ap + deferredRevenue + commissionPayable + (otherLiabilities > 0 ? otherLiabilities : 0);

    const ownerEquity = getBalance("3000");

    // Fee Revenue Accrual: AR from fees is on the Assets side, so we must recognize
    // matching Revenue on the Equity side (accrual basis: revenue recognized when invoiced).
    // Paid fees already have Revenue via transaction→JE, so only the UNPAID portion (= AR) is accrued here.
    const feeRevenueAccrual = ar;

    const jeRevenue = sumByType("Revenue");
    const jeExpense = sumByType("Expense");
    const totalRevenue = jeRevenue + feeRevenueAccrual;
    const totalExpense = jeExpense;
    const retainedEarnings = totalRevenue - totalExpense; // P&L → equity
    const totalEquity = ownerEquity + retainedEarnings;

    return { cash, ar, otherAssets, totalAssets, ap, deferredRevenue, commissionPayable, otherLiabilities, totalLiabilities, ownerEquity, retainedEarnings, totalEquity, totalRevenue, totalExpense, feeRevenueAccrual };
  }, [data, asOfDate, entity]);

  const Row = ({ label, amount, bold, indent, color }) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid var(--border-soft)", fontSize: 13, fontWeight: bold ? 700 : 400, paddingLeft: indent ? 20 : 0, color: color || "inherit" }}>
      <span>{label}</span>
      <span style={{ fontFamily: "monospace" }}>{fmtC(amount)}</span>
    </div>
  );

  const SectionHeader = ({ title, color }) => (
    <div style={{ fontSize: 13, fontWeight: 700, color: color || "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.5px", padding: "12px 0 6px", borderBottom: "2px solid " + (color || "var(--border-default)") }}>
      {title}
    </div>
  );

  const balanced = Math.abs(sheet.totalAssets - (sheet.totalLiabilities + sheet.totalEquity)) < 1;

  return (
    <div>
      {/* Controls row: entity + date + balance check */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <EntitySelector entity={entity} setEntity={setEntity} billingEntities={data.billingEntities} consolidated />
          {entity === "consolidated" && (
            <select value={consolCurrency} onChange={e => setConsolCurrency(e.target.value)} style={{ padding: "5px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12 }}>
              <option value="THB">Display in THB (฿)</option>
              <option value="HKD">Display in HKD (HK$)</option>
            </select>
          )}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 2 }}>AS OF</div>
            <input type="date" value={asOfDate} onChange={e => setAsOfDate(e.target.value)} style={{ padding: "5px 10px", border: "1px solid var(--border-default)", borderRadius: 6, background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: 12 }} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 6, background: "var(--accent-blue-soft)", color: "var(--accent-blue)" }}>
            {activeCurrency}
          </span>
          <div style={{ padding: "5px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700, background: balanced ? "rgba(16,185,129,0.12)" : "rgba(244,63,94,0.12)", color: balanced ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
            {balanced ? "✓ Balanced" : "⚠ Not Balanced"}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* LEFT — Assets */}
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20 }}>
          <SectionHeader title="Assets" color="var(--accent-blue)" />
          <div style={{ padding: "8px 0" }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", padding: "8px 0 4px" }}>Current Assets</div>
            <Row label="Cash & Bank" amount={sheet.cash} indent />
            <Row label="Accounts Receivable (Student Fees)" amount={sheet.ar} indent />
            {sheet.otherAssets > 0 && <Row label="Other Assets" amount={sheet.otherAssets} indent />}
          </div>
          <Row label="TOTAL ASSETS" amount={sheet.totalAssets} bold color="var(--accent-blue)" />
        </div>

        {/* RIGHT — Liabilities + Equity */}
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20 }}>
          <SectionHeader title="Liabilities" color="var(--accent-amber)" />
          <div style={{ padding: "8px 0" }}>
            <Row label="Accounts Payable" amount={sheet.ap} indent />
            <Row label="Deferred Revenue" amount={sheet.deferredRevenue} indent />
            {sheet.commissionPayable > 0 && <Row label="Agency Commission Payable" amount={sheet.commissionPayable} indent />}
            {sheet.otherLiabilities > 0 && <Row label="Other Liabilities" amount={sheet.otherLiabilities} indent />}
          </div>
          <Row label="Total Liabilities" amount={sheet.totalLiabilities} bold color="var(--accent-amber)" />

          <SectionHeader title="Equity" color="var(--accent-emerald)" />
          <div style={{ padding: "8px 0" }}>
            <Row label="Owner's Equity / Capital" amount={sheet.ownerEquity} indent />
            <Row label="Retained Earnings (Net Income)" amount={sheet.retainedEarnings} indent />
            {sheet.feeRevenueAccrual > 0 && (
              <div style={{ fontSize: 11, color: "var(--text-muted)", padding: "2px 0 2px 20px", fontStyle: "italic" }}>
                incl. Accrued Fee Revenue (invoiced, not yet collected): {fmtC(sheet.feeRevenueAccrual)}
              </div>
            )}
          </div>
          <Row label="Total Equity" amount={sheet.totalEquity} bold color="var(--accent-emerald)" />

          <div style={{ marginTop: 12, borderTop: "2px solid var(--border-default)", paddingTop: 8 }}>
            <Row label="TOTAL LIABILITIES + EQUITY" amount={sheet.totalLiabilities + sheet.totalEquity} bold />
          </div>
        </div>
      </div>

      {/* Export buttons */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, marginBottom: 8 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => {
          const entityLabel = entity === "consolidated" ? "Consolidated" : (ENTITY_NAMES[entity] || entity);
          downloadCSV(`BalanceSheet_${entityLabel}_${asOfDate}.csv`,
            ["Section", "Account", "Amount"],
            [["ASSETS", "Cash & Bank", sheet.cash.toFixed(2)], ["ASSETS", "Accounts Receivable", sheet.ar.toFixed(2)],
             ...(sheet.otherAssets > 0 ? [["ASSETS", "Other Assets", sheet.otherAssets.toFixed(2)]] : []),
             ["ASSETS", "TOTAL ASSETS", sheet.totalAssets.toFixed(2)],
             ["LIABILITIES", "Accounts Payable", sheet.ap.toFixed(2)], ["LIABILITIES", "Deferred Revenue", sheet.deferredRevenue.toFixed(2)],
             ...(sheet.commissionPayable > 0 ? [["LIABILITIES", "Commission Payable", sheet.commissionPayable.toFixed(2)]] : []),
             ["LIABILITIES", "TOTAL LIABILITIES", sheet.totalLiabilities.toFixed(2)],
             ["EQUITY", "Owner's Equity", sheet.ownerEquity.toFixed(2)], ["EQUITY", "Retained Earnings", sheet.retainedEarnings.toFixed(2)],
             ...(sheet.feeRevenueAccrual > 0 ? [["EQUITY", "  incl. Accrued Fee Revenue", sheet.feeRevenueAccrual.toFixed(2)]] : []),
             ["EQUITY", "TOTAL EQUITY", sheet.totalEquity.toFixed(2)],
             ["", "TOTAL LIABILITIES + EQUITY", (sheet.totalLiabilities + sheet.totalEquity).toFixed(2)]],
            [["ADVEX Management School — Balance Sheet"], ["Entity:", entityLabel], ["As of:", asOfDate], ["Currency:", activeCurrency]]
          );
        }}>📥 Export CSV</button>
        <button className="btn btn-sm btn-ghost" onClick={() => {
          const entityLabel = entity === "consolidated" ? "Consolidated" : (ENTITY_NAMES[entity] || entity);
          const row = (label, amount, cls) => `<tr${cls ? ` class="${cls}"` : ""}><td>${label}</td><td class="text-right text-mono">${fmtC(amount)}</td></tr>`;
          printReport(`Balance Sheet — ${entityLabel}`, `As of: ${asOfDate} | Currency: ${activeCurrency}`,
            `<table><thead><tr><th>Account</th><th class="text-right">Amount</th></tr></thead><tbody>`
            + `<tr class="section-header"><td colspan="2">ASSETS</td></tr>`
            + row("Cash & Bank", sheet.cash) + row("Accounts Receivable", sheet.ar)
            + (sheet.otherAssets > 0 ? row("Other Assets", sheet.otherAssets) : "")
            + row("TOTAL ASSETS", sheet.totalAssets, "total-row")
            + `<tr class="section-header"><td colspan="2">LIABILITIES</td></tr>`
            + row("Accounts Payable", sheet.ap) + row("Deferred Revenue", sheet.deferredRevenue)
            + (sheet.commissionPayable > 0 ? row("Commission Payable", sheet.commissionPayable) : "")
            + row("TOTAL LIABILITIES", sheet.totalLiabilities, "total-row")
            + `<tr class="section-header"><td colspan="2">EQUITY</td></tr>`
            + row("Owner's Equity", sheet.ownerEquity) + row("Retained Earnings", sheet.retainedEarnings)
            + (sheet.feeRevenueAccrual > 0 ? `<tr><td style="padding-left:20px;font-style:italic;font-size:11px;color:#888">incl. Accrued Fee Revenue</td><td class="text-right text-mono" style="font-size:11px;color:#888">${fmtC(sheet.feeRevenueAccrual)}</td></tr>` : "")
            + row("TOTAL EQUITY", sheet.totalEquity, "total-row")
            + `<tr class="total-row"><td>TOTAL LIABILITIES + EQUITY</td><td class="text-right text-mono">${fmtC(sheet.totalLiabilities + sheet.totalEquity)}</td></tr>`
            + `</tbody></table>`
          );
        }}>🖨️ Print / PDF</button>
      </div>

      <div style={{ padding: "10px 14px", background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 8, fontSize: 12, color: "var(--text-secondary)" }}>
        💡 Balances are computed from posted journal entries (double-entry). AR is from unpaid student fees; matching revenue is accrued automatically (accrual basis). Functional currency: ADVEX Thailand = THB, ADVEX Hong Kong = HKD.
      </div>
    </div>
  );
};


// ═══════════════════════════════════════════════════
//  FINANCIAL SUMMARY
// ═══════════════════════════════════════════════════
const FinancialSummaryTab = ({ data }) => {
  const now = new Date();
  const [period, setPeriod] = useState("month");
  const [entity, setEntity] = useState("TH");
  const [consolCurrency, setConsolCurrency] = useState("THB");

  const activeCurrency = entity === "consolidated" ? consolCurrency : getEntityCurrency(entity);
  const fmtC = (amount) => formatEntityCurrency(amount, activeCurrency);

  const summary = useMemo(() => {
    const fees = data.fees || [];
    const je = (data.journalEntries || []).filter(isJEPosted);
    const coa = data.chartOfAccounts || [];

    // Entity filter — resolves through billingEntities relationships (backward compat)
    const filterJEByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(item => {
        const code = getJEEntityCode(item, data.billingEntities);
        return code === "all" || code === entity || code === null;
      });
    };
    const filterFeesByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(fee => {
        const code = getFeeEntityCode(fee, data.programs, data.billingEntities);
        return code === entity || code === null;
      });
    };

    const filteredJE = filterJEByEntity(je);
    const filteredFees = filterFeesByEntity(fees).filter(f => !FEE_EXCLUDED_STATUSES.includes(f.status));

    // Separate JEs:
    //   - pendingFxJE  = JEs awaiting Airwallex settlement reconciliation (pendingReconciliation === true)
    //   - nativeJE     = everything else, but only include in sums when currency matches entity
    // Bank transfer JEs with manual FX conversion have currency already matching entity, so they go to nativeJE.
    // Airwallex webhook JEs with pendingReconciliation=true are excluded from main totals until reconciled.
    const pendingFxJE = filteredJE.filter(e => e.pendingReconciliation === true);
    const nonPendingJE = filteredJE.filter(e => !e.pendingReconciliation);
    // For main P&L totals, only include JEs whose currency matches the active entity currency
    // (defensive: any cross-currency JE that isn't flagged for reconciliation is excluded from sums
    //  but still visible in the Journal Entries tab)
    const nativeJE = nonPendingJE.filter(e => !e.currency || e.currency === activeCurrency);

    // Period filter
    let startDate;
    if (period === "month") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    } else if (period === "quarter") {
      const qm = Math.floor(now.getMonth() / 3) * 3;
      startDate = new Date(now.getFullYear(), qm, 1).toISOString().slice(0, 10);
    } else if (period === "year") {
      startDate = new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);
    } else {
      startDate = "2000-01-01";
    }

    // Helper: sum revenue/expense from JE lines
    const coaMap = {};
    coa.forEach(a => { coaMap[a.code] = a; });

    const sumFromJE = (entries, accountType) => {
      let total = 0;
      entries.forEach(entry => {
        (entry.lines || []).forEach(line => {
          const code = getLineAccountCode(line);
          const acct = coaMap[code];
          if (acct?.type === accountType) {
            // Revenue: credit-normal; Expense: debit-normal
            if (accountType === "Revenue") total += Number(line.credit || 0) - Number(line.debit || 0);
            else total += Number(line.debit || 0) - Number(line.credit || 0);
          }
        });
      });
      return total;
    };

    // Main totals only from native-currency JEs (pending FX shown separately)
    const periodJE = nativeJE.filter(e => e.date >= startDate);
    const periodIncome = sumFromJE(periodJE, "Revenue");
    const periodExpense = sumFromJE(periodJE, "Expense");

    // Fee Revenue Accrual: unpaid fees represent invoiced revenue not yet in JEs
    const feeRevenueAccrual = filteredFees.reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);
    const adjustedIncome = periodIncome + feeRevenueAccrual;
    const netIncome = adjustedIncome - periodExpense;

    // All-time cash balance from JE — check both accountCode & account (backward compat)
    // Match any cash-type account by COA lookup, fallback to literal "1000"
    let cashBalance = 0;
    nativeJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        const acct = coaMap[code];
        const isCash = code === "1000" || /cash|bank/i.test(acct?.name || "");
        if (isCash && acct?.type === "Asset") {
          cashBalance += Number(line.debit || 0) - Number(line.credit || 0);
        }
      });
    });

    // AR from fees
    const arTotal = filteredFees.reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);
    const arOverdue = filteredFees.filter(f => f.status === "Overdue").reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);

    // Collection rate
    const totalBilled = filteredFees.reduce((s, f) => s + Number(f.amount || 0), 0);
    const totalCollected = filteredFees.reduce((s, f) => s + Number(f.paid || 0), 0);
    const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

    // Revenue breakdown by COA account name
    const incomeCats = {};
    periodJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        const acct = coaMap[code];
        if (acct?.type === "Revenue" && Number(line.credit || 0) > 0) {
          const name = acct.name || code;
          incomeCats[name] = (incomeCats[name] || 0) + Number(line.credit || 0);
        }
      });
    });

    // Expense breakdown by COA account name
    const expenseCats = {};
    periodJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        const acct = coaMap[code];
        if (acct?.type === "Expense" && Number(line.debit || 0) > 0) {
          const name = acct.name || code;
          expenseCats[name] = (expenseCats[name] || 0) + Number(line.debit || 0);
        }
      });
    });

    // Monthly trend (last 6 months) — native JE only
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStart = d.toISOString().slice(0, 7);
      const mJE = nativeJE.filter(e => e.date.startsWith(mStart));
      const mIn = sumFromJE(mJE, "Revenue");
      const mOut = sumFromJE(mJE, "Expense");
      monthlyTrend.push({
        label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        income: mIn, expense: mOut, net: mIn - mOut
      });
    }

    // Students stats — filter by entity via program lookup
    const students = data.students || [];
    const entityStudents = entity === "consolidated"
      ? students
      : students.filter(s => {
          const code = getStudentEntityCode(s, data.programs, data.billingEntities);
          return code === entity || code === null;
        });
    const activeStudents = entityStudents.filter(s => s.status === "Active" || s.status === "Enrolled").length;
    const totalStudents = entityStudents.length;

    // Pending FX reconciliation summary — group by original currency
    const pendingFxSummary = {};
    pendingFxJE.forEach(e => {
      const curr = e.currency || "UNKNOWN";
      if (!pendingFxSummary[curr]) pendingFxSummary[curr] = { count: 0, total: 0, entries: [] };
      // Sum "cash in" amount (debit to cash-like accounts)
      let cashIn = 0;
      (e.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        const acct = coaMap[code];
        const isCash = code === "1000" || /cash|bank/i.test(acct?.name || "");
        if (isCash) cashIn += Number(line.debit || 0);
      });
      pendingFxSummary[curr].count += 1;
      pendingFxSummary[curr].total += cashIn;
      pendingFxSummary[curr].entries.push(e);
    });

    return { periodIncome: adjustedIncome, periodExpense, netIncome, cashBalance, arTotal, arOverdue, collectionRate, incomeCats, expenseCats, monthlyTrend, activeStudents, totalStudents, feeRevenueAccrual, pendingFxSummary, pendingFxCount: pendingFxJE.length };
  }, [data, period, entity, activeCurrency]);

  const StatCard = ({ label, value, color, sub }) => (
    <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: "18px 20px" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || "var(--text-primary)" }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>{sub}</div>}
    </div>
  );

  const maxBar = Math.max(...summary.monthlyTrend.map(m => Math.max(m.income, m.expense)), 1);

  const periodLabels = { month: "This Month", quarter: "This Quarter", year: "This Year", all: "All Time" };

  // Airwallex reconciliation handler
  const [reconciling, setReconciling] = useState(false);
  const [reconcileResult, setReconcileResult] = useState(null);
  const handleReconcile = async () => {
    if (reconciling) return;
    setReconciling(true);
    setReconcileResult(null);
    try {
      const res = await fetch("/.netlify/functions/airwallex-reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reconcile" }),
      });
      const result = await res.json();
      setReconcileResult(result);
      if (result.reconciled > 0) {
        // Reload page to refresh JE data (blobs were updated server-side)
        setTimeout(() => window.location.reload(), 2000);
      }
    } catch (e) {
      setReconcileResult({ error: e.message });
    } finally {
      setReconciling(false);
    }
  };

  return (
    <div>
      {/* Entity selector + Period selector */}
      <div style={{ display: "flex", gap: 16, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
        <EntitySelector entity={entity} setEntity={setEntity} billingEntities={data.billingEntities} consolidated />
        {entity === "consolidated" && (
          <select value={consolCurrency} onChange={e => setConsolCurrency(e.target.value)} style={{ padding: "5px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12 }}>
            <option value="THB">Display in THB (฿)</option>
            <option value="HKD">Display in HKD (HK$)</option>
          </select>
        )}
        <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 6, background: "var(--accent-blue-soft)", color: "var(--accent-blue)" }}>{activeCurrency}</span>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", gap: 4 }}>
          {Object.entries(periodLabels).map(([k, label]) => (
            <button key={k} className={`btn btn-sm ${period === k ? "btn-primary" : "btn-ghost"}`} onClick={() => setPeriod(k)}>{label}</button>
          ))}
        </div>
      </div>

      {/* Pending FX Reconciliation banner */}
      {summary.pendingFxCount > 0 && (
        <div style={{ background: "var(--accent-amber-soft, #FEF3C7)", border: "1px solid var(--accent-amber, #F59E0B)", borderRadius: 12, padding: "14px 18px", marginBottom: 16, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div style={{ fontSize: 22 }}>⏳</div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#92400E", marginBottom: 2 }}>
              {summary.pendingFxCount} รายการ รอ reconcile จาก Airwallex
            </div>
            <div style={{ fontSize: 12, color: "#78350F" }}>
              รายการเหล่านี้บันทึกในสกุลเงินต้นทาง (ไม่นับรวมในยอด {activeCurrency}) · กด reconcile เพื่อดึง rate จริงจาก Airwallex:
              {" "}
              {Object.entries(summary.pendingFxSummary).map(([curr, s]) => (
                <span key={curr} style={{ fontWeight: 600, marginLeft: 6 }}>
                  {formatEntityCurrency(s.total, curr)} ({s.count})
                </span>
              ))}
            </div>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleReconcile}
            disabled={reconciling}
            style={{ whiteSpace: "nowrap" }}
          >
            {reconciling ? "⏳ Reconciling…" : "🔄 Reconcile with Airwallex"}
          </button>
        </div>
      )}
      {reconcileResult && (
        <div style={{ background: reconcileResult.error ? "#FEE2E2" : "#D1FAE5", border: `1px solid ${reconcileResult.error ? "#DC2626" : "#059669"}`, borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 12 }}>
          {reconcileResult.error
            ? <>❌ <strong>Reconcile failed:</strong> {reconcileResult.error}</>
            : <>✅ <strong>Reconcile complete:</strong> {reconcileResult.reconciled || 0} reconciled, {reconcileResult.stillPending || 0} still pending, {(reconcileResult.errors || []).length} errors{reconcileResult.reconciled > 0 && " — refreshing…"}</>
          }
        </div>
      )}

      {/* Key metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
        <StatCard label="Revenue" value={fmtC(summary.periodIncome)} color="var(--accent-emerald)" sub={periodLabels[period]} />
        <StatCard label="Expenses" value={fmtC(summary.periodExpense)} color="var(--accent-rose)" sub={periodLabels[period]} />
        <StatCard label="Net Income" value={fmtC(summary.netIncome)} color={summary.netIncome >= 0 ? "var(--accent-emerald)" : "var(--accent-rose)"} sub={summary.netIncome >= 0 ? "Profit" : "Loss"} />
        <StatCard label="Cash Balance" value={fmtC(summary.cashBalance)} color="var(--accent-blue)" sub="All-time cumulative" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
        <StatCard label="AR Outstanding" value={fmtC(summary.arTotal)} color="var(--accent-amber)" sub={`${fmtC(summary.arOverdue)} overdue`} />
        <StatCard label="Collection Rate" value={summary.collectionRate + "%"} color={summary.collectionRate >= 80 ? "var(--accent-emerald)" : "var(--accent-amber)"} sub="Billed vs collected" />
        <StatCard label="Active Students" value={summary.activeStudents} sub={`${summary.totalStudents} total enrolled`} />
      </div>

      {/* Monthly trend chart */}
      <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20, marginBottom: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Monthly Trend (Last 6 Months)</div>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", height: 140 }}>
          {summary.monthlyTrend.map((m, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center" }}>
              <div style={{ display: "flex", gap: 3, justifyContent: "center", alignItems: "flex-end", height: 110 }}>
                <div style={{ width: 16, borderRadius: "4px 4px 0 0", background: "var(--accent-emerald)", height: Math.max(2, (m.income / maxBar) * 100) + "px", opacity: 0.7 }} title={`Income: ${fmtC(m.income)}`} />
                <div style={{ width: 16, borderRadius: "4px 4px 0 0", background: "var(--accent-rose)", height: Math.max(2, (m.expense / maxBar) * 100) + "px", opacity: 0.7 }} title={`Expense: ${fmtC(m.expense)}`} />
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 6 }}>{m.label}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 10, fontSize: 11, color: "var(--text-muted)" }}>
          <span>🟩 Income</span> <span>🟥 Expense</span>
        </div>
      </div>

      {/* Income & Expense breakdown side by side */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Income breakdown */}
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-emerald)", marginBottom: 12 }}>💰 Revenue Breakdown</div>
          {Object.entries(summary.incomeCats).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => (
            <div key={cat} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border-soft)", fontSize: 13 }}>
              <span>{cat}</span>
              <span style={{ fontFamily: "monospace", fontWeight: 600, color: "var(--accent-emerald)" }}>{fmtC(amt)}</span>
            </div>
          ))}
          {Object.keys(summary.incomeCats).length === 0 && !summary.feeRevenueAccrual && <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic" }}>No income recorded for this period</div>}
          {summary.feeRevenueAccrual > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border-soft)", fontSize: 13, fontStyle: "italic", color: "var(--text-muted)" }}>
              <span>Accrued Fee Revenue (invoiced)</span>
              <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{fmtC(summary.feeRevenueAccrual)}</span>
            </div>
          )}
        </div>

        {/* Expense breakdown */}
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-rose)", marginBottom: 12 }}>💸 Expense Breakdown</div>
          {Object.entries(summary.expenseCats).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => (
            <div key={cat} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border-soft)", fontSize: 13 }}>
              <span>{cat}</span>
              <span style={{ fontFamily: "monospace", fontWeight: 600, color: "var(--accent-rose)" }}>{fmtC(amt)}</span>
            </div>
          ))}
          {Object.keys(summary.expenseCats).length === 0 && <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic" }}>No expenses recorded for this period</div>}
        </div>
      </div>

      {/* Export buttons */}
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => {
          const entityLabel = entity === "consolidated" ? "Consolidated" : (ENTITY_NAMES[entity] || entity);
          const periodLabels = { month: "This Month", quarter: "This Quarter", year: "This Year", all: "All Time" };
          downloadCSV(`PL_${entityLabel}_${period}.csv`,
            ["Category", "Amount"],
            [...Object.entries(summary.incomeCats).map(([cat, amt]) => ["Revenue: " + cat, amt.toFixed(2)]),
             ...(summary.feeRevenueAccrual > 0 ? [["Revenue: Accrued Fee Revenue (invoiced)", summary.feeRevenueAccrual.toFixed(2)]] : []),
             ["TOTAL REVENUE", summary.periodIncome.toFixed(2)], [],
             ...Object.entries(summary.expenseCats).map(([cat, amt]) => ["Expense: " + cat, amt.toFixed(2)]),
             ["TOTAL EXPENSES", summary.periodExpense.toFixed(2)], [],
             ["NET INCOME", summary.netIncome.toFixed(2)], [],
             ["Cash Balance (all-time)", summary.cashBalance.toFixed(2)],
             ["AR Outstanding", summary.arTotal.toFixed(2)],
             ["Collection Rate", summary.collectionRate + "%"]],
            [["ADVEX Management School — Income Statement (P&L)"], ["Entity:", entityLabel], ["Period:", periodLabels[period] || period], ["Currency:", activeCurrency]]
          );
        }}>📥 Export CSV</button>
        <button className="btn btn-sm btn-ghost" onClick={() => {
          const entityLabel = entity === "consolidated" ? "Consolidated" : (ENTITY_NAMES[entity] || entity);
          const periodLabels = { month: "This Month", quarter: "This Quarter", year: "This Year", all: "All Time" };
          const row = (label, amount, cls) => `<tr${cls ? ` class="${cls}"` : ""}><td>${label}</td><td class="text-right text-mono">${fmtC(amount)}</td></tr>`;
          printReport(`Income Statement — ${entityLabel}`, `Period: ${periodLabels[period] || period} | Currency: ${activeCurrency}`,
            `<table><thead><tr><th>Category</th><th class="text-right">Amount</th></tr></thead><tbody>`
            + `<tr class="section-header"><td colspan="2">REVENUE</td></tr>`
            + Object.entries(summary.incomeCats).sort((a,b) => b[1]-a[1]).map(([cat, amt]) => row(cat, amt)).join("")
            + row("TOTAL REVENUE", summary.periodIncome, "total-row")
            + `<tr class="section-header"><td colspan="2">EXPENSES</td></tr>`
            + Object.entries(summary.expenseCats).sort((a,b) => b[1]-a[1]).map(([cat, amt]) => row(cat, amt)).join("")
            + row("TOTAL EXPENSES", summary.periodExpense, "total-row")
            + `<tr class="total-row"><td>NET INCOME</td><td class="text-right text-mono" style="color:${summary.netIncome >= 0 ? '#16a34a' : '#dc2626'}">${fmtC(summary.netIncome)}</td></tr>`
            + `</tbody></table>`
            + `<table style="margin-top:20px"><thead><tr><th>Key Metric</th><th class="text-right">Value</th></tr></thead><tbody>`
            + row("Cash Balance (all-time)", summary.cashBalance)
            + row("AR Outstanding", summary.arTotal)
            + `<tr><td>Collection Rate</td><td class="text-right">${summary.collectionRate}%</td></tr>`
            + `<tr><td>Active Students</td><td class="text-right">${summary.activeStudents}</td></tr>`
            + `</tbody></table>`
          );
        }}>🖨️ Print / PDF</button>
      </div>
    </div>
  );
};


// ═══════════════════════════════════════════════════
//  TRIAL BALANCE
// ═══════════════════════════════════════════════════
const TrialBalanceTab = ({ data }) => {
  const [entity, setEntity] = useState("TH");
  const [fromDate, setFromDate] = useState(() => new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));

  const activeCurrency = getEntityCurrency(entity === "consolidated" ? "TH" : entity);
  const fmtC = (amount) => formatEntityCurrency(amount, activeCurrency);

  const tb = useMemo(() => {
    const je = (data.journalEntries || []).filter(e => {
      if (!isJEPosted(e)) return false;
      if (e.date < fromDate || e.date > toDate) return false;
      if (entity === "consolidated") return true;
      const code = getJEEntityCode(e, data.billingEntities);
      return code === "all" || code === entity || code === null;
    });
    const coa = data.chartOfAccounts || [];

    // Accumulate debits/credits per account code
    const accts = {};
    je.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        if (!code) return;
        if (!accts[code]) accts[code] = { debit: 0, credit: 0 };
        accts[code].debit += Number(line.debit || 0);
        accts[code].credit += Number(line.credit || 0);
      });
    });

    // Build rows sorted by code, with COA metadata
    const rows = Object.entries(accts)
      .map(([code, totals]) => {
        const account = coa.find(a => a.code === code) || { code, name: code, type: "Unknown" };
        const isDebitNormal = account.type === "Asset" || account.type === "Expense";
        const balance = isDebitNormal ? totals.debit - totals.credit : totals.credit - totals.debit;
        return { ...account, ...totals, balance, isDebitNormal };
      })
      .filter(r => r.debit > 0 || r.credit > 0)
      .sort((a, b) => a.code.localeCompare(b.code));

    const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
    const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
    const balanced = Math.abs(totalDebit - totalCredit) < 0.01;

    return { rows, totalDebit, totalCredit, balanced, entryCount: je.length };
  }, [data, entity, fromDate, toDate]);

  const TYPE_COLORS = { Asset: "#378ADD", Liability: "#E24B4A", Equity: "#7F77DD", Revenue: "#1D9E75", Expense: "#BA7517", Unknown: "#94A3B8" };

  return (
    <div>
      {/* Controls */}
      <div style={{ display: "flex", gap: 16, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
        <EntitySelector entity={entity} setEntity={setEntity} billingEntities={data.billingEntities} consolidated />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 2 }}>FROM</div>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ padding: "4px 8px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12 }} />
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 2 }}>TO</div>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ padding: "4px 8px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12 }} />
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{tb.entryCount} journal entries</span>
        <div style={{
          padding: "5px 12px", borderRadius: 8, fontSize: 12, fontWeight: 700,
          background: tb.balanced ? "rgba(16,185,129,0.12)" : "rgba(244,63,94,0.12)",
          color: tb.balanced ? "var(--accent-emerald)" : "var(--accent-rose)",
        }}>
          {tb.balanced ? "✓ Balanced" : "⚠ Not Balanced"}
        </div>
      </div>

      {/* Table */}
      <div style={{ border: "1px solid var(--border-default)", borderRadius: 12, overflow: "hidden" }}>
        {/* Header */}
        <div style={{ display: "flex", padding: "10px 16px", background: "var(--bg-secondary)", fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "1px solid var(--border-default)" }}>
          <span style={{ width: 60 }}>Code</span>
          <span style={{ flex: 1 }}>Account</span>
          <span style={{ width: 60, textAlign: "center" }}>Type</span>
          <span style={{ width: 120, textAlign: "right" }}>Debit</span>
          <span style={{ width: 120, textAlign: "right" }}>Credit</span>
          <span style={{ width: 120, textAlign: "right" }}>Balance</span>
        </div>

        {/* Rows */}
        {tb.rows.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>No journal entries in this period</div>
        ) : tb.rows.map(r => (
          <div key={r.code} style={{ display: "flex", alignItems: "center", padding: "8px 16px", fontSize: 13, borderBottom: "0.5px solid var(--border-soft)" }}>
            <span style={{ width: 60, fontFamily: "monospace", fontSize: 12, color: "var(--text-muted)" }}>{r.code}</span>
            <span style={{ flex: 1, fontWeight: 500 }}>{r.name}</span>
            <span style={{ width: 60, textAlign: "center" }}>
              <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 4, background: (TYPE_COLORS[r.type] || "#94A3B8") + "18", color: TYPE_COLORS[r.type] || "#94A3B8", fontWeight: 600 }}>{r.type}</span>
            </span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: r.debit > 0 ? "var(--text-primary)" : "var(--text-muted)" }}>{fmtC(r.debit)}</span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: r.credit > 0 ? "var(--text-primary)" : "var(--text-muted)" }}>{fmtC(r.credit)}</span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", fontWeight: 600, color: r.balance >= 0 ? (r.isDebitNormal ? "var(--text-primary)" : "var(--accent-emerald)") : "var(--accent-rose)" }}>
              {r.balance < 0 ? `(${fmtC(Math.abs(r.balance))})` : fmtC(r.balance)}
            </span>
          </div>
        ))}

        {/* Totals */}
        {tb.rows.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", padding: "12px 16px", fontSize: 13, fontWeight: 700, background: "var(--bg-secondary)", borderTop: "2px solid var(--border-default)" }}>
            <span style={{ width: 60 }}></span>
            <span style={{ flex: 1 }}>TOTAL</span>
            <span style={{ width: 60 }}></span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: "#1D9E75" }}>{fmtC(tb.totalDebit)}</span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: "#7F77DD" }}>{fmtC(tb.totalCredit)}</span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: tb.balanced ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
              {tb.balanced ? "✓" : fmtC(Math.abs(tb.totalDebit - tb.totalCredit))}
            </span>
          </div>
        )}
      </div>

      {/* Export buttons */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, marginBottom: 8 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => {
          const entityLabel = entity === "consolidated" ? "Consolidated" : (ENTITY_NAMES[entity] || entity);
          downloadCSV(`TrialBalance_${entityLabel}_${fromDate}_${toDate}.csv`,
            ["Code", "Account", "Type", "Debit", "Credit", "Balance"],
            [...tb.rows.map(r => [r.code, r.name, r.type, r.debit.toFixed(2), r.credit.toFixed(2), r.balance.toFixed(2)]),
             ["", "TOTAL", "", tb.totalDebit.toFixed(2), tb.totalCredit.toFixed(2), tb.balanced ? "Balanced" : "UNBALANCED"]],
            [["ADVEX Management School — Trial Balance"], ["Entity:", entityLabel], ["Period:", `${fromDate} to ${toDate}`], ["Currency:", activeCurrency]]
          );
        }}>📥 Export CSV</button>
        <button className="btn btn-sm btn-ghost" onClick={() => {
          const entityLabel = entity === "consolidated" ? "Consolidated" : (ENTITY_NAMES[entity] || entity);
          printReport(`Trial Balance — ${entityLabel}`, `Period: ${fromDate} to ${toDate} | Currency: ${activeCurrency}`,
            `<table><thead><tr><th>Code</th><th>Account</th><th>Type</th><th class="text-right">Debit</th><th class="text-right">Credit</th><th class="text-right">Balance</th></tr></thead><tbody>`
            + tb.rows.map(r => `<tr><td class="text-mono">${r.code}</td><td>${r.name}</td><td><span class="badge">${r.type}</span></td><td class="text-right text-mono">${fmtC(r.debit)}</td><td class="text-right text-mono">${fmtC(r.credit)}</td><td class="text-right text-mono">${r.balance < 0 ? '(' + fmtC(Math.abs(r.balance)) + ')' : fmtC(r.balance)}</td></tr>`).join("")
            + `<tr class="total-row"><td></td><td>TOTAL</td><td></td><td class="text-right text-mono">${fmtC(tb.totalDebit)}</td><td class="text-right text-mono">${fmtC(tb.totalCredit)}</td><td class="text-right">${tb.balanced ? "✓ Balanced" : "UNBALANCED"}</td></tr>`
            + `</tbody></table>`
          );
        }}>🖨️ Print / PDF</button>
      </div>

      <div style={{ padding: "10px 14px", background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 8, fontSize: 12, color: "var(--text-secondary)" }}>
        💡 Trial Balance verifies all journal entries are balanced (Total Debit = Total Credit). Accounts show their normal balance direction — Assets/Expenses are debit-normal, Liabilities/Equity/Revenue are credit-normal.
      </div>
    </div>
  );
};


// ═══════════════════════════════════════════════════
//  PERIOD CLOSING
// ═══════════════════════════════════════════════════
const PeriodClosingTab = ({ data, setData }) => {
  const [entity, setEntity] = useState("TH");
  const [endDate, setEndDate] = useState(() => {
    // Default: end of previous month
    const d = new Date();
    d.setDate(0); // last day of previous month
    return d.toISOString().slice(0, 10);
  });
  const [showConfirm, setShowConfirm] = useState(false);

  const closedPeriods = data.closedPeriods || [];
  const coa = data.chartOfAccounts || [];

  const activeCurrency = getEntityCurrency(entity);
  const fmtC = (amount) => formatEntityCurrency(amount, activeCurrency);

  // Last closed date for this entity
  const lastClosed = closedPeriods
    .filter(p => p.entity === entity && p.status === "closed")
    .sort((a, b) => b.endDate.localeCompare(a.endDate))[0];

  const startDate = lastClosed ? (() => {
    // Day after last closed period
    const d = new Date(lastClosed.endDate);
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  })() : "2000-01-01";

  // Preview: calculate revenue & expense balances in period
  const preview = useMemo(() => {
    const je = (data.journalEntries || []).filter(e => {
      if (!isJEPosted(e)) return false;
      if (e.date < startDate || e.date > endDate) return false;
      const code = getJEEntityCode(e, data.billingEntities);
      return code === "all" || code === entity || code === null;
    });

    // Sum by account (only Revenue & Expense)
    const acctTotals = {};
    je.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const code = getLineAccountCode(line);
        if (!code) return;
        const account = coa.find(a => a.code === code);
        if (!account || (account.type !== "Revenue" && account.type !== "Expense")) return;
        if (!acctTotals[code]) acctTotals[code] = { ...account, debit: 0, credit: 0 };
        acctTotals[code].debit += Number(line.debit || 0);
        acctTotals[code].credit += Number(line.credit || 0);
      });
    });

    const revenueAccts = Object.values(acctTotals).filter(a => a.type === "Revenue");
    const expenseAccts = Object.values(acctTotals).filter(a => a.type === "Expense");

    const totalRevenue = revenueAccts.reduce((s, a) => s + (a.credit - a.debit), 0);
    const totalExpense = expenseAccts.reduce((s, a) => s + (a.debit - a.credit), 0);
    const netIncome = totalRevenue - totalExpense;

    return { revenueAccts, expenseAccts, totalRevenue, totalExpense, netIncome, entryCount: je.length };
  }, [data, entity, startDate, endDate, coa]);

  // Execute closing
  const executeClosure = () => {
    const lines = [];

    // Close revenue accounts: Dr Revenue / Cr (to zero them out)
    preview.revenueAccts.forEach(a => {
      const bal = a.credit - a.debit;
      if (bal > 0) lines.push({ accountCode: a.code, accountName: a.name, debit: bal, credit: 0 });
      else if (bal < 0) lines.push({ accountCode: a.code, accountName: a.name, debit: 0, credit: Math.abs(bal) });
    });

    // Close expense accounts: Cr Expense / Dr (to zero them out)
    preview.expenseAccts.forEach(a => {
      const bal = a.debit - a.credit;
      if (bal > 0) lines.push({ accountCode: a.code, accountName: a.name, debit: 0, credit: bal });
      else if (bal < 0) lines.push({ accountCode: a.code, accountName: a.name, debit: Math.abs(bal), credit: 0 });
    });

    // Net to Retained Earnings (3100)
    const retainedName = coa.find(a => a.code === "3100")?.name || "Retained Earnings";
    if (preview.netIncome >= 0) {
      lines.push({ accountCode: "3100", accountName: retainedName, debit: 0, credit: preview.netIncome });
    } else {
      lines.push({ accountCode: "3100", accountName: retainedName, debit: Math.abs(preview.netIncome), credit: 0 });
    }

    // Create closing JE
    const jeId = "JE-CLOSE-" + Date.now().toString(36);
    const closingJE = {
      id: jeId,
      date: endDate,
      description: `Period closing — ${entity} — through ${endDate}`,
      entity,
      reference: "",
      status: "Posted",
      lines,
      createdAt: new Date().toISOString(),
      autoGenerated: "period_closing",
    };

    // Create period record
    const periodRecord = {
      id: "PC-" + Date.now().toString(36),
      endDate,
      startDate,
      entity,
      closedAt: new Date().toISOString(),
      closingJEId: jeId,
      netIncome: preview.netIncome,
      totalRevenue: preview.totalRevenue,
      totalExpense: preview.totalExpense,
      entryCount: preview.entryCount,
      status: "closed",
    };

    setData(d => ({
      ...d,
      journalEntries: [...(d.journalEntries || []), closingJE],
      closedPeriods: [...(d.closedPeriods || []), periodRecord],
    }));

    setShowConfirm(false);
  };

  const periodLabel = startDate === "2000-01-01" ? `Inception → ${endDate}` : `${startDate} → ${endDate}`;
  const canClose = preview.entryCount > 0 && (preview.totalRevenue > 0 || preview.totalExpense > 0);

  return (
    <div>
      {/* Controls */}
      <div style={{ display: "flex", gap: 16, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
        <EntitySelector entity={entity} setEntity={setEntity} billingEntities={data.billingEntities} />
        <div>
          <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 2 }}>CLOSE THROUGH</div>
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={{ padding: "4px 8px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12 }} />
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 6, background: "var(--accent-blue-soft)", color: "var(--accent-blue)" }}>{activeCurrency}</span>
      </div>

      {/* Last closed info */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 200, padding: "14px 18px", background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 4 }}>LAST CLOSED ({entity})</div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{lastClosed ? lastClosed.endDate : "Never closed"}</div>
          {lastClosed && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Net Income: {fmtC(lastClosed.netIncome)}</div>}
        </div>
        <div style={{ flex: 1, minWidth: 200, padding: "14px 18px", background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 4 }}>PERIOD TO CLOSE</div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{periodLabel}</div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{preview.entryCount} journal entries</div>
        </div>
      </div>

      {/* Preview */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
        <div style={{ padding: "16px 20px", background: "rgba(29,158,117,0.08)", border: "1px solid rgba(29,158,117,0.2)", borderRadius: 10, textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#1D9E75", marginBottom: 4 }}>TOTAL REVENUE</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#1D9E75" }}>{fmtC(preview.totalRevenue)}</div>
        </div>
        <div style={{ padding: "16px 20px", background: "rgba(226,75,74,0.08)", border: "1px solid rgba(226,75,74,0.2)", borderRadius: 10, textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#E24B4A", marginBottom: 4 }}>TOTAL EXPENSE</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#E24B4A" }}>{fmtC(preview.totalExpense)}</div>
        </div>
        <div style={{ padding: "16px 20px", background: preview.netIncome >= 0 ? "rgba(29,158,117,0.08)" : "rgba(226,75,74,0.08)", border: `1px solid ${preview.netIncome >= 0 ? "rgba(29,158,117,0.2)" : "rgba(226,75,74,0.2)"}`, borderRadius: 10, textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 4 }}>NET INCOME → RETAINED EARNINGS</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: preview.netIncome >= 0 ? "#1D9E75" : "#E24B4A" }}>{fmtC(preview.netIncome)}</div>
        </div>
      </div>

      {/* Revenue/Expense detail */}
      {(preview.revenueAccts.length > 0 || preview.expenseAccts.length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
          <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 10, padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#1D9E75", marginBottom: 8 }}>Revenue accounts to close</div>
            {preview.revenueAccts.map(a => (
              <div key={a.code} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 0", borderBottom: "0.5px solid var(--border-soft)" }}>
                <span>{a.code} — {a.name}</span>
                <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{fmtC(a.credit - a.debit)}</span>
              </div>
            ))}
            {preview.revenueAccts.length === 0 && <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic" }}>No revenue in this period</div>}
          </div>
          <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 10, padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#E24B4A", marginBottom: 8 }}>Expense accounts to close</div>
            {preview.expenseAccts.map(a => (
              <div key={a.code} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 0", borderBottom: "0.5px solid var(--border-soft)" }}>
                <span>{a.code} — {a.name}</span>
                <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{fmtC(a.debit - a.credit)}</span>
              </div>
            ))}
            {preview.expenseAccts.length === 0 && <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic" }}>No expenses in this period</div>}
          </div>
        </div>
      )}

      {/* Close button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Closing will create a journal entry that zeros all Revenue & Expense accounts and transfers net income to Retained Earnings (3100).
        </div>
        <button className="btn btn-primary" disabled={!canClose} onClick={() => setShowConfirm(true)} style={{ whiteSpace: "nowrap" }}>
          🔒 Close Period
        </button>
      </div>

      {/* Confirm dialog */}
      {showConfirm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
          <div style={{ background: "var(--bg-primary)", borderRadius: 12, padding: 24, maxWidth: 420, width: "90%" }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>🔒 Confirm Period Closing</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 8 }}>
              This will close <strong>{entity}</strong> through <strong>{endDate}</strong>:
            </div>
            <div style={{ fontSize: 13, padding: "8px 12px", background: "var(--bg-secondary)", borderRadius: 8, marginBottom: 16 }}>
              <div>Revenue: {fmtC(preview.totalRevenue)} → zero</div>
              <div>Expenses: {fmtC(preview.totalExpense)} → zero</div>
              <div style={{ fontWeight: 600, marginTop: 4 }}>Net {fmtC(preview.netIncome)} → Retained Earnings</div>
            </div>
            <div style={{ fontSize: 12, color: "var(--accent-amber)", marginBottom: 16 }}>⚠ This action creates a closing journal entry. It can be reversed by voiding the closing JE if needed.</div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn btn-ghost" onClick={() => setShowConfirm(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={executeClosure}>Confirm & Close</button>
            </div>
          </div>
        </div>
      )}

      {/* History */}
      {closedPeriods.filter(p => p.entity === entity).length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Closed Periods — {entity}</div>
          {closedPeriods.filter(p => p.entity === entity).sort((a, b) => b.endDate.localeCompare(a.endDate)).map(p => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 8, marginBottom: 6, fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>{p.startDate !== "2000-01-01" ? `${p.startDate} → ` : "Inception → "}{p.endDate}</span>
              <span style={{ fontFamily: "monospace", color: p.netIncome >= 0 ? "var(--accent-emerald)" : "var(--accent-rose)" }}>{fmtC(p.netIncome)}</span>
              <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{p.entryCount} entries</span>
              <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, background: "rgba(16,185,129,0.1)", color: "var(--accent-emerald)", fontWeight: 600 }}>CLOSED</span>
              <span style={{ marginLeft: "auto", fontSize: 11, color: "var(--text-muted)" }}>{new Date(p.closedAt).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};


// ═══════════════════════════════════════════════════
//  MAIN EXPORT — Accounting Module with tabs
// ═══════════════════════════════════════════════════
export default function AccountingModule({ data, setData, initialTab }) {
  const [tab, setTab] = useState(initialTab || "summary");

  return (
    <div>
      <div style={{ display: "flex", gap: 4, marginBottom: 20, flexWrap: "wrap" }}>
        <button className={`btn btn-sm ${tab === "summary" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("summary")}>📊 Financial Summary</button>
        <button className={`btn btn-sm ${tab === "journal" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("journal")}>📒 Journal Entries</button>
        <button className={`btn btn-sm ${tab === "balanceSheet" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("balanceSheet")}>📋 Balance Sheet</button>
        <button className={`btn btn-sm ${tab === "trialBalance" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("trialBalance")}>⚖️ Trial Balance</button>
        <button className={`btn btn-sm ${tab === "periodClosing" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("periodClosing")}>🔒 Period Closing</button>
        <button className={`btn btn-sm ${tab === "coa" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("coa")}>📂 Chart of Accounts</button>
      </div>

      {tab === "summary" && <FinancialSummaryTab data={data} />}
      {tab === "journal" && <JournalEntryModule data={data} setData={setData} embedded />}
      {tab === "balanceSheet" && <BalanceSheetTab data={data} />}
      {tab === "trialBalance" && <TrialBalanceTab data={data} />}
      {tab === "periodClosing" && <PeriodClosingTab data={data} setData={setData} />}
      {tab === "coa" && <ChartOfAccountsModule data={data} setData={setData} embedded />}
    </div>
  );
}
