// AccountingModule.jsx — Chart of Accounts, Balance Sheet, Financial Summary
// Extracted as separate module for ADVEX SMS
import { useState, useMemo } from "react";
import ChartOfAccountsModule from "./ChartOfAccountsModule.jsx";

// ── Default category → COA mapping ──
const CATEGORY_MAP = {
  "Tuition": "4000", "Registration": "4100", "Application Fee": "4100", "Material Fee": "4200",
  "Other Income": "4900",
  "Salary": "5000", "Rent": "5100", "Utilities": "5200", "Marketing": "5300",
  "Supplies": "5400", "Commission": "5500", "Office": "5600", "Travel": "5700",
  "Insurance": "5800", "Other Expense": "5900",
};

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
    const txns = (data.transactions || []).filter(t => t.date <= asOfDate);

    // Entity filter: if txn/fee has entity field, filter; otherwise include all
    const filterByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(item => !item.entity || item.entity === "all" || item.entity === entity);
    };

    const filteredTxns = filterByEntity(txns);
    const filteredFees = filterByEntity(fees);

    // Cash = all Income txns - all Expense txns (simplified: no bank sync)
    const totalIncome = filteredTxns.filter(t => t.type === "Income").reduce((s, t) => s + Number(t.amount || 0), 0);
    const totalExpense = filteredTxns.filter(t => t.type === "Expense").reduce((s, t) => s + Number(t.amount || 0), 0);
    const cash = totalIncome - totalExpense;

    // Accounts Receivable = fees not fully paid
    const ar = filteredFees.reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);
    const otherAssets = 0;
    const totalAssets = cash + ar + otherAssets;

    // Liabilities
    const ap = 0;
    const deferredRevenue = 0;
    const totalLiabilities = ap + deferredRevenue;

    // Equity
    const retainedEarnings = totalIncome - totalExpense;
    const ownerEquity = 0;
    const totalEquity = ownerEquity + retainedEarnings;

    return { cash, ar, otherAssets, totalAssets, ap, deferredRevenue, totalLiabilities, retainedEarnings, ownerEquity, totalEquity, totalIncome, totalExpense };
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
        💡 Functional currency: TH = THB, HK = HKD. Consolidated view displays all entities in the selected currency (display only — no FX conversion yet). Entity tagging for transactions will be added in Phase 2.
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
    const txns = data.transactions || [];

    // Entity filter
    const filterByEntity = (items) => {
      if (entity === "consolidated") return items;
      return items.filter(item => !item.entity || item.entity === "all" || item.entity === entity);
    };

    const filteredTxns = filterByEntity(txns);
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

    const periodTxns = filteredTxns.filter(t => t.date >= startDate);
    const periodIncome = periodTxns.filter(t => t.type === "Income").reduce((s, t) => s + Number(t.amount || 0), 0);
    const periodExpense = periodTxns.filter(t => t.type === "Expense").reduce((s, t) => s + Number(t.amount || 0), 0);
    const netIncome = periodIncome - periodExpense;

    // All-time totals
    const allIncome = filteredTxns.filter(t => t.type === "Income").reduce((s, t) => s + Number(t.amount || 0), 0);
    const allExpense = filteredTxns.filter(t => t.type === "Expense").reduce((s, t) => s + Number(t.amount || 0), 0);
    const cashBalance = allIncome - allExpense;

    // AR
    const arTotal = filteredFees.reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);
    const arOverdue = filteredFees.filter(f => f.status === "Overdue").reduce((s, f) => s + Math.max(0, Number(f.amount || 0) - Number(f.paid || 0)), 0);

    // Collection rate
    const totalBilled = filteredFees.reduce((s, f) => s + Number(f.amount || 0), 0);
    const totalCollected = filteredFees.reduce((s, f) => s + Number(f.paid || 0), 0);
    const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

    // Top income categories
    const incomeCats = {};
    periodTxns.filter(t => t.type === "Income").forEach(t => {
      incomeCats[t.category || "Other"] = (incomeCats[t.category || "Other"] || 0) + Number(t.amount || 0);
    });

    // Top expense categories
    const expenseCats = {};
    periodTxns.filter(t => t.type === "Expense").forEach(t => {
      expenseCats[t.category || "Other"] = (expenseCats[t.category || "Other"] || 0) + Number(t.amount || 0);
    });

    // Monthly trend (last 6 months)
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mStart = d.toISOString().slice(0, 7);
      const mTxns = filteredTxns.filter(t => t.date.startsWith(mStart));
      const mIn = mTxns.filter(t => t.type === "Income").reduce((s, t) => s + Number(t.amount || 0), 0);
      const mOut = mTxns.filter(t => t.type === "Expense").reduce((s, t) => s + Number(t.amount || 0), 0);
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
//  MAIN EXPORT — Accounting Module with tabs
// ═══════════════════════════════════════════════════
export default function AccountingModule({ data, setData, initialTab }) {
  const [tab, setTab] = useState(initialTab || "summary");

  return (
    <div>
      <div style={{ display: "flex", gap: 4, marginBottom: 20 }}>
        <button className={`btn btn-sm ${tab === "summary" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("summary")}>📊 Financial Summary</button>
        <button className={`btn btn-sm ${tab === "balanceSheet" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("balanceSheet")}>📋 Balance Sheet</button>
        <button className={`btn btn-sm ${tab === "coa" ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab("coa")}>📂 Chart of Accounts</button>
      </div>

      {tab === "summary" && <FinancialSummaryTab data={data} />}
      {tab === "balanceSheet" && <BalanceSheetTab data={data} />}
      {tab === "coa" && <ChartOfAccountsModule data={data} setData={setData} embedded />}
    </div>
  );
}
