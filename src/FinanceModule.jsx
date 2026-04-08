// FinanceModule.jsx — Fee management, finance & accounting
// Extracted from App.jsx
import { useState, useMemo, useEffect } from "react";
import { genId, formatCurrency, downloadDataUrl, openDataUrlInNewTab } from "./utils.js";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";
import AccountingModule from "./AccountingModule.jsx";

export const FeeReport = ({ data, onBack }) => {
  const [search, setSearch] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("All");
  const [programFilter, setProgramFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState("asc");

  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;

  const rows = useMemo(() => {
    return data.students.map(s => {
      const fees = (data.fees||[]).filter(f => f.studentId === s.id);
      const totalFee   = fees.reduce((a, f) => a + f.amount, 0);
      const totalPaid  = fees.reduce((a, f) => a + f.paid, 0);
      const balance    = totalFee - totalPaid;
      const overdueFees = fees.filter(f => f.status === "Overdue");
      const nextDueFee  = fees
        .filter(f => f.status !== "Paid" && f.dueDate)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] || null;
      const payStatus =
        balance === 0 && totalFee > 0 ? "Paid" :
        overdueFees.length > 0 ? "Overdue" :
        totalPaid > 0 ? "Partial" :
        fees.length > 0 ? "Pending" : "No Fees";
      const program = (s.enrollments && s.enrollments.length > 0)
        ? { name: s.enrollments.map(e => data.programs?.find(p=>p.id===e.programId)?.name||"").filter(Boolean).join(", ") }
        : data.programs?.find(p => p.id === s.programId);
      const agency  = data.agencies?.find(a => a.id === s.agencyId);
      return { ...s, fees, totalFee, totalPaid, balance, payStatus, nextDueFee, program, agency };
    });
  }, [data]);

  const filtered = useMemo(() => {
    let list = rows;
    if (agencyFilter !== "All")  list = list.filter(r => r.agency?.id === agencyFilter);
    if (programFilter !== "All") list = list.filter(r => r.programId === programFilter);
    if (statusFilter !== "All")  list = list.filter(r => r.payStatus === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(r => `${r.firstName} ${r.lastName} ${r.id} ${r.program?.name||""}`.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => {
      let va, vb;
      if (sortKey === "name")       { va = `${a.firstName} ${a.lastName}`; vb = `${b.firstName} ${b.lastName}`; }
      else if (sortKey === "balance") { va = a.balance; vb = b.balance; return sortDir === "asc" ? va - vb : vb - va; }
      else if (sortKey === "nextDue") { va = a.nextDueFee?.dueDate||"9999"; vb = b.nextDueFee?.dueDate||"9999"; }
      else if (sortKey === "program") { va = a.program?.name||""; vb = b.program?.name||""; }
      else if (sortKey === "agency")  { va = a.agency?.name||""; vb = b.agency?.name||""; }
      else { va = ""; vb = ""; }
      return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }, [rows, agencyFilter, programFilter, statusFilter, search, sortKey, sortDir]);

  const toggleSort = (key) => { if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc"); else { setSortKey(key); setSortDir("asc"); } };
  const SortIcon = ({ k }) => sortKey === k ? <Icon name={sortDir === "asc" ? "up" : "down"} size={12}/> : null;

  const totalBalance   = filtered.reduce((a, r) => a + r.balance, 0);
  const totalCollected = filtered.reduce((a, r) => a + r.totalPaid, 0);
  const overdueCount   = filtered.filter(r => r.payStatus === "Overdue").length;
  const overdueBalance = filtered.filter(r => r.payStatus === "Overdue").reduce((a, r) => a + r.balance, 0);

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-ghost btn-sm" onClick={onBack} style={{marginBottom:8,fontSize:12}}>← Back to Reports</button>
        <h1>Fee Report by Student</h1>
        <p>Outstanding balances, next due dates and payment status per student</p>
      </div>

      <div className="stat-grid" style={{marginBottom:20}}>
        <div className="stat-card stat-emerald"><div className="label">Total Collected</div><div className="value">{fmtCur(totalCollected)}</div><div className="sub">{filtered.filter(r=>r.payStatus==="Paid").length} fully paid</div></div>
        <div className="stat-card stat-amber"><div className="label">Outstanding</div><div className="value">{fmtCur(totalBalance)}</div><div className="sub">{filtered.filter(r=>r.balance>0).length} students</div></div>
        <div className="stat-card stat-rose"><div className="label">Overdue Balance</div><div className="value">{fmtCur(overdueBalance)}</div><div className="sub">{overdueCount} overdue students</div></div>
        <div className="stat-card stat-blue"><div className="label">Showing</div><div className="value">{filtered.length}</div><div className="sub">of {rows.length} students</div></div>
      </div>

      <div className="toolbar" style={{flexWrap:"wrap",gap:8}}>
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={agencyFilter} onChange={e=>setAgencyFilter(e.target.value)}>
          <option value="All">All Partners</option>
          {data.agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="filter-select" value={programFilter} onChange={e=>setProgramFilter(e.target.value)}>
          <option value="All">All Programs</option>
          {(data.programs||[]).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {["Paid","Partial","Pending","Overdue","No Fees"].map(s=><option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={()=>toggleSort("name")}>Student <SortIcon k="name"/></th>
                <th className="sortable" onClick={()=>toggleSort("program")}>Program <SortIcon k="program"/></th>
                <th className="sortable" onClick={()=>toggleSort("agency")}>Agency <SortIcon k="agency"/></th>
                <th className="text-right">Total Fee</th>
                <th className="text-right">Paid</th>
                <th className="text-right sortable" onClick={()=>toggleSort("balance")}>Balance <SortIcon k="balance"/></th>
                <th>Pay Status</th>
                <th className="sortable" onClick={()=>toggleSort("nextDue")}>Next Due <SortIcon k="nextDue"/></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="empty-state">No students match your filters</td></tr>
              ) : (
                <>
                  {filtered.map(r => (
                    <tr key={r.id}>
                      <td>
                        <div style={{fontWeight:500,color:"var(--text-primary)"}}>{r.firstName} {r.lastName}</div>
                        <div style={{fontSize:11,color:"var(--text-muted)"}}>{r.id}</div>
                      </td>
                      <td style={{fontSize:13,color:"var(--text-secondary)",maxWidth:160,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.program?.name||"—"}</td>
                      <td style={{fontSize:13,color:"var(--text-secondary)"}}>{r.agency?.name||"—"}</td>
                      <td className="text-right" style={{fontWeight:500}}>{r.totalFee > 0 ? fmtCur(r.totalFee) : "—"}</td>
                      <td className="text-right" style={{color:"var(--accent-emerald)"}}>{r.totalPaid > 0 ? fmtCur(r.totalPaid) : "—"}</td>
                      <td className="text-right" style={{fontWeight:600,color:r.balance>0?"var(--accent-rose)":r.balance===0&&r.totalFee>0?"var(--accent-emerald)":"var(--text-muted)"}}>
                        {r.balance > 0 ? fmtCur(r.balance) : r.totalFee > 0 ? "✓" : "—"}
                      </td>
                      <td><Badge type={r.payStatus==="Paid"?"active":r.payStatus==="Overdue"?"danger":r.payStatus==="Partial"?"partial":r.payStatus==="Pending"?"pending":""}>{r.payStatus}</Badge></td>
                      <td style={{fontSize:12,fontWeight:r.nextDueFee?.status==="Overdue"?600:400,color:r.nextDueFee?.status==="Overdue"?"var(--accent-rose)":r.nextDueFee?"var(--accent-amber)":"var(--text-muted)"}}>
                        {r.nextDueFee ? (
                          <>
                            <div>{r.nextDueFee.dueDate}</div>
                            <div style={{fontSize:11,color:"var(--text-muted)"}}>{fmtCur(r.nextDueFee.amount - r.nextDueFee.paid)}</div>
                          </>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                  {/* Totals row */}
                  <tr style={{borderTop:"2px solid var(--border)",background:"var(--bg-surface)"}}>
                    <td colSpan={3} style={{fontWeight:600,color:"var(--text-secondary)",fontSize:13}}>Totals ({filtered.length} students)</td>
                    <td className="text-right" style={{fontWeight:700}}>{fmtCur(filtered.reduce((a,r)=>a+r.totalFee,0))}</td>
                    <td className="text-right" style={{fontWeight:700,color:"var(--accent-emerald)"}}>{fmtCur(totalCollected)}</td>
                    <td className="text-right" style={{fontWeight:700,color:"var(--accent-rose)"}}>{fmtCur(totalBalance)}</td>
                    <td colSpan={2}/>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}



import FeesModule from './FeesModule.jsx';



const FinanceModule = ({ data, setData, embedded }) => {
  const [tab, setTab] = useState("transactions");
  const [entityFilter, setEntityFilter] = useState("all"); // "all" or billingEntityId
  const [stripePk, setStripePk] = useState(localStorage.getItem("stripePk")||"");
  const [stripeSaved, setStripeSaved] = useState(!!localStorage.getItem("stripePk"));
  const [txnFilter, setTxnFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});

  const transactions = data.transactions || [];
  const fees = data.fees || [];
  const coa = data.chartOfAccounts || [];
  const students = data.students || [];
  const programs = data.programs || [];
  const billingEntities = data.billingEntities || [];

  // Entity-aware currency formatting
  const activeBE = entityFilter !== "all" ? billingEntities.find(e => e.id === entityFilter) : null;
  const activeCurrency = activeBE?.currency || "THB";
  const currSym = activeCurrency === "HKD" ? "HK$" : activeCurrency === "USD" ? "$" : "฿";
  const [showDualCurrency, setShowDualCurrency] = useState(true);
  const [hkdThbRate, setHkdThbRate] = useState(() => Number(localStorage.getItem("hkdThbRate") || "4.5"));
  const saveRate = (v) => { const r = Number(v) || 4.5; setHkdThbRate(r); localStorage.setItem("hkdThbRate", String(r)); };
  const [fxRefreshing, setFxRefreshing] = useState(false);
  const [fxLastRefreshed, setFxLastRefreshed] = useState(() => localStorage.getItem("hkdThbRateFetchedAt") || "");
  const refreshAirwallexRate = async () => {
    setFxRefreshing(true);
    try {
      const res = await fetch("/.netlify/functions/get-airwallex-fx-rate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sellCurrency: "HKD", buyCurrency: "THB", sellAmount: 1 }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.buyAmount && d.buyAmount > 0) {
          saveRate(d.buyAmount);
          const now = new Date().toLocaleString();
          setFxLastRefreshed(now);
          localStorage.setItem("hkdThbRateFetchedAt", now);
        }
      } else { alert("Failed to fetch rate from Airwallex"); }
    } catch (e) { alert("Network error: " + e.message); }
    setFxRefreshing(false);
  };

  // Convert any amount to the active entity currency
  const toEntityCur = (amount, feeCurrency) => {
    const val = Number(amount || 0);
    const from = feeCurrency || "THB";
    if (from === activeCurrency) return val;
    if (from === "THB" && activeCurrency === "HKD") return val / hkdThbRate;
    if (from === "HKD" && activeCurrency === "THB") return val * hkdThbRate;
    return val;
  };

  const fmtCur = (amount, currency) => {
    const cur = currency || activeCurrency;
    const sym = { THB: "฿", HKD: "HK$", USD: "$", GBP: "£", MYR: "RM", EUR: "€" }[cur] || cur + " ";
    const val = Number(amount || 0);
    const primary = `${sym}${val.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
    if (!showDualCurrency || cur === "THB" || entityFilter === "all") return primary;
    const thbVal = cur === "HKD" ? val * hkdThbRate : val;
    const thbStr = `฿${thbVal.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
    return <>{primary} <span style={{fontSize:"0.75em",color:"var(--text-muted)",opacity:0.8}}>≈{thbStr}</span></>;
  };

  // Show converted entity currency + original fee currency in gray
  const fmtConverted = (amount, feeCurrency) => {
    const val = Number(amount || 0);
    const from = feeCurrency || "THB";
    if (from === activeCurrency || entityFilter === "all") return fmtCur(val, from);
    const converted = toEntityCur(val, from);
    const entitySym = { THB: "฿", HKD: "HK$", USD: "$" }[activeCurrency] || activeCurrency;
    const fromSym = { THB: "฿", HKD: "HK$", USD: "$" }[from] || from;
    return <>{entitySym}{converted.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} <span style={{fontSize:"0.75em",color:"var(--text-muted)",opacity:0.8}}>({fromSym}{val.toLocaleString()})</span></>;
  };

  // ── Entity-scoped helpers ──
  const scopedTxns = entityFilter === "all" ? transactions : transactions.filter(t => t.billingEntityId === entityFilter);
  const scopedFees = entityFilter === "all" ? fees : fees.filter(f => {
    const prog = programs.find(p => p.id === f.programId);
    return prog?.billingEntityId === entityFilter;
  });

  const totalIncome = scopedTxns.filter(t => t.type === "Income").reduce((s, t) => s + t.amount, 0);
  const totalExpense = scopedTxns.filter(t => t.type === "Expense").reduce((s, t) => s + t.amount, 0);

  // Revenue from fees collected (scoped)
  const feeRevenue = scopedFees.reduce((s, f) => s + (f.paid || 0), 0);

  // AR = unpaid student fees (scoped)
  const arItems = scopedFees.filter(f => (f.paid || 0) < f.amount).map(f => {
    const stu = students.find(s => s.id === f.studentId);
    return { ...f, studentName: stu ? `${stu.firstName} ${stu.lastName}` : f.studentId, outstanding: f.amount - (f.paid || 0) };
  });
  const totalAR = arItems.reduce((s, f) => s + toEntityCur(f.outstanding, f.currency), 0);

  // AP = partner commissions owed
  const apItems = (data.agencies || []).map(a => {
    const agencyStudents = students.filter(s => s.agencyId === a.id);
    const paidByProg = {};
    agencyStudents.forEach(stu => { scopedFees.filter(f=>f.studentId===stu.id).forEach(f=>{ const k=f.programId||"__none__"; paidByProg[k]=(paidByProg[k]||0)+(f.paid||0); }); });
    const paidFees = Object.values(paidByProg).reduce((s,v)=>s+v,0);
    let commissionDue = 0;
    if ((a.programCommissions||[]).length > 0) {
      Object.entries(paidByProg).forEach(([progId, paid]) => {
        const override = (a.programCommissions||[]).find(pc=>pc.programId===progId);
        const rate = override || a;
        commissionDue += rate.commissionType==="fixed" ? Number(rate.commission||0) : Math.round(paid * Number(rate.commission||0) / 100);
      });
    } else {
      commissionDue = a.commissionType==="fixed" ? Number(a.commission||0) * agencyStudents.length : Math.round(paidFees * Number(a.commission||0) / 100);
    }
    const commissionPaid = scopedTxns.filter(t => t.type === "Expense" && t.category === "Commission" && t.description?.includes(a.id)).reduce((s, t) => s + t.amount, 0);
    return { agencyId: a.id, agencyName: a.name, commission: a.commission, commissionType: a.commissionType||"percent", paidFees, commissionDue, commissionPaid, outstanding: commissionDue - commissionPaid };
  }).filter(a => a.paidFees > 0 || a.commissionDue > 0);
  const totalAP = apItems.reduce((s, a) => s + Math.max(0, a.outstanding), 0);

  // Transactions filtered by type
  const filteredTxn = txnFilter === "all" ? scopedTxns : scopedTxns.filter(t => t.type.toLowerCase() === txnFilter);

  // CRUD
  const openAddTxn = () => { setForm({ date: new Date().toISOString().slice(0, 10), type: "Expense", category: "", description: "", amount: "", account: coa[0]?.name || "Main Account", billingEntityId: entityFilter !== "all" ? entityFilter : (billingEntities[0]?.id || ""), attachment: null }); setModal("addTxn"); };
  const saveTxn = () => { const { attachment, ...rest } = form; setData(d => ({ ...d, transactions: [{ ...rest, id: genId("TXN"), amount: Number(rest.amount), attachment: attachment || null }, ...(d.transactions || [])] })); setModal(null); };
  const removeTxn = (id) => { if (confirm("Delete?")) setData(d => ({ ...d, transactions: (d.transactions || []).filter(t => t.id !== id) })); };
  const reverseTxn = (t) => {
    if (t.category === "Reversal") { alert("Cannot reverse a reversal entry."); return; }
    if (t.description?.startsWith("[REVERSED]")) { alert("This transaction has already been reversed."); return; }
    if (!confirm(`Reverse "${t.description}"?

This will create a counter-entry to cancel this transaction.`)) return;
    const reversal = {
      id: genId("TXN"),
      date: new Date().toISOString().slice(0, 10),
      type: t.type === "Income" ? "Expense" : "Income",
      category: "Reversal",
      description: `[REVERSED] ${t.description}`,
      amount: t.amount,
      account: t.account,
      billingEntityId: t.billingEntityId || "",
      reversedFrom: t.id,
      attachment: null,
    };
    setData(d => ({ ...d, transactions: [reversal, ...(d.transactions || [])] }));
  };

  // Scoped COA

  // P&L per entity builder
  const buildPL = (eid) => {
    const etxns = eid === "all" ? transactions : transactions.filter(t => t.billingEntityId === eid);
    const efees = eid === "all" ? fees : fees.filter(f => { const p = programs.find(pr=>pr.id===f.programId); return p?.billingEntityId === eid; });
    const revenue = efees.reduce((s,f)=>s+(f.paid||0),0);
    const otherIncome = etxns.filter(t=>t.type==="Income").reduce((s,t)=>s+t.amount,0);
    const expenses = etxns.filter(t=>t.type==="Expense").reduce((s,t)=>s+t.amount,0);
    const byExpCat = {};
    etxns.filter(t=>t.type==="Expense").forEach(t=>{ byExpCat[t.category||"Other"]=(byExpCat[t.category||"Other"]||0)+t.amount; });
    const grossProfit = revenue - expenses;
    const netProfit = revenue + otherIncome - expenses;
    return { revenue, otherIncome, expenses, byExpCat, grossProfit, netProfit };
  };

  // Category breakdowns for reports
  const incomeByCategory = {};
  const expenseByCategory = {};
  scopedTxns.forEach(t => {
    const cat = t.category || "Other";
    if (t.type === "Income") incomeByCategory[cat] = (incomeByCategory[cat] || 0) + t.amount;
    else expenseByCategory[cat] = (expenseByCategory[cat] || 0) + t.amount;
  });

  const entityName = entityFilter === "all" ? "All Entities" : (billingEntities.find(e=>e.id===entityFilter)?.name || entityFilter);

  // ── Entity Selector Bar ──
  const entityBar = (
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:20,padding:"10px 14px",background:"var(--bg-surface)",borderRadius:8,border:"1px solid var(--border)",flexWrap:"wrap"}}>
      <span style={{fontSize:12,fontWeight:600,color:"var(--text-muted)",whiteSpace:"nowrap"}}>🏦 Entity:</span>
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        <button className={`btn btn-sm ${entityFilter==="all"?"btn-primary":"btn-ghost"}`} onClick={()=>setEntityFilter("all")}>All Entities</button>
        {billingEntities.filter(e=>e.active!==false).map(e=>(
          <button key={e.id} className={`btn btn-sm ${entityFilter===e.id?"btn-primary":"btn-ghost"}`} onClick={()=>setEntityFilter(e.id)}>{e.name}</button>
        ))}
      </div>
      {entityFilter !== "all" && activeCurrency !== "THB" && (
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
          <label style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"var(--text-muted)",cursor:"pointer",userSelect:"none"}}>
            <input type="checkbox" checked={showDualCurrency} onChange={e=>setShowDualCurrency(e.target.checked)} style={{width:14,height:14}} />
            Show ≈THB
          </label>
          {showDualCurrency && (
            <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"var(--text-muted)"}}>
              <span>1 HKD =</span>
              <input type="number" value={hkdThbRate} onChange={e=>saveRate(e.target.value)} step="0.01" min="0.1" style={{width:60,padding:"2px 6px",border:"1px solid var(--border)",borderRadius:4,fontSize:11,textAlign:"center"}} />
              <span>THB</span>
              <button className="btn btn-sm btn-ghost" onClick={refreshAirwallexRate} disabled={fxRefreshing} style={{fontSize:10,padding:"2px 8px",color:"var(--accent-blue)"}}>
                {fxRefreshing ? "..." : "Refresh Rate"}
              </button>
              {fxLastRefreshed && <span style={{fontSize:9,opacity:0.6}}>({fxLastRefreshed})</span>}
            </div>
          )}
          <span style={{fontSize:10,color:"var(--text-muted)",fontStyle:"italic",opacity:0.7}}>Source: Airwallex · Manual override available</span>
        </div>
      )}
      {entityFilter !== "all" && activeCurrency === "THB" && (
        <span style={{marginLeft:"auto",fontSize:11,color:"var(--accent-blue)",fontWeight:600,background:"rgba(59,130,246,0.1)",padding:"2px 8px",borderRadius:4}}>{entityName}</span>
      )}
    </div>
  );

  return (
    <div>
      {!modal && (<>
      {!embedded&&<div className="page-header"><h1>Finance & Accounting</h1><p>Track income, expenses, AR/AP, and chart of accounts by entity</p></div>}

      {entityBar}

      <div className="stat-grid">
        <div className="stat-card stat-emerald"><div className="label">Fee Revenue</div><div className="value">{fmtCur(feeRevenue)}</div></div>
        <div className="stat-card stat-blue"><div className="label">Other Income</div><div className="value">{fmtCur(totalIncome)}</div></div>
        <div className="stat-card stat-rose"><div className="label">Total Expenses</div><div className="value">{fmtCur(totalExpense)}</div></div>
        <div className="stat-card stat-amber"><div className="label">AR Outstanding</div><div className="value">{fmtCur(totalAR)}</div></div>
      </div>

      <div className="toolbar" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {(() => {
            const pendingCount = (data.pendingPayments || []).filter(p => p.status === "Pending").length;
            return [
              ["transactions","Transactions"],
              ["ar","Receivables (AR)"],
              ["ap","Payables (AP)"],
              ["pl","P&L Statement"],
              ["reports","Reports"],
              ["approvals", pendingCount > 0 ? `🔔 Approvals (${pendingCount})` : "Payment Approvals"],
              ["settings","⚙ Settings"],
            ].map(([k,label]) => (
              <button key={k} className={`btn btn-sm ${tab===k?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(k)} style={k==="approvals" && pendingCount>0 ? {background:tab===k?undefined:"rgba(251,191,36,.12)",color:tab===k?undefined:"var(--accent-amber)",fontWeight:600} : undefined}>{label}</button>
            ));
          })()}
        </div>
      </div>

      {/* ── Transactions ── */}
      {tab === "transactions" && (
        <div>
          <div className="toolbar">
            <div style={{display:"flex",gap:4}}>{["all","income","expense"].map(t=>(<button key={t} className={`btn btn-sm ${txnFilter===t?"btn-primary":"btn-ghost"}`} onClick={()=>setTxnFilter(t)} style={{textTransform:"capitalize"}}>{t}</button>))}</div>
            <div style={{flex:1}}/><button className="btn btn-primary" onClick={openAddTxn}><Icon name="plus" size={16}/>Add Transaction</button>
          </div>
          <div className="card"><div className="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Entity</th><th>Account</th><th className="text-right">Amount</th><th></th></tr></thead><tbody>
            {filteredTxn.length===0 ? <tr><td colSpan={8} className="empty-state">No transactions</td></tr> :
            filteredTxn.sort((a,b)=>b.date.localeCompare(a.date)).map(t => {
              const ent = billingEntities.find(e=>e.id===t.billingEntityId);
              return (
                <tr key={t.id} style={{opacity:t.category==="Reversal"||t.description?.startsWith("[REVERSED]")?0.65:1,background:t.category==="Reversal"?"rgba(244,63,94,0.03)":""}}>
                  <td>{t.date}</td>
                  <td style={{color:"var(--text-primary)"}}>
                    {t.category==="Reversal"&&<span style={{fontSize:10,background:"rgba(244,63,94,0.12)",color:"var(--accent-rose)",borderRadius:4,padding:"1px 5px",marginRight:5,fontWeight:600}}>REVERSAL</span>}
                    {t.description}
                  </td>
                  <td>{t.category}</td>
                  <td><Badge type={t.type.toLowerCase()}>{t.type}</Badge></td>
                  <td style={{fontSize:11,color:"var(--text-muted)"}}>{ent?.name||"—"}</td>
                  <td>{t.account}</td>
                  <td className="text-right" style={{fontWeight:600,color:t.type==="Income"?"var(--accent-emerald)":"var(--accent-rose)"}}>{t.type==="Income"?"+":"-"}{fmtCur(t.amount)}</td>
                  <td>
                    <div style={{display:"flex",gap:4,justifyContent:"flex-end",alignItems:"center"}}>
                      {t.category!=="Reversal"&&!t.description?.startsWith("[REVERSED]")&&(
                        <button className="btn-icon" title="Reverse transaction" onClick={()=>reverseTxn(t)} style={{color:"var(--accent-amber)"}}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.41"/></svg>
                        </button>
                      )}
                      {t.category==="Reversal"&&(
                        <button className="btn btn-sm" title="Undo this reversal" onClick={()=>{ if(confirm("Undo this reversal? The reversal entry will be deleted.")) removeTxn(t.id); }}
                          style={{fontSize:11,padding:"2px 8px",background:"rgba(245,158,11,0.12)",color:"var(--accent-amber)",border:"1px solid rgba(245,158,11,0.3)",borderRadius:4,fontWeight:600,cursor:"pointer"}}>
                          ↩ Undo
                        </button>
                      )}
                      <button className="btn-icon" onClick={()=>removeTxn(t.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── AR ── */}
      {tab === "ar" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-amber"><div className="label">Total Receivable</div><div className="value">{fmtCur(totalAR)}</div></div>
            <div className="stat-card stat-rose"><div className="label">Overdue</div><div className="value">{arItems.filter(f=>f.status==="Overdue").length}</div></div>
            <div className="stat-card stat-blue"><div className="label">Pending</div><div className="value">{arItems.filter(f=>f.status==="Pending").length}</div></div>
          </div>
          <div className="card"><div className="card-header"><h3>Accounts Receivable — Unpaid Student Fees {entityFilter!=="all"&&`(${entityName})`}</h3></div><div className="table-wrap"><table><thead><tr><th>Student</th><th>Description</th><th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th><th>Due Date</th><th>Status</th></tr></thead><tbody>
            {arItems.length===0 ? <tr><td colSpan={7} className="empty-state">All fees collected</td></tr> :
            arItems.map(f=>(
              <tr key={f.id}>
                <td style={{color:"var(--text-primary)"}}>{f.studentName}</td><td>{f.description}</td>
                <td className="text-right">{fmtConverted(f.amount, f.currency)}</td><td className="text-right">{fmtConverted(f.paid||0, f.currency)}</td>
                <td className="text-right" style={{fontWeight:600,color:"var(--accent-amber)"}}>{fmtConverted(f.outstanding, f.currency)}</td>
                <td>{f.dueDate}</td><td><Badge type={f.status?.toLowerCase()||"pending"}>{f.status||"Pending"}</Badge></td>
              </tr>
            ))}
            {arItems.length>0&&<tr><td colSpan={4} style={{fontWeight:600,textAlign:"right"}}>Total Outstanding</td><td className="text-right" style={{fontWeight:700,color:"var(--accent-amber)",fontSize:15}}>{fmtCur(totalAR, activeCurrency)}</td><td colSpan={2}/></tr>}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── AP ── */}
      {tab === "ap" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-rose"><div className="label">Total Payable</div><div className="value">{fmtCur(totalAP)}</div></div>
            <div className="stat-card stat-violet"><div className="label">Partners</div><div className="value">{apItems.length}</div></div>
          </div>
          <div className="card"><div className="card-header"><h3>Accounts Payable — Partner Commissions</h3></div><div className="table-wrap"><table><thead><tr><th>Partner</th><th>Commission</th><th className="text-right">Fees Collected</th><th className="text-right">Due</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th></tr></thead><tbody>
            {apItems.length===0?<tr><td colSpan={6} className="empty-state">No payables</td></tr>:
            apItems.map(a=>(
              <tr key={a.agencyId}>
                <td style={{color:"var(--text-primary)",fontWeight:500}}>{a.agencyName}</td>
                <td style={{fontSize:12}}>{a.commissionType==="fixed"?`฿${Number(a.commission||0).toLocaleString()}`:`${a.commission||0}%`}</td>
                <td className="text-right">{fmtCur(a.paidFees)}</td>
                <td className="text-right">{fmtCur(a.commissionDue)}</td>
                <td className="text-right">{fmtCur(a.commissionPaid)}</td>
                <td className="text-right" style={{fontWeight:600,color:a.outstanding>0?"var(--accent-rose)":"var(--accent-emerald)"}}>{fmtCur(Math.max(0,a.outstanding))}</td>
              </tr>
            ))}
            {apItems.length>0&&<tr><td colSpan={5} style={{fontWeight:600,textAlign:"right"}}>Total Payable</td><td className="text-right" style={{fontWeight:700,color:"var(--accent-rose)",fontSize:15}}>{fmtCur(totalAP)}</td></tr>}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── P&L Statement ── */}
      {tab === "pl" && (
        <div>
          {/* Consolidated P&L if "All" selected */}
          {entityFilter === "all" ? (
            <div>
              {/* Summary across all entities */}
              {(() => {
                const pl = buildPL("all");
                return (
                  <div className="card" style={{marginBottom:24}}>
                    <div className="card-header"><h3>📊 Consolidated P&L — All Entities</h3></div>
                    <div className="card-body">
                      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:16,marginBottom:20}}>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Fee Revenue</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{fmtCur(pl.revenue)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Other Income</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-blue)"}}>{fmtCur(pl.otherIncome)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Total Expenses</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-rose)"}}>{fmtCur(pl.expenses)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:pl.netProfit>=0?"rgba(34,197,94,0.08)":"rgba(239,68,68,0.08)",borderRadius:8,border:`1px solid ${pl.netProfit>=0?"rgba(34,197,94,0.3)":"rgba(239,68,68,0.3)"}`}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Net Profit</div><div style={{fontSize:20,fontWeight:700,color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{fmtCur(pl.netProfit)}</div></div>
                      </div>
                    </div>
                  </div>
                );
              })()}
              {/* Per-entity breakdown */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                {billingEntities.filter(e=>e.active!==false).map(e=>{
                  const pl = buildPL(e.id);
                  return (
                    <div key={e.id} className="card">
                      <div className="card-header">
                        <h3>{e.name}</h3>
                        <span style={{fontSize:11,padding:"2px 8px",borderRadius:4,fontWeight:600,background:pl.netProfit>=0?"rgba(34,197,94,0.1)":"rgba(239,68,68,0.1)",color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{pl.netProfit>=0?"Profit":"Loss"}: {fmtCur(Math.abs(pl.netProfit))}</span>
                      </div>
                      <div className="card-body" style={{padding:"12px 16px"}}>
                        <div style={{fontSize:13,display:"flex",flexDirection:"column",gap:6}}>
                          <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Fee Revenue</span><span style={{fontWeight:600,color:"var(--accent-emerald)"}}>{fmtCur(pl.revenue)}</span></div>
                          {pl.otherIncome>0&&<div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Other Income</span><span style={{fontWeight:600,color:"var(--accent-blue)"}}>{fmtCur(pl.otherIncome)}</span></div>}
                          <div style={{borderTop:"1px solid var(--border)",margin:"4px 0"}}/>
                          <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Expenses</span><span style={{fontWeight:600,color:"var(--accent-rose)"}}>({fmtCur(pl.expenses)})</span></div>
                          {Object.entries(pl.byExpCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                            <div key={cat} style={{display:"flex",justifyContent:"space-between",paddingLeft:12,fontSize:12}}><span style={{color:"var(--text-muted)"}}>{cat}</span><span style={{color:"var(--text-secondary)"}}>({fmtCur(amt)})</span></div>
                          ))}
                          <div style={{borderTop:"1px solid var(--border)",margin:"4px 0"}}/>
                          <div style={{display:"flex",justifyContent:"space-between",fontWeight:700}}><span>Net Profit / Loss</span><span style={{color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{fmtCur(pl.netProfit)}</span></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {billingEntities.length===0&&<div className="card"><div className="card-body"><div className="empty-state">No billing entities — create one in Billing Entities</div></div></div>}
              </div>
            </div>
          ) : (
            /* Single entity P&L */
            (() => {
              const pl = buildPL(entityFilter);
              return (
                <div className="card">
                  <div className="card-header"><h3>📊 P&L Statement — {entityName}</h3></div>
                  <div className="card-body">
                    <table style={{width:"100%",borderCollapse:"collapse",fontSize:14}}>
                      <tbody>
                        <tr style={{background:"var(--bg-surface)"}}><td colSpan={2} style={{padding:"8px 12px",fontWeight:700,color:"var(--text-primary)",fontSize:13,letterSpacing:".04em",textTransform:"uppercase"}}>Revenue</td></tr>
                        <tr><td style={{padding:"8px 12px 4px 24px",color:"var(--text-secondary)"}}>Fee Revenue (collected)</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:600,color:"var(--accent-emerald)"}}>{fmtCur(pl.revenue)}</td></tr>
                        {pl.otherIncome>0&&<tr><td style={{padding:"4px 12px 8px 24px",color:"var(--text-secondary)"}}>Other Income</td><td style={{padding:"4px 12px",textAlign:"right",fontWeight:600,color:"var(--accent-blue)"}}>{fmtCur(pl.otherIncome)}</td></tr>}
                        <tr style={{borderTop:"1px solid var(--border)"}}><td style={{padding:"8px 12px",fontWeight:700}}>Total Revenue</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:700,color:"var(--accent-emerald)"}}>{fmtCur(pl.revenue+pl.otherIncome)}</td></tr>
                        <tr style={{background:"var(--bg-surface)"}}><td colSpan={2} style={{padding:"8px 12px",fontWeight:700,color:"var(--text-primary)",fontSize:13,letterSpacing:".04em",textTransform:"uppercase",marginTop:8}}>Expenses</td></tr>
                        {Object.entries(pl.byExpCat).length===0
                          ? <tr><td colSpan={2} style={{padding:"8px 12px 8px 24px",color:"var(--text-muted)",fontSize:12}}>No expenses recorded</td></tr>
                          : Object.entries(pl.byExpCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                            <tr key={cat}><td style={{padding:"6px 12px 6px 24px",color:"var(--text-secondary)"}}>{cat}</td><td style={{padding:"6px 12px",textAlign:"right",color:"var(--accent-rose)"}}>({fmtCur(amt)})</td></tr>
                          ))
                        }
                        <tr style={{borderTop:"1px solid var(--border)"}}><td style={{padding:"8px 12px",fontWeight:700}}>Total Expenses</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:700,color:"var(--accent-rose)"}}>({fmtCur(pl.expenses)})</td></tr>
                        <tr style={{borderTop:"2px solid var(--border)",background:pl.netProfit>=0?"rgba(34,197,94,0.05)":"rgba(239,68,68,0.05)"}}><td style={{padding:"14px 12px",fontWeight:800,fontSize:16}}>Net Profit / Loss</td><td style={{padding:"14px 12px",textAlign:"right",fontWeight:800,fontSize:16,color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{fmtCur(pl.netProfit)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* ── Reports ── */}
      {tab === "reports" && (
        <div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
            <div className="card">
              <div className="card-header"><h3>Income by Category</h3></div>
              <div className="card-body">
                {Object.keys(incomeByCategory).length===0?<div className="empty-state">No income recorded</div>:
                Object.entries(incomeByCategory).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                  <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <span style={{color:"var(--text-primary)",fontWeight:500}}>{cat}</span>
                    <span style={{fontWeight:600,color:"var(--accent-emerald)"}}>{fmtCur(amt)}</span>
                  </div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",padding:"12px 0 0",fontWeight:700}}><span>Total Income</span><span style={{color:"var(--accent-emerald)"}}>{fmtCur(totalIncome)}</span></div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3>Expense by Category</h3></div>
              <div className="card-body">
                {Object.keys(expenseByCategory).length===0?<div className="empty-state">No expenses recorded</div>:
                Object.entries(expenseByCategory).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                  <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <span style={{color:"var(--text-primary)",fontWeight:500}}>{cat}</span>
                    <span style={{fontWeight:600,color:"var(--accent-rose)"}}>{fmtCur(amt)}</span>
                  </div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",padding:"12px 0 0",fontWeight:700}}><span>Total Expenses</span><span style={{color:"var(--accent-rose)"}}>{fmtCur(totalExpense)}</span></div>
              </div>
            </div>
          </div>
          <div className="card" style={{marginTop:16}}>
            <div className="card-header"><h3>Summary {entityFilter!=="all"&&`— ${entityName}`}</h3></div>
            <div className="card-body">
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:16}}>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Fee Revenue</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{fmtCur(feeRevenue)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Expenses</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-rose)"}}>{fmtCur(totalExpense)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Receivables</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-amber)"}}>{fmtCur(totalAR)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Payables</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-violet)"}}>{fmtCur(totalAP)}</div></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Payment Approvals ── */}
      {tab === "approvals" && (
        <PaymentApprovalsPanel data={data} setData={setData} fmtCur={fmtCur} />
      )}

      {/* ── Settings ── */}
      {tab === "settings" && (
        <div>
          <div style={{background:"var(--bg-card)",border:"1px solid var(--border)",borderRadius:12,padding:"24px",maxWidth:600}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:4,display:"flex",alignItems:"center",gap:8}}>
              💳 Stripe Payment Integration
              {stripeSaved&&<span style={{fontSize:11,background:"rgba(34,197,94,0.12)",color:"var(--accent-emerald)",borderRadius:4,padding:"2px 8px",fontWeight:600}}>✓ Configured</span>}
            </div>
            <p style={{fontSize:13,color:"var(--text-muted)",marginBottom:20}}>Set your Stripe Publishable Key to enable card payments on the student application form.</p>
            <div style={{display:"flex",gap:10,alignItems:"flex-end",marginBottom:12}}>
              <div style={{flex:1}}>
                <label style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",display:"block",marginBottom:4}}>Publishable Key <span style={{fontWeight:400,color:"var(--text-muted)"}}>(pk_live_... or pk_test_...)</span></label>
                <input value={stripePk} onChange={e=>setStripePk(e.target.value)} placeholder="pk_live_..." style={{width:"100%",padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)",fontFamily:"monospace",boxSizing:"border-box"}}/>
              </div>
              <button className="btn btn-primary" style={{flexShrink:0}} onClick={()=>{ if(!stripePk.trim()){alert("Please paste your Stripe Publishable Key");return;} if(!stripePk.startsWith("pk_")){alert("Must start with pk_live_ or pk_test_");return;} localStorage.setItem("stripePk",stripePk.trim()); setStripeSaved(true); }}>Save</button>
              {stripeSaved&&<button className="btn btn-ghost" style={{flexShrink:0,color:"var(--accent-rose)"}} onClick={()=>{localStorage.removeItem("stripePk");setStripePk("");setStripeSaved(false);}}>Clear</button>}
            </div>
            <div style={{fontSize:11,color:"var(--text-muted)",lineHeight:1.6}}>✅ Publishable key is safe to store here — visible only in your browser.<br/>🔒 Secret key must be in <strong>Netlify → Environment Variables → STRIPE_SECRET_KEY</strong></div>
          </div>
        </div>
      )}

      </>)}
      {modal === "addTxn" && (
        <PagePanel title="Add Transaction" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveTxn}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Date</label><input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></div>
            <div className="form-group"><label>Type</label><select value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))}><option>Income</option><option>Expense</option></select></div>
            <div className="form-group full"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/></div>
            <div className="form-group"><label>Category</label><select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}><option value="">Select...</option><option>Tuition</option><option>Registration</option><option>Commission</option><option>Salary</option><option>Rent</option><option>Utilities</option><option>Marketing</option><option>Supplies</option><option>Other</option></select></div>
            <div className="form-group"><label>Billing Entity</label><select value={form.billingEntityId||""} onChange={e=>setForm(f=>({...f,billingEntityId:e.target.value}))}><option value="">— Unassigned —</option>{billingEntities.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
            <div className="form-group"><label>Account</label><select value={form.account} onChange={e=>setForm(f=>({...f,account:e.target.value}))}>{coa.length>0?coa.map(c=><option key={c.id} value={c.name}>{c.code} - {c.name}</option>):<option>Main Account</option>}</select></div>
            <div className="form-group"><label>Amount</label><input type="number" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/></div>
            <div className="form-group full">
              <FileUpload files={form.attachment?[form.attachment]:[]} onChange={files=>setForm(f=>({...f,attachment:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png,.xlsx,.csv" multiple={false} label="Attachment / Receipt (optional)" hint="Invoice, receipt, or supporting document — max 5MB"/>
            </div>
          </div>
        </PagePanel>
      )}
    </div>
  );
}


// ── Payment Approvals Panel ── (top-level component, never nested, to preserve input focus)
function PaymentApprovalsPanel({ data, setData, fmtCur }) {
  const [filter, setFilter] = useState("Pending"); // Pending | Approved | Rejected | All
  const [viewing, setViewing] = useState(null); // pending payment currently being viewed
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [fxConvertedAmount, setFxConvertedAmount] = useState(""); // HKD/entity-native amount for bank transfers in foreign currency
  const [fxFetching, setFxFetching] = useState(false);
  const [fxRateSource, setFxRateSource] = useState(null); // "airwallex" | "manual" | null
  const [fxFetchedRate, setFxFetchedRate] = useState(null); // { rate, currencyPair, buyAmount } from API
  const [fxFetchError, setFxFetchError] = useState(null);

  const pendingPayments = data.pendingPayments || [];
  const filtered = pendingPayments
    .filter(p => filter === "All" || p.status === filter)
    .sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));

  const counts = {
    Pending: pendingPayments.filter(p => p.status === "Pending").length,
    Approved: pendingPayments.filter(p => p.status === "Approved").length,
    Rejected: pendingPayments.filter(p => p.status === "Rejected").length,
  };

  // Helpers: compute entity + FX needs for the currently viewing payment
  const getViewingEntity = () => {
    if (!viewing) return null;
    const firstFee = (data.fees || []).find(f => (viewing.feeIds || []).includes(f.id));
    if (!firstFee) return null;
    const prog = (data.programs || []).find(p => p.id === firstFee.programId);
    if (!prog) return null;
    return (data.billingEntities || []).find(e => e.id === prog.billingEntityId) || null;
  };
  const viewingEntity = viewing ? getViewingEntity() : null;
  const viewingCurrency = viewing?.currency || "THB";
  const entityCurrency = viewingEntity?.currency || viewingCurrency;
  const needsFxConversion = viewingCurrency !== entityCurrency;

  // Close modal and reset FX state
  const closeModal = () => {
    setViewing(null);
    setRejectNote("");
    setFxConvertedAmount("");
    setFxRateSource(null);
    setFxFetchedRate(null);
    setFxFetchError(null);
    setFxFetching(false);
  };

  // Fetch Airwallex FX rate for auto-fill
  const fetchAirwallexRate = async () => {
    if (!viewing || !needsFxConversion) return;
    setFxFetching(true);
    setFxFetchError(null);
    try {
      const resp = await fetch("/.netlify/functions/get-airwallex-fx-rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellCurrency: viewingCurrency,
          buyCurrency: entityCurrency,
          sellAmount: Number(viewing.amount),
        }),
      });
      const result = await resp.json();
      if (!resp.ok) {
        throw new Error(result.error || `HTTP ${resp.status}`);
      }
      if (result.buyAmount && result.buyAmount > 0) {
        setFxConvertedAmount(result.buyAmount.toFixed(2));
        setFxRateSource("airwallex");
        setFxFetchedRate({
          rate: result.rate,
          currencyPair: result.currencyPair,
          buyAmount: result.buyAmount,
        });
      } else {
        throw new Error("No buyAmount in response");
      }
    } catch (err) {
      console.error("[FX Fetch] failed:", err);
      setFxFetchError(err.message);
      setFxRateSource(null);
    } finally {
      setFxFetching(false);
    }
  };

  // Auto-fetch when opening modal for a pending foreign-currency payment
  useEffect(() => {
    if (viewing && viewing.status === "Pending" && needsFxConversion && !fxConvertedAmount && !fxFetching && !fxFetchError) {
      fetchAirwallexRate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewing?.id, needsFxConversion]);

  // Detect manual override — if user types a value different from fetched, flip source to "manual"
  const handleFxAmountChange = (e) => {
    const val = e.target.value;
    setFxConvertedAmount(val);
    if (fxRateSource === "airwallex" && fxFetchedRate && Number(val).toFixed(2) !== fxFetchedRate.buyAmount.toFixed(2)) {
      setFxRateSource("manual");
    }
  };

  const buildReceiptHTML = (pay, student, prog, be, receiptNo) => {
    const css = `font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#1E293B;`;
    const currency = pay.currency || "THB";
    const fmt = (n) => `${currency} ${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
    // Show each fee's FULL amount (what was paid), not remaining balance
    const feeRows = (pay.feeIds || []).map(fid => {
      const f = (data.fees || []).find(x => x.id === fid);
      if (!f) return "";
      return `<tr><td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9">${f.description}</td><td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9;color:#64748B">${f.dueDate||"—"}</td><td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9;text-align:right;font-weight:600;color:#16A34A">${fmt(f.amount)}</td></tr>`;
    }).join("");

    // Optional FX conversion section — shown only if pay has fxDetails (from approval-time conversion)
    // or if pay itself has fxDetails (legacy) — checks both pay.fxDetails and latest-approved info
    const fxd = pay.fxDetails || null;
    const fxSection = fxd ? `
      <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:14px 16px;margin:0 0 20px">
        <div style="font-size:12px;font-weight:700;color:#1D4ED8;margin-bottom:8px">💱 Currency Conversion</div>
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <tr><td style="padding:3px 0;color:#64748B;width:150px">Original amount</td><td style="padding:3px 0;font-weight:600">${fxd.originalCurrency} ${Number(fxd.originalAmount).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</td></tr>
          <tr><td style="padding:3px 0;color:#64748B">Settled as</td><td style="padding:3px 0;font-weight:600;color:#1D4ED8">${fxd.settlementCurrency} ${Number(fxd.settlementAmount).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}</td></tr>
          <tr><td style="padding:3px 0;color:#64748B">Exchange rate</td><td style="padding:3px 0;font-family:monospace">1 ${fxd.settlementCurrency} = ${Number(fxd.fxRate).toFixed(4)} ${fxd.originalCurrency}</td></tr>
          ${fxd.source ? `<tr><td style="padding:3px 0;color:#64748B">Rate source</td><td style="padding:3px 0;font-size:11px;color:#64748B">${fxd.source === "airwallex-fx-api" ? "Airwallex FX API" : fxd.source === "manual-override" ? "Manual override" : "Bank conversion"}</td></tr>` : ""}
        </table>
      </div>` : "";

    return `<div style="${css}">
      <div style="background:#1E2D5A;padding:24px 32px;text-align:center">
        <div style="font-size:18px;font-weight:700;color:#fff">ADVEX Management School</div>
        <div style="font-size:12px;color:#D4B060;margin-top:4px">Official Payment Receipt</div>
      </div>
      <div style="padding:32px">
        <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:16px;margin:0 0 24px;text-align:center">
          <div style="font-size:13px;color:#166534;font-weight:600">✓ Payment Verified</div>
          <div style="font-size:28px;font-weight:700;color:#16A34A;margin:6px 0">${fmt(pay.amount)}</div>
          <div style="font-size:11px;color:#64748B">Receipt No: <strong>${receiptNo}</strong> · ${new Date().toISOString().slice(0,10)}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;margin:0 0 20px">
          <tr><td style="padding:6px 0;font-size:12px;color:#64748B;width:130px">Student Name</td><td style="padding:6px 0;font-size:13px;font-weight:600">${student.firstName} ${student.lastName}</td></tr>
          <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Student ID</td><td style="padding:6px 0;font-size:13px">${student.id}</td></tr>
          <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Program</td><td style="padding:6px 0;font-size:13px">${prog?.name||"—"}</td></tr>
          ${prog?.awardBody?`<tr><td style="padding:6px 0;font-size:12px;color:#64748B">Award Body</td><td style="padding:6px 0;font-size:13px">${prog.awardBody}</td></tr>`:""}
          <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Payment Method</td><td style="padding:6px 0;font-size:13px">Bank Transfer</td></tr>
          <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Bank Reference</td><td style="padding:6px 0;font-size:13px;font-family:monospace">${pay.bankRef||"—"}</td></tr>
          <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Payment Date</td><td style="padding:6px 0;font-size:13px">${pay.paymentDate||"—"}</td></tr>
        </table>
        ${fxSection}
        <div style="border-top:2px solid #1E2D5A;padding-top:12px">
          <div style="font-size:13px;font-weight:700;color:#1E2D5A;margin-bottom:10px">Items Paid</div>
          <table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden">
            <thead><tr style="background:#F8FAFC"><th style="padding:10px 12px;font-size:11px;text-align:left;color:#64748B;font-weight:600;text-transform:uppercase">Description</th><th style="padding:10px 12px;font-size:11px;text-align:left;color:#64748B;font-weight:600;text-transform:uppercase">Due Date</th><th style="padding:10px 12px;font-size:11px;text-align:right;color:#64748B;font-weight:600;text-transform:uppercase">Amount</th></tr></thead>
            <tbody>${feeRows}</tbody>
            <tfoot><tr style="background:#F8FAFC"><td colspan="2" style="padding:12px;font-size:13px;font-weight:700">Total Paid</td><td style="padding:12px;font-size:15px;font-weight:700;text-align:right;color:#16A34A">${fmt(pay.amount)}</td></tr></tfoot>
          </table>
        </div>
        <p style="font-size:12px;color:#64748B;margin:24px 0 0">Thank you for your payment.</p>
      </div>
      <div style="padding:16px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8;text-align:center">${be?.name||"ADVEX Management School"}<br>Questions? Contact finance@advex.ac.th</div>
    </div>`;
  };

  // Generate + download PDF receipt from a pending payment record (pay)
  // Uses the same window.open + window.print() pattern as FeeReport/StudentPaymentReport
  // Browser's native "Save as PDF" handles the conversion — no external libs needed.
  //
  // Note: Browser print dialog shows Headers/Footers (URL, timestamp) by default — this is a
  // browser chrome feature that CANNOT be disabled via CSS/JS. Users should uncheck
  // "Headers and footers" in the print dialog's "More settings" for cleanest output.
  // We mitigate by: (1) using blob URL instead of about:blank, (2) setting a clean document title.
  const downloadReceiptPDF = (pay) => {
    const firstFee = (data.fees || []).find(f => (pay.feeIds || []).includes(f.id));
    const prog = (data.programs || []).find(p => p.id === firstFee?.programId);
    const be = prog ? (data.billingEntities || []).find(e => e.id === prog.billingEntityId) : null;
    const student = (data.students || []).find(s => s.id === pay.studentId);
    if (!student) {
      alert("Student not found for this payment");
      return;
    }
    const receiptNo = pay.receiptNo || `RCP-${pay.id}`;

    // Build the receipt body HTML (reuse existing template)
    const receiptBody = buildReceiptHTML(pay, student, prog, be, receiptNo);

    // Wrap in full HTML document with print styles + auto-print trigger
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>ADVEX Receipt ${receiptNo}</title>
<style>
  html, body { margin: 0; padding: 0; background: #fff; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; color-adjust: exact; }
  body { padding: 20px 0; }
  @page {
    margin: 10mm;
    size: A4;
  }
  @media print {
    html, body { background: #fff !important; }
    body { padding: 0; }
  }
</style>
</head><body>
${receiptBody}
<script>
  window.onload = function() {
    setTimeout(function() {
      window.print();
    }, 300);
  };
</script>
</body></html>`;

    // Use blob URL for cleaner print dialog header (shows "blob:https://..." instead of "about:blank")
    const blob = new Blob([html], { type: "text/html" });
    const blobUrl = URL.createObjectURL(blob);
    const w = window.open(blobUrl, "_blank");
    if (!w) {
      URL.revokeObjectURL(blobUrl);
      alert("Please allow pop-ups to download the receipt PDF.\n\nTip: In the print dialog, uncheck 'Headers and footers' under 'More settings' for a cleaner PDF.");
      return;
    }
    // Release the blob URL after the print dialog has had time to load
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  };

  const approve = async (pay) => {
    // Determine settlement details (FX conversion if needed)
    const originalAmount = Number(pay.amount);
    const originalCurrency = pay.currency || "THB";
    let settlementAmount = originalAmount;
    let settlementCurrency = originalCurrency;
    let fxDetails = null;

    if (needsFxConversion) {
      const hkdAmount = Number(fxConvertedAmount);
      if (!hkdAmount || hkdAmount <= 0) {
        alert(`⚠ This payment is in ${originalCurrency} but the billing entity is in ${entityCurrency}.\n\nPlease enter the actual deposit amount received in ${entityCurrency} (from your bank statement) before approving.`);
        return;
      }
      settlementAmount = hkdAmount;
      settlementCurrency = entityCurrency;
      fxDetails = {
        originalCurrency,
        originalAmount,
        settlementCurrency: entityCurrency,
        settlementAmount: hkdAmount,
        // FX rate expressed as: how many ORIGINAL units per 1 SETTLEMENT unit
        // e.g. THB 43 / HKD 1 → rate = 43
        fxRate: originalAmount / hkdAmount,
        currencyPair: `${originalCurrency}/${entityCurrency}`,
        source: fxRateSource === "airwallex"
          ? "airwallex-fx-api"
          : fxRateSource === "manual"
          ? "manual-override"
          : "manual-bank-conversion",
        ...(fxRateSource === "airwallex" && fxFetchedRate && {
          airwallexRate: fxFetchedRate.rate,
          airwallexCurrencyPair: fxFetchedRate.currencyPair,
        }),
        recordedAt: new Date().toISOString(),
      };
    }

    const confirmMsg = needsFxConversion
      ? `Approve payment from ${pay.studentName}?\n\nOriginal: ${originalCurrency} ${originalAmount.toLocaleString()}\nSettled:  ${settlementCurrency} ${settlementAmount.toLocaleString()}\nImplied rate: 1 ${settlementCurrency} = ${fxDetails.fxRate.toFixed(4)} ${originalCurrency}\n\nFees will be marked PAID and a receipt emailed.`
      : `Approve payment of ${fmtCur(originalAmount)} from ${pay.studentName}?\n\nThis will mark all associated fees as PAID and email a receipt.`;

    if (!window.confirm(confirmMsg)) return;
    setBusy(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const receiptNo = `RCP-${Date.now().toString(36).toUpperCase()}`;

      // Update fees — fees stay in their original currency (what the student owes)
      // The JE records the settlement amount in entity's native currency
      const updatedFees = (data.fees || []).map(f => {
        if (!pay.feeIds.includes(f.id)) return f;
        return { ...f, paid: f.amount, status: "Paid", paidDate: today, method: "Bank Transfer", gatewayRef: pay.bankRef, receiptNo };
      });

      // Gather program/entity for journal entry
      const firstFee = (data.fees || []).find(f => pay.feeIds.includes(f.id));
      const prog = (data.programs || []).find(p => p.id === firstFee?.programId);
      const be = prog ? (data.billingEntities || []).find(e => e.id === prog.billingEntityId) : null;
      const student = (data.students || []).find(s => s.id === pay.studentId);

      // Look up COA accounts dynamically (don't hardcode 1000/1100)
      const coa = data.chartOfAccounts || [];
      const cashAcct = coa.find(a =>
        a.type === "Asset" && /cash|bank/i.test(a.name || "")
      ) || coa.find(a => a.code === "1000") || { code: "1000", name: "Cash & Bank" };
      const arAcct = coa.find(a =>
        a.type === "Asset" && /receivable/i.test(a.name || "")
      ) || coa.find(a => a.code === "1100") || { code: "1100", name: "Accounts Receivable — Student Fees" };

      // Journal entry (Cash Dr / AR Cr) — uses SETTLEMENT amount + currency (post-FX)
      const descSuffix = fxDetails
        ? ` [FX: ${originalCurrency} ${originalAmount.toFixed(2)} → ${settlementCurrency} ${settlementAmount.toFixed(2)} @ ${fxDetails.fxRate.toFixed(4)}]`
        : "";
      const je = {
        id: `JE-${Date.now()}`,
        date: today,
        description: `Bank transfer payment — ${pay.studentName} (${receiptNo})${descSuffix}`,
        reference: pay.bankRef || pay.id,
        // Entity: new `entity` code + old `billingEntityId` for backward compat
        entity: be?.country || null,
        billingEntityId: prog?.billingEntityId || "",
        currency: settlementCurrency,
        status: "Posted", // required by AccountingModule filter
        source: "payment-approval",
        ...(fxDetails && { fxDetails }),
        lines: [
          // Double-write accountCode (new) + account (old) for backward compat
          { accountCode: cashAcct.code, account: cashAcct.code, accountName: cashAcct.name, debit: settlementAmount, credit: 0 },
          { accountCode: arAcct.code,   account: arAcct.code,   accountName: arAcct.name,   debit: 0, credit: settlementAmount },
        ],
        createdAt: new Date().toISOString(),
      };

      // Build enriched pay object with approval metadata + fxDetails (for receipt display)
      const enrichedPay = {
        ...pay,
        status: "Approved",
        approvedAt: new Date().toISOString(),
        approvedBy: "staff",
        receiptNo,
        ...(fxDetails && { fxDetails }),
      };

      // Update pending record with enriched data (fxDetails included for later re-download)
      const updatedPending = pendingPayments.map(p =>
        p.id === pay.id ? enrichedPay : p
      );

      setData(d => ({
        ...d,
        fees: updatedFees,
        journalEntries: [...(d.journalEntries || []), je],
        pendingPayments: updatedPending,
      }));

      // Send receipt email via form-email function (uses enrichedPay so FX shows in email too)
      if (student && pay.studentEmail) {
        try {
          await fetch("/api/form-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send-receipt",
              email: pay.studentEmail,
              subject: `[ADVEX] Payment Receipt ${receiptNo}`,
              receiptHtml: buildReceiptHTML(enrichedPay, student, prog, be, receiptNo),
            }),
          });
        } catch (e) {
          console.error("Receipt email failed:", e);
          alert("Payment approved, but receipt email failed to send. Student can be notified manually.");
        }
      }

      setViewing(null);
      alert(`✓ Payment approved. Receipt ${receiptNo} sent to ${pay.studentEmail}`);
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setBusy(false);
    }
  };

  const reject = async (pay) => {
    if (!rejectNote.trim()) { alert("Please provide a reason for rejection."); return; }
    if (!window.confirm(`Reject this payment?\n\nReason: ${rejectNote}`)) return;
    setBusy(true);
    try {
      const updatedPending = pendingPayments.map(p =>
        p.id === pay.id ? { ...p, status: "Rejected", rejectedAt: new Date().toISOString(), rejectionNote: rejectNote } : p
      );
      setData(d => ({ ...d, pendingPayments: updatedPending }));
      setViewing(null);
      setRejectNote("");
      alert("Payment rejected. Please notify the student manually with the reason.");
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card stat-amber"><div className="label">Pending</div><div className="value">{counts.Pending}</div><div className="sub">Awaiting verification</div></div>
        <div className="stat-card stat-emerald"><div className="label">Approved</div><div className="value">{counts.Approved}</div><div className="sub">Total processed</div></div>
        <div className="stat-card stat-rose"><div className="label">Rejected</div><div className="value">{counts.Rejected}</div><div className="sub">Declined submissions</div></div>
        <div className="stat-card stat-blue"><div className="label">Total Pending Amount</div><div className="value">{fmtCur(pendingPayments.filter(p=>p.status==="Pending").reduce((s,p)=>s+(p.amount||0),0))}</div></div>
      </div>

      <div className="toolbar" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 4 }}>
          {["Pending", "Approved", "Rejected", "All"].map(s => (
            <button key={s} className={`btn btn-sm ${filter === s ? "btn-primary" : "btn-ghost"}`} onClick={() => setFilter(s)}>
              {s} {s !== "All" && counts[s] > 0 ? `(${counts[s]})` : ""}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3>Bank Transfer Verifications</h3></div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Student</th>
                <th className="text-right">Amount</th>
                <th>Bank Ref</th>
                <th>Payment Date</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="empty-state">No {filter.toLowerCase()} payments</td></tr>
              ) : filtered.map(p => (
                <tr key={p.id}>
                  <td style={{ fontSize: 11, color: "var(--text-muted)" }}>{p.submittedAt ? new Date(p.submittedAt).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.studentName}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{p.studentEmail}</div>
                  </td>
                  <td className="text-right" style={{ fontWeight: 600 }}>{p.currency || "THB"} {Number(p.amount).toLocaleString()}</td>
                  <td style={{ fontSize: 12, fontFamily: "monospace" }}>{p.bankRef || "—"}</td>
                  <td style={{ fontSize: 12 }}>{p.paymentDate || "—"}</td>
                  <td>
                    <Badge type={p.status === "Approved" ? "paid" : p.status === "Rejected" ? "overdue" : "pending"}>{p.status}</Badge>
                  </td>
                  <td>
                    <button className="btn btn-sm btn-primary" onClick={() => { setViewing(p); setRejectNote(""); }}>Review</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Modal */}
      {viewing && (
        <PagePanel
          title={`Payment Review — ${viewing.studentName}`}
          onClose={closeModal}
          footer={
            viewing.status === "Pending" ? (
              <>
                <button className="btn btn-ghost" onClick={closeModal}>Close</button>
                <button className="btn" style={{ background: "var(--accent-rose)", color: "#fff" }} onClick={() => reject(viewing)} disabled={busy}>Reject</button>
                <button
                  className="btn btn-primary"
                  onClick={() => approve(viewing)}
                  disabled={busy || (needsFxConversion && (!fxConvertedAmount || Number(fxConvertedAmount) <= 0))}
                  title={needsFxConversion && !fxConvertedAmount ? "Enter the actual deposited amount in " + entityCurrency + " first" : ""}
                >
                  {busy ? "Processing..." : "✓ Approve & Send Receipt"}
                </button>
              </>
            ) : viewing.status === "Approved" ? (
              <>
                <button className="btn btn-ghost" onClick={closeModal}>Close</button>
                <button
                  className="btn btn-primary"
                  onClick={() => downloadReceiptPDF(viewing)}
                  title="Download a PDF copy of the receipt"
                >
                  📄 Download Receipt PDF
                </button>
              </>
            ) : (
              <button className="btn btn-ghost" onClick={closeModal}>Close</button>
            )
          }
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Student</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{viewing.studentName}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{viewing.studentEmail}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Amount</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "var(--accent-emerald)" }}>{viewing.currency || "THB"} {Number(viewing.amount).toLocaleString()}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Bank Reference</div>
              <div style={{ fontSize: 13, fontFamily: "monospace" }}>{viewing.bankRef || "—"}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Payment Date</div>
              <div style={{ fontSize: 13 }}>{viewing.paymentDate || "—"}</div>
            </div>
          </div>

          {/* Fees being paid */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 8 }}>Items Being Paid</div>
            <div style={{ background: "var(--bg-panel)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
              <table style={{ width: "100%", fontSize: 13 }}>
                <thead><tr style={{ background: "var(--bg-card)" }}><th style={{ padding: "8px 12px", textAlign: "left" }}>Description</th><th style={{ padding: "8px 12px", textAlign: "left" }}>Due</th><th style={{ padding: "8px 12px", textAlign: "right" }}>Amount</th></tr></thead>
                <tbody>
                  {(viewing.feeIds || []).map(fid => {
                    const f = (data.fees || []).find(x => x.id === fid);
                    if (!f) return <tr key={fid}><td colSpan={3} style={{ padding: 10, color: "var(--accent-rose)" }}>Fee {fid} not found</td></tr>;
                    return <tr key={fid}><td style={{ padding: "8px 12px" }}>{f.description}</td><td style={{ padding: "8px 12px", color: "var(--text-muted)" }}>{f.dueDate}</td><td style={{ padding: "8px 12px", textAlign: "right", fontWeight: 600 }}>{fmtCur(f.amount - (f.paid || 0), f.currency)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* FX Conversion — shown only when transaction currency differs from entity native currency */}
          {needsFxConversion && viewing.status === "Pending" && (
            <div style={{ marginBottom: 20, padding: 16, background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.35)", borderRadius: 10 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#1D4ED8", display: "flex", alignItems: "center", gap: 6 }}>
                  💱 Currency Conversion Required
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={fetchAirwallexRate}
                  disabled={fxFetching}
                  style={{ fontSize: 11, padding: "4px 10px" }}
                  title="Re-fetch current rate from Airwallex"
                >
                  {fxFetching ? "⏳ Fetching..." : "🔄 Refresh rate"}
                </button>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
                Student paid in <strong>{viewingCurrency}</strong>, but the billing entity ({viewingEntity?.name || "entity"}) settles in <strong>{entityCurrency}</strong>.
                {fxRateSource === "airwallex" && " Rate pre-filled from Airwallex — override if your bank used a different rate."}
                {fxRateSource === "manual" && " You've entered a custom amount (overrides Airwallex rate)."}
                {!fxRateSource && !fxFetching && " Enter the actual amount deposited in the entity's bank account."}
              </div>

              {fxFetchError && (
                <div style={{ padding: "8px 12px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 6, fontSize: 12, color: "#B91C1C", marginBottom: 10 }}>
                  ⚠ Could not fetch Airwallex rate: {fxFetchError}. Please enter the amount manually from your bank statement.
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Original (from slip)</div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{viewingCurrency} {Number(viewing.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4, display: "flex", alignItems: "center", gap: 4 }}>
                    Deposited in {entityCurrency} <span style={{ color: "var(--accent-rose)" }}>*</span>
                    {fxRateSource === "airwallex" && (
                      <span style={{ fontSize: 9, background: "rgba(16,185,129,0.15)", color: "#047857", padding: "1px 6px", borderRadius: 10, fontWeight: 700, letterSpacing: 0.3 }}>AIRWALLEX</span>
                    )}
                    {fxRateSource === "manual" && (
                      <span style={{ fontSize: 9, background: "rgba(251,191,36,0.2)", color: "#B45309", padding: "1px 6px", borderRadius: 10, fontWeight: 700, letterSpacing: 0.3 }}>OVERRIDE</span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={fxFetching ? "Fetching..." : `e.g. ${(Number(viewing.amount) * 0.23).toFixed(2)}`}
                    value={fxConvertedAmount}
                    onChange={handleFxAmountChange}
                    disabled={fxFetching}
                    style={{ width: "100%", padding: "6px 10px", border: "1px solid var(--border)", borderRadius: 6, fontSize: 14, fontWeight: 600, opacity: fxFetching ? 0.6 : 1 }}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Implied FX rate</div>
                  <div style={{ fontSize: 14, fontFamily: "monospace", paddingTop: 6 }}>
                    {fxConvertedAmount && Number(fxConvertedAmount) > 0
                      ? `1 ${entityCurrency} = ${(Number(viewing.amount) / Number(fxConvertedAmount)).toFixed(4)} ${viewingCurrency}`
                      : "—"}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 10, fontStyle: "italic" }}>
                💡 JE จะถูกบันทึกใน {entityCurrency} ตาม rate นี้ — fee ของนักเรียนยังคงเป็น {viewingCurrency} ตามเดิม
              </div>
            </div>
          )}

          {/* Show converted amount for already-approved payments with FX */}
          {viewing.status === "Approved" && needsFxConversion && (
            <div style={{ marginBottom: 20, padding: 12, background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: 8, fontSize: 12, color: "var(--text-muted)" }}>
              ℹ Payment was converted from {viewingCurrency} to {entityCurrency} at approval time. See Journal Entries for details.
            </div>
          )}

          {viewing.note && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Student Note</div>
              <div style={{ fontSize: 13, padding: 10, background: "var(--bg-panel)", borderRadius: 6 }}>{viewing.note}</div>
            </div>
          )}

          {/* Slip */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom: 8 }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600 }}>Payment Slip</div>
              {viewing.slip && (
                <div style={{ display:"flex",gap:6 }}>
                  <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }}
                    onClick={() => openDataUrlInNewTab(viewing.slip, `slip-${viewing.id || "payment"}.${viewing.slip.startsWith("data:application/pdf") ? "pdf" : "jpg"}`)}
                    title="View in new tab">👁 View</button>
                  <button className="btn btn-sm btn-primary" style={{ fontSize:11 }}
                    onClick={() => {
                      const ext = viewing.slip.startsWith("data:application/pdf") ? "pdf"
                        : viewing.slip.startsWith("data:image/png") ? "png"
                        : viewing.slip.startsWith("data:image/") ? "jpg"
                        : "file";
                      const stuName = viewing.studentName ? viewing.studentName.replace(/\s+/g,"_") : (viewing.studentId || "student");
                      downloadDataUrl(viewing.slip, `slip-${stuName}-${viewing.id || Date.now()}.${ext}`);
                    }}
                    title="Download slip">↓ Download</button>
                </div>
              )}
            </div>
            {viewing.slip ? (
              viewing.slip.startsWith("data:application/pdf") ? (
                <a href={viewing.slip} target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ textDecoration: "none" }}>📄 Open PDF Slip in New Tab</a>
              ) : (
                <img src={viewing.slip} alt="Payment slip" style={{ maxWidth: "100%", maxHeight: 500, border: "1px solid var(--border)", borderRadius: 8 }} />
              )
            ) : (
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>No slip attached</div>
            )}
          </div>

          {viewing.status === "Pending" && (
            <div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Rejection Reason (only required if rejecting)</div>
              <textarea value={rejectNote} onChange={e => setRejectNote(e.target.value)} rows={2} placeholder="e.g., Slip is unclear, amount doesn't match, wrong account..." style={{ width: "100%", padding: 10, border: "1px solid var(--border)", borderRadius: 6, fontSize: 13, fontFamily: "inherit", background: "var(--bg-input)", color: "var(--text-primary)", resize: "vertical", boxSizing: "border-box" }} />
            </div>
          )}

          {viewing.status === "Rejected" && viewing.rejectionNote && (
            <div style={{ background: "#FEE2E2", border: "1px solid #FCA5A5", borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 11, color: "var(--accent-rose)", fontWeight: 700, textTransform: "uppercase", marginBottom: 4 }}>Rejection Reason</div>
              <div style={{ fontSize: 13, color: "#991B1B" }}>{viewing.rejectionNote}</div>
            </div>
          )}

          {viewing.status === "Approved" && viewing.receiptNo && (
            <div style={{ background: "#DCFCE7", border: "1px solid #86EFAC", borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 11, color: "var(--accent-emerald)", fontWeight: 700, textTransform: "uppercase", marginBottom: 4 }}>Approved</div>
              <div style={{ fontSize: 13, color: "#166534" }}>Receipt <strong>{viewing.receiptNo}</strong> · {new Date(viewing.approvedAt).toLocaleString()}</div>
            </div>
          )}
        </PagePanel>
      )}
    </div>
  );
}


const printStudentPaymentPDF = (student, fees, programs, agencyName) => {
  const fmtCur = n => `฿${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  const fullName = `${student.firstName} ${student.lastName}`;
  const progIds = [...new Set(fees.map(f=>f.programId).filter(Boolean))];
  const grandTotal = fees.reduce((s,f)=>s+f.amount,0);
  const grandPaid  = fees.reduce((s,f)=>s+f.paid,0);
  const grandBal   = grandTotal - grandPaid;

  const bodyRows = (progIds.length>0?progIds:[null]).map(pid => {
    const pf = pid ? fees.filter(f=>f.programId===pid) : fees;
    const prog = programs?.find(p=>p.id===pid);
    const pTotal = pf.reduce((s,f)=>s+f.amount,0);
    const pPaid  = pf.reduce((s,f)=>s+f.paid,0);
    const pBal   = pTotal - pPaid;
    const rows = pf.map((f,i) => {
      const bal = f.amount-f.paid;
      const over = f.status==="Overdue";
      return `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
        <td style="padding:7px 10px;font-size:12px">${f.description}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px">${fmtCur(f.amount)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;color:#16a34a">${fmtCur(f.paid)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:600;color:${bal>0?"#d97706":"#16a34a"}">${fmtCur(bal)}</td>
        <td style="padding:7px 10px;font-size:12px;color:${over?"#dc2626":"#555"}">${f.dueDate||"—"}</td>
        <td style="padding:7px 10px;font-size:12px;font-weight:600;color:${f.status==="Paid"?"#16a34a":over?"#dc2626":"#d97706"}">${f.status}</td>
      </tr>`;
    }).join("");
    return `
      <tr><td colspan="6" style="padding:10px 10px 4px;font-weight:700;font-size:13px;color:#1e293b;background:#eff6ff;border-top:2px solid #bfdbfe">${prog?.name||"General"}<span style="float:right;font-weight:600;color:${pBal>0?"#d97706":"#16a34a"}">Balance: ${fmtCur(pBal)}</span></td></tr>
      ${rows}
      <tr style="background:#f0fdf4"><td style="padding:7px 10px;font-size:12px;font-weight:600">Subtotal</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:600">${fmtCur(pTotal)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:600;color:#16a34a">${fmtCur(pPaid)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:700;color:${pBal>0?"#d97706":"#16a34a"}">${fmtCur(pBal)}</td>
        <td colspan="2"></td></tr>`;
  }).join("");

  const outstanding = fees.filter(f=>f.status!=="Paid");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payment Details — ${fullName}</title>
  <style>body{font-family:Arial,sans-serif;margin:0;padding:28px 32px;color:#333}h1{font-size:20px;margin:0 0 2px;color:#1e293b}.sub{font-size:12px;color:#64748b;margin:0 0 20px}table{width:100%;border-collapse:collapse}th{background:#1e2d5a;color:#fff;padding:8px 10px;font-size:11px;font-weight:600;text-transform:uppercase;text-align:left}.r{text-align:right}.grand{margin-top:16px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;display:flex;justify-content:space-between}.grand-val{font-size:18px;font-weight:700;color:${grandBal>0?"#d97706":"#16a34a"}}@media print{body{padding:16px}}</style>
  </head><body>
  <h1>Payment Details — ${fullName}</h1>
  <div class="sub">ID: ${student.id} &nbsp;·&nbsp; Partner: ${agencyName||"—"} &nbsp;·&nbsp; Printed: ${printDate}</div>
  <table><thead><tr><th>Description</th><th class="r">Amount</th><th class="r">Paid</th><th class="r">Balance</th><th>Due Date</th><th>Status</th></tr></thead>
  <tbody>${bodyRows}</tbody></table>
  <div class="grand"><span style="font-size:14px;font-weight:600;color:#475569">Total Outstanding</span><span class="grand-val">${fmtCur(grandBal)}</span></div>
  ${outstanding.length>0?`<p style="font-size:11px;color:#64748b;margin-top:8px">⚠ ${outstanding.length} installment(s) pending/overdue</p>`:`<p style="font-size:11px;color:#16a34a;margin-top:8px">✓ All fees paid</p>`}
  <script>window.onload=()=>window.print();</script></body></html>`;
  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups to print the report."); return; }
  w.document.write(html); w.document.close();
}



export const StudentPaymentReport = ({ data, onBack }) => {
  const [search, setSearch] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("All");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;

  const students = useMemo(() => {
    let list = data.students || [];
    if (agencyFilter !== "All") list = list.filter(s => s.agencyId === agencyFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(q)); }
    return list.map(s => {
      const fees = (data.fees||[]).filter(f=>f.studentId===s.id);
      const total = fees.reduce((sum,f)=>sum+f.amount,0);
      const paid  = fees.reduce((sum,f)=>sum+f.paid,0);
      const bal   = total - paid;
      const overdue = fees.some(f=>f.status==="Overdue");
      const agency = data.agencies?.find(a=>a.id===s.agencyId);
      return {...s, fees, total, paid, bal, overdue, agencyName: agency?.name||"—"};
    });
  }, [data, search, agencyFilter]);

  const PayDetailBody = ({ s }) => {
    const progIds = [...new Set(s.fees.map(f=>f.programId).filter(Boolean))];
    const grandTotal = s.fees.reduce((sum,f)=>sum+f.amount,0);
    const grandPaid  = s.fees.reduce((sum,f)=>sum+f.paid,0);
    const grandBal   = grandTotal - grandPaid;
    return (
      <>
        <div style={{marginBottom:14,display:"flex",gap:12,flexWrap:"wrap"}}>
          {[["Total Fees",fmtCur(grandTotal),"var(--bg-surface)","var(--text-primary)"],["Paid",fmtCur(grandPaid),"rgba(16,185,129,0.08)","var(--accent-emerald)"],["Outstanding",fmtCur(grandBal),grandBal>0?"rgba(245,158,11,0.08)":"rgba(16,185,129,0.08)",grandBal>0?"var(--accent-amber)":"var(--accent-emerald)"]].map(([lbl,val,bg,col])=>(
            <div key={lbl} style={{background:bg,borderRadius:8,padding:"8px 14px",flex:1,minWidth:100}}>
              <div style={{fontSize:11,color:"var(--text-muted)",marginBottom:2}}>{lbl}</div>
              <div style={{fontWeight:700,fontSize:16,color:col}}>{val}</div>
            </div>
          ))}
        </div>
        {(progIds.length>0?progIds:[null]).map(pid => {
          const pf = pid ? s.fees.filter(f=>f.programId===pid) : s.fees;
          const prog = data.programs?.find(p=>p.id===pid);
          const pBal = pf.reduce((sum,f)=>sum+(f.amount-f.paid),0);
          return (
            <div key={pid||"g"} style={{marginBottom:14}}>
              <div style={{display:"flex",justifyContent:"space-between",padding:"7px 12px",background:"rgba(59,130,246,0.07)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:"8px 8px 0 0"}}>
                <span style={{fontWeight:700,fontSize:13,color:"var(--accent-blue)"}}>{prog?.name||"General"}</span>
                <span style={{fontSize:12,fontWeight:600,color:pBal>0?"var(--accent-amber)":"var(--accent-emerald)"}}>Balance: {fmtCur(pBal)}</span>
              </div>
              <div style={{border:"1px solid rgba(59,130,246,0.15)",borderTop:"none",borderRadius:"0 0 8px 8px",overflow:"hidden"}}>
                <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                  <thead><tr style={{background:"var(--bg-surface)"}}>
                    {["Installment","Amount","Paid","Balance","Due Date","Status"].map((h,i)=>(
                      <th key={h} style={{padding:"6px 10px",fontWeight:600,color:"var(--text-secondary)",textAlign:i>0&&i<4?"right":"left",fontSize:11}}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {pf.map((f,i) => {
                      const bal=f.amount-f.paid; const over=f.status==="Overdue";
                      return (<tr key={f.id} style={{background:i%2===0?"transparent":"var(--bg-surface)",borderTop:"1px solid var(--border)"}}>
                        <td style={{padding:"7px 10px",color:"var(--text-primary)"}}>{f.description}</td>
                        <td style={{padding:"7px 10px",textAlign:"right"}}>{fmtCur(f.amount, f.currency)}</td>
                        <td style={{padding:"7px 10px",textAlign:"right",color:"var(--accent-emerald)"}}>{fmtCur(f.paid, f.currency)}</td>
                        <td style={{padding:"7px 10px",textAlign:"right",fontWeight:600,color:bal>0?"var(--accent-amber)":"var(--accent-emerald)"}}>{fmtCur(bal, f.currency)}</td>
                        <td style={{padding:"7px 10px",fontSize:11,color:over?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate||"—"}</td>
                        <td style={{padding:"7px 10px"}}><Badge type={f.status==="Paid"?"active":over?"danger":"pending"}>{f.status}</Badge></td>
                      </tr>);
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
        {s.fees.length===0 && <div style={{textAlign:"center",padding:"24px",color:"var(--text-muted)"}}>No fee records found.</div>}
      </>
    );
  };

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-ghost btn-sm" onClick={onBack} style={{marginBottom:8,fontSize:12}}>← Back to Reports</button>
        <h1>Student Payment Detail</h1>
        <p>Per-student payment breakdown by program and installment</p>
      </div>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={agencyFilter} onChange={e=>setAgencyFilter(e.target.value)}>
          <option value="All">All Partners</option>
          {(data.agencies||[]).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Student</th><th>Partner</th><th>Program(s)</th><th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th><th>Actions</th></tr></thead>
        <tbody>
          {students.length===0 ? <tr><td colSpan={7} className="empty-state">No students found</td></tr> :
          students.map(s => {
            const progNames = [...new Set(s.fees.map(f=>f.programId).filter(Boolean))].map(pid=>data.programs?.find(p=>p.id===pid)?.name||pid).join(", ")||"—";
            return (<tr key={s.id}>
              <td><div style={{fontWeight:600,color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</div><div style={{fontSize:11,color:"var(--text-muted)"}}>{s.id}</div></td>
              <td style={{fontSize:12,color:"var(--text-secondary)"}}>{s.agencyName}</td>
              <td style={{fontSize:12,color:"var(--text-secondary)",maxWidth:180}}>{progNames}</td>
              <td className="text-right" style={{fontWeight:500}}>{fmtCur(s.total)}</td>
              <td className="text-right" style={{color:"var(--accent-emerald)"}}>{fmtCur(s.paid)}</td>
              <td className="text-right" style={{fontWeight:600,color:s.bal>0?(s.overdue?"var(--accent-rose)":"var(--accent-amber)"):"var(--accent-emerald)"}}>{fmtCur(s.bal)}{s.overdue?" ⚠":""}</td>
              <td><div style={{display:"flex",gap:6}}>
                <button className="btn btn-sm btn-ghost" onClick={()=>setSelectedStudent(s)} style={{fontSize:11}}>Details</button>
                <button className="btn btn-sm btn-primary" onClick={()=>printStudentPaymentPDF(s,s.fees,data.programs,s.agencyName)} style={{fontSize:11}}>⬇ PDF</button>
              </div></td>
            </tr>);
          })}
        </tbody>
      </table></div></div>
      {selectedStudent && (
        <PagePanel title={`Payment Details — ${selectedStudent.firstName} ${selectedStudent.lastName}`} onClose={()=>setSelectedStudent(null)}
          footer={<div style={{display:"flex",gap:8,width:"100%"}}><button className="btn btn-primary" onClick={()=>printStudentPaymentPDF(selectedStudent,selectedStudent.fees,data.programs,selectedStudent.agencyName)}>⬇ PDF Report</button><div style={{flex:1}}/><button className="btn btn-ghost" onClick={()=>setSelectedStudent(null)}>Close</button></div>}>
          <PayDetailBody s={selectedStudent} />
        </PagePanel>
      )}
    </div>
  );
}


export default function FinanceAccountingModule({ data, setData, onLog, initialTab }) {
  const [tab, setTab] = useState(initialTab || "fees");
  return (
    <div>
      <div className="page-header"><h1>Finance & Accounting</h1><p>Fee management, transactions, AR/AP, and P&L</p></div>
      <div className="toolbar" style={{marginBottom:20}}>
        <div style={{display:"flex",gap:4}}>
          <button className={`btn btn-sm ${tab==="fees"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("fees")}>💵 Fee Management</button>
          <button className={`btn btn-sm ${tab==="finance"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("finance")}>📊 Finance & Ledger</button>
          <button className={`btn btn-sm ${tab==="accounting"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("accounting")}>📒 Accounting</button>
        </div>
      </div>
      {tab==="fees"&&<FeesModule data={data} setData={setData} onLog={onLog} embedded />}
      {tab==="finance"&&<FinanceModule data={data} setData={setData} embedded />}
      {tab==="accounting"&&<AccountingModule data={data} setData={setData} />}
    </div>
  );
}


