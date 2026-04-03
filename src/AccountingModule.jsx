// AccountingModule.jsx — Chart of Accounts, Balance Sheet, Financial Summary, Journal Entries
// Extracted as separate module for ADVEX SMS
import { useState, useMemo } from "react";
import ChartOfAccountsModule from "./ChartOfAccountsModule.jsx";
import JournalEntryModule from "./JournalEntryModule.jsx";

// (Category → COA mapping now in JournalEntryModule.jsx)

// ═══════════════════════════════════════════════════
//  ENTITY / CURRENCY HELPERS
// ═══════════════════════════════════════════════════
const ENTITY_CURRENCIES = { TH: "THB", HK: "HKD" };
const CURRENCY_SYMBOLS = { THB: "฿", HKD: "HK$" };
const getEntityCurrency = (entityCode) => ENTITY_CURRENCIES[entityCode] || "THB";
const getCurrencySymbol = (currency) => CURRENCY_SYMBOLS[currency] || "฿";
const formatEntityCurrency = (amount, currency) => {
  const sym = getCurrencySymbol(currency);
  return `${sym}${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const EntitySelector = ({ entity, setEntity, billingEntities, consolidated }) => (
  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
    {[
      { key: "TH", label: "🇹🇭 TH (THB)" },
      { key: "HK", label: "🇭🇰 HK (HKD)" },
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
    const je = (data.journalEntries || []).filter(e => e.status === "Posted" && e.date <= asOfDate);
    const coa = data.chartOfAccounts || [];

    // Entity filter
    const filterByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(item => !item.entity || item.entity === "all" || item.entity === entity);
    };

    const filteredJE = filterByEntity(je);
    const filteredFees = filterByEntity(fees);

    // Build account balances from journal entry lines
    const acctBalances = {};
    filteredJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        if (!acctBalances[line.accountCode]) acctBalances[line.accountCode] = { debit: 0, credit: 0 };
        acctBalances[line.accountCode].debit += Number(line.debit || 0);
        acctBalances[line.accountCode].credit += Number(line.credit || 0);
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
    const retainedEarnings = sumByType("Revenue") - sumByType("Expense"); // P&L → equity
    const totalEquity = ownerEquity + retainedEarnings;

    const totalRevenue = sumByType("Revenue");
    const totalExpense = sumByType("Expense");

    return { cash, ar, otherAssets, totalAssets, ap, deferredRevenue, commissionPayable, otherLiabilities, totalLiabilities, ownerEquity, retainedEarnings, totalEquity, totalRevenue, totalExpense };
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
          </div>
          <Row label="Total Equity" amount={sheet.totalEquity} bold color="var(--accent-emerald)" />

          <div style={{ marginTop: 12, borderTop: "2px solid var(--border-default)", paddingTop: 8 }}>
            <Row label="TOTAL LIABILITIES + EQUITY" amount={sheet.totalLiabilities + sheet.totalEquity} bold />
          </div>
        </div>
      </div>

      {/* Info note */}
      <div style={{ marginTop: 16, padding: "10px 14px", background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 8, fontSize: 12, color: "var(--text-secondary)" }}>
        💡 Balances are computed from posted journal entries (double-entry). AR is from unpaid student fees. Functional currency: TH = THB, HK = HKD.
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
    const je = (data.journalEntries || []).filter(e => e.status === "Posted");
    const coa = data.chartOfAccounts || [];

    // Entity filter
    const filterByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(item => !item.entity || item.entity === "all" || item.entity === entity);
    };

    const filteredJE = filterByEntity(je);
    const filteredFees = filterByEntity(fees);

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
          const acct = coaMap[line.accountCode];
          if (acct?.type === accountType) {
            // Revenue: credit-normal; Expense: debit-normal
            if (accountType === "Revenue") total += Number(line.credit || 0) - Number(line.debit || 0);
            else total += Number(line.debit || 0) - Number(line.credit || 0);
          }
        });
      });
      return total;
    };

    const periodJE = filteredJE.filter(e => e.date >= startDate);
    const periodIncome = sumFromJE(periodJE, "Revenue");
    const periodExpense = sumFromJE(periodJE, "Expense");
    const netIncome = periodIncome - periodExpense;

    // All-time cash balance from JE (account 1000)
    let cashBalance = 0;
    filteredJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        if (line.accountCode === "1000") cashBalance += Number(line.debit || 0) - Number(line.credit || 0);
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
        const acct = coaMap[line.accountCode];
        if (acct?.type === "Revenue" && Number(line.credit || 0) > 0) {
          const name = acct.name || line.accountCode;
          incomeCats[name] = (incomeCats[name] || 0) + Number(line.credit || 0);
        }
      });
    });

    // Expense breakdown by COA account name
    const expenseCats = {};
    periodJE.forEach(entry => {
      (entry.lines || []).forEach(line => {
        const acct = coaMap[line.accountCode];
        if (acct?.type === "Expense" && Number(line.debit || 0) > 0) {
          const name = acct.name || line.accountCode;
          expenseCats[name] = (expenseCats[name] || 0) + Number(line.debit || 0);
        }
      });
    });

    // Monthly trend (last 6 months)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStart = d.toISOString().slice(0, 7);
      const mJE = filteredJE.filter(e => e.date.startsWith(mStart));
      const mIn = sumFromJE(mJE, "Revenue");
      const mOut = sumFromJE(mJE, "Expense");
      monthlyTrend.push({
        label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        income: mIn, expense: mOut, net: mIn - mOut
      });
    }

    // Students stats
    const students = data.students || [];
    const activeStudents = students.filter(s => s.status === "Active" || s.status === "Enrolled").length;
    const totalStudents = students.length;

    return { periodIncome, periodExpense, netIncome, cashBalance, arTotal, arOverdue, collectionRate, incomeCats, expenseCats, monthlyTrend, activeStudents, totalStudents };
  }, [data, period, entity]);

  const StatCard = ({ label, value, color, sub }) => (
    <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: "18px 20px" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || "var(--text-primary)" }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>{sub}</div>}
    </div>
  );

  const maxBar = Math.max(...summary.monthlyTrend.map(m => Math.max(m.income, m.expense)), 1);

  const periodLabels = { month: "This Month", quarter: "This Quarter", year: "This Year", all: "All Time" };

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
          {Object.keys(summary.incomeCats).length === 0 && <div style={{ fontSize: 12, color: "var(--text-muted)", fontStyle: "italic" }}>No income recorded for this period</div>}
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
    const je = (data.journalEntries || []).filter(e =>
      e.status === "Posted" && e.date >= fromDate && e.date <= toDate &&
      (entity === "consolidated" || !e.entity || e.entity === entity)
    );
    const coa = data.chartOfAccounts || [];

    // Accumulate debits/credits per account code
    const accts = {};
    je.forEach(entry => {
      (entry.lines || []).forEach(line => {
        if (!accts[line.accountCode]) accts[line.accountCode] = { debit: 0, credit: 0 };
        accts[line.accountCode].debit += Number(line.debit || 0);
        accts[line.accountCode].credit += Number(line.credit || 0);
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

      <div style={{ marginTop: 12, padding: "10px 14px", background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 8, fontSize: 12, color: "var(--text-secondary)" }}>
        💡 Trial Balance verifies all journal entries are balanced (Total Debit = Total Credit). Accounts show their normal balance direction — Assets/Expenses are debit-normal, Liabilities/Equity/Revenue are credit-normal.
      </div>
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
        <button className={`btn btn-sm ${tab === "coa" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("coa")}>📂 Chart of Accounts</button>
      </div>

      {tab === "summary" && <FinancialSummaryTab data={data} />}
      {tab === "journal" && <JournalEntryModule data={data} setData={setData} embedded />}
      {tab === "balanceSheet" && <BalanceSheetTab data={data} />}
      {tab === "trialBalance" && <TrialBalanceTab data={data} />}
      {tab === "coa" && <ChartOfAccountsModule data={data} setData={setData} embedded />}
    </div>
  );
}
