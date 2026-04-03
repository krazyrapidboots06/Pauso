// FinanceModule.jsx — Fee management, finance & accounting
// Extracted from App.jsx
import { useState, useMemo } from "react";
import { genId, formatCurrency } from "./utils.js";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";
import { createAutoJE } from "./JournalEntryModule.jsx";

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



const FeesModule = ({ data, setData, onLog, embedded }) => {
  const [search, setSearch] = useState(""); const [statusFilter, setStatusFilter] = useState("All");
  const [modal, setModal] = useState(null); const [form, setForm] = useState({});
  const [studentSearch, setStudentSearch] = useState("");
  const [editFee, setEditFee] = useState(null);
  const [fxRates, setFxRates] = useState({}); // { "THB_USD": 0.0278, ... }
  const [fxLoading, setFxLoading] = useState(false);

  const fetchFxRate = async (from, to) => {
    const key = `${from}_${to}`;
    if (fxRates[key] || from === to) return;
    setFxLoading(true);
    try {
      const res = await fetch(`/.netlify/functions/get-fx-rate?from=${from}&to=${to}`);
      if (res.ok) { const d = await res.json(); setFxRates(r => ({ ...r, [key]: d.rate })); }
    } catch(e) {}
    setFxLoading(false);
  };

  const getBillingEntity = (fee) => (data.billingEntities||[]).find(be => be.id === fee.billingEntityId);
  const getStudentBillingEntity = (studentId) => {
    const stu = data.students?.find(s => s.id === studentId);
    if (!stu) return null;
    const primEnr = (stu.enrollments||[])[0];
    const prog = primEnr ? data.programs?.find(p => p.id === primEnr.programId) : data.programs?.find(p => p.id === stu.programId);
    return prog ? (data.billingEntities||[]).find(be => be.id === prog.billingEntityId) : null;
  };

  const filtered = useMemo(() => {
    let list = data.fees.map(f => ({ ...f, student: data.students.find(s => s.id === f.studentId) }));
    if (statusFilter !== "All") list = list.filter(f => f.status === statusFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(f => `${f.student?.firstName||""} ${f.student?.lastName||""} ${f.studentId} ${f.description}`.toLowerCase().includes(q)); }
    return list;
  }, [data.fees, data.students, statusFilter, search]);

  // Filtered student list for search-in-add
  const filteredStudents = useMemo(() => {
    if (!studentSearch) return data.students;
    const q = studentSearch.toLowerCase();
    return data.students.filter(s => `${s.id} ${s.firstName} ${s.lastName}`.toLowerCase().includes(q));
  }, [data.students, studentSearch]);

  const openAdd = () => { setForm({ studentId:"",description:"",amount:"",currency:"THB",billingEntityId:"",localAmount:"",fxRate:"",paid:"0",dueDate:"",paidDate:"",status:"Pending",method:"",receipt:null }); setStudentSearch(""); setModal("add"); };

  const openEdit = (fee) => {
    setEditFee(fee);
    const be = getBillingEntity(fee) || getStudentBillingEntity(fee.studentId);
    setForm({ studentId: fee.studentId, description: fee.description, amount: String(fee.amount), paid: String(fee.paid),
      dueDate: fee.dueDate||"", paidDate: fee.paidDate||"", status: fee.status, method: fee.method||"", receipt: fee.receipt||null,
      currency: fee.currency || be?.currency || "THB", billingEntityId: fee.billingEntityId || be?.id || "",
      localAmount: fee.localAmount ? String(fee.localAmount) : "", fxRate: fee.fxRate ? String(fee.fxRate) : "" });
    if (be) fetchFxRate(be.currency, "USD");
    setModal("edit");
  };

  const save = () => {
    const fee = { ...form, id: genId("FEE"), amount: Number(form.amount), paid: Number(form.paid),
      currency: form.currency || "THB", billingEntityId: form.billingEntityId || "",
      localAmount: form.localAmount ? Number(form.localAmount) : undefined,
      fxRate: form.fxRate ? Number(form.fxRate) : undefined };
    setData(d => {
      let updated = { ...d, fees: [...d.fees, fee] };
      // Legacy TXN (backward compat)
      if (Number(form.paid) > 0) {
        const txn = { id: genId("TXN"), date: form.paidDate || new Date().toISOString().slice(0,10), type: "Income", category: "Tuition", description: `${form.studentId} - ${form.description}`, amount: Number(form.paid), account: "Main Account" };
        updated = { ...updated, transactions: [...updated.transactions, txn] };
      }
      // Auto-JE: fee assigned → Dr AR / Cr Deferred Revenue
      updated = createAutoJE(updated, "fee_assigned", { fee, amount: fee.amount });
      // Auto-JE: payment received (if paid > 0) → Dr Cash / Cr AR + Dr Deferred Rev / Cr Revenue
      if (Number(form.paid) > 0) {
        updated = createAutoJE(updated, "payment", { fee: { ...fee, paidDate: form.paidDate || new Date().toISOString().slice(0,10) }, amount: Number(form.paid) });
      }
      return updated;
    });
    setModal(null);
  };

  const saveEdit = () => {
    setData(d => ({
      ...d,
      fees: d.fees.map(f => f.id === editFee.id ? { ...f, description: form.description, amount: Number(form.amount), paid: Number(form.paid),
        dueDate: form.dueDate, paidDate: form.paidDate, status: form.status, method: form.method, receipt: form.receipt,
        currency: form.currency||"THB", billingEntityId: form.billingEntityId||"",
        localAmount: form.localAmount ? Number(form.localAmount) : undefined, fxRate: form.fxRate ? Number(form.fxRate) : undefined } : f),
    }));
    setModal(null); setEditFee(null);
  };

  const reverseFee = (fee) => {
    if (!confirm(`Reverse payment for "${fee.description}"? This will reset the paid amount to 0 and status to Pending.`)) return;
    setData(d => {
      let updated = {
        ...d,
        fees: d.fees.map(f => f.id === fee.id ? { ...f, paid: 0, status: "Pending", paidDate: null, method: null } : f),
        transactions: [...d.transactions, { id: genId("TXN"), date: new Date().toISOString().slice(0,10), type: "Expense", category: "Reversal", description: `[REVERSED] ${fee.studentId} - ${fee.description}`, amount: fee.paid, account: "Main Account" }],
      };
      // Auto-JE: reversal → reverse payment + reverse revenue
      updated = createAutoJE(updated, "reversal", { fee, amount: fee.paid });
      return updated;
    });
    if (onLog) onLog("Reversed payment", `${fee.id} — ${fee.description} — ฿${fee.paid.toLocaleString()} reversed`);
  };

  const markPaid = (fee) => {
    const remaining = fee.amount - fee.paid;
    const paidDate = new Date().toISOString().slice(0,10);
    setData(d => {
      let updated = {
        ...d,
        fees: d.fees.map(f => f.id === fee.id ? { ...f, paid: f.amount, status: "Paid", paidDate, method: "Bank Transfer" } : f),
        transactions: [...d.transactions, { id: genId("TXN"), date: paidDate, type: "Income", category: "Tuition", description: `${fee.studentId} - ${fee.description}`, amount: remaining, account: "Main Account" }],
      };
      // Auto-JE: payment → Dr Cash / Cr AR + Dr Deferred Rev / Cr Revenue
      updated = createAutoJE(updated, "payment", { fee: { ...fee, paidDate }, amount: remaining });
      return updated;
    });
    if (onLog) onLog("Marked fee as Paid", `${fee.id} — ${fee.description} — ฿${fee.amount.toLocaleString()}`);
  };

  const totalDue = data.fees.reduce((s,f) => s + f.amount, 0);
  const totalPaid = data.fees.reduce((s,f) => s + f.paid, 0);



  return (
    <div>
      {!embedded&&(<div className="page-header"><h1>Fee Management</h1><p>Track student fees and payments</p></div>)}
      {!modal && (<>
      <div className="stat-grid">
        <div className="stat-card stat-emerald"><div className="label">Total Collected</div><div className="value">{formatCurrency(totalPaid)}</div></div>
        <div className="stat-card stat-amber"><div className="label">Outstanding</div><div className="value">{formatCurrency(totalDue - totalPaid)}</div></div>
        <div className="stat-card stat-rose"><div className="label">Overdue</div><div className="value">{data.fees.filter(f=>f.status==="Overdue").length}</div></div>
        <div className="stat-card stat-blue"><div className="label">Collection Rate</div><div className="value">{totalDue > 0 ? Math.round((totalPaid/totalDue)*100) : 0}%</div></div>
      </div>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search fees..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>All</option><option>Paid</option><option>Pending</option><option>Overdue</option><option>Partial</option></select>
        <div style={{flex:1}}/><button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={16}/>Add Fee</button>
      </div>
      <div className="card"><div className="table-wrap"><table><thead><tr><th>ID</th><th>Student</th><th>Program</th><th>Description</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th>Due Date</th><th>Status</th><th>Receipt</th><th>Actions</th></tr></thead><tbody>
        {filtered.length === 0 ? <tr><td colSpan={10} className="empty-state">No fees found</td></tr> :
        filtered.map(f => (
          <tr key={f.id}>
            <td style={{fontWeight:600,color:"var(--text-primary)"}}>{f.id}</td>
            <td>{f.student ? `${f.student.firstName} ${f.student.lastName}` : f.studentId}</td>
            <td style={{fontSize:12,color:"var(--text-secondary)"}}>{data.programs?.find(p=>p.id===f.programId)?.name||"—"}</td>
            <td>{f.description}</td>
            <td className="text-right" style={{fontWeight:600}}>
              {f.currency && f.currency !== "THB" ? <><span style={{fontSize:11,color:"var(--text-muted)",marginRight:3}}>{f.currency}</span>{Number(f.amount).toLocaleString()}</> : formatCurrency(f.amount)}
              {f.localAmount && f.currency !== "USD" ? <div style={{fontSize:10,color:"var(--text-muted)"}}>≈ USD {Number(f.localAmount).toLocaleString()}</div> : null}
            </td>
            <td className="text-right">
              {f.currency && f.currency !== "THB" ? <><span style={{fontSize:11,color:"var(--text-muted)",marginRight:3}}>{f.currency}</span>{Number(f.paid).toLocaleString()}</> : formatCurrency(f.paid)}
            </td>
            <td>{f.dueDate}</td>
            <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
            <td>{f.receipt ? <a href={f.receipt.key?Netlify.getFileUrl(f.receipt.key):f.receipt.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View receipt" style={{color:"var(--accent-emerald)"}}><Icon name="file" size={14}/></a> : <span style={{color:"var(--text-muted)",fontSize:12}}>&mdash;</span>}</td>
            <td>
              <div style={{display:"flex",gap:4,alignItems:"center"}}>
{f.status !== "Paid" && (() => {
                  const be = getBillingEntity(f);
                  
                  return <button className="btn btn-sm btn-primary" onClick={()=>markPaid(f)} title="Mark as Paid"><Icon name="check" size={12}/>Mark Paid</button>;
                })()}
                <button className="btn-icon" title="Edit" onClick={()=>openEdit(f)}><Icon name="edit" size={14}/></button>
                {f.status === "Paid" && <button className="btn-icon" title="Reverse payment" onClick={()=>reverseFee(f)} style={{color:"var(--accent-rose)"}}><Icon name="sync" size={14}/></button>}
              </div>
            </td>
          </tr>
        ))}
      </tbody></table></div></div>
      </>)}
      {modal === "add" && (
        <PagePanel title="Add Fee Record" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full">
              <label>Student Search</label>
              <input placeholder="Type name or ID to filter..." value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Student</label>
              <select value={form.studentId} onChange={e=>{
                const sid = e.target.value;
                const be = getStudentBillingEntity(sid);
                if (be) fetchFxRate(be.currency, "USD");
                setForm(f=>({...f, studentId:sid, billingEntityId:be?.id||"", currency:be?.currency||"THB"}));
              }}>
                <option value="">Select student...</option>
                {filteredStudents.map(s=><option key={s.id} value={s.id}>{s.id} — {s.firstName} {s.lastName}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Status</label><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Pending</option><option>Paid</option><option>Partial</option><option>Overdue</option></select></div>
            <div className="form-group full" style={{background:"rgba(59,130,246,0.04)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:8,padding:"10px 14px"}}>
              <label style={{fontSize:12,color:"var(--accent-blue)",fontWeight:600,marginBottom:6,display:"block"}}>🏦 Billing Entity &amp; Currency</label>
              <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
                <select value={form.billingEntityId||""} onChange={e=>{
                  const be = (data.billingEntities||[]).find(b=>b.id===e.target.value);
                  if (be) fetchFxRate(be.currency,"USD");
                  setForm(f=>({...f,billingEntityId:e.target.value,currency:be?.currency||f.currency}));
                }} style={{flex:2,minWidth:200,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="">— Not assigned —</option>
                  {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency})</option>)}
                </select>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
                  <span style={{fontSize:12,color:"var(--text-muted)"}}>Currency:</span>
                  <span style={{fontWeight:700,fontSize:14,color:"var(--text-primary)"}}>{form.currency||"THB"}</span>
                  {form.billingEntityId && (()=>{ const be=(data.billingEntities||[]).find(b=>b.id===form.billingEntityId); return be ? <span style={{fontSize:11,padding:"2px 8px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontWeight:600,marginLeft:4}}>{be.gateway==="stripe_th"?"💳 Stripe TH":be.gateway==="ksher"?"🔗 PromptPay":be.gateway==="stripe"?"💳 Stripe":be.gateway==="airwallex"?"🌐 Airwallex":"🏦 Manual"}</span> : null; })()}
                </div>
              </div>
            </div>
            <div className="form-group full"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="e.g. Tuition Fee - Term 1" /></div>
            <div className="form-group">
              <label>Amount ({form.currency||"THB"})</label>
              <input type="number" value={form.amount} onChange={e=>{
                const amt = e.target.value; const rate = fxRates[`${form.currency||"THB"}_USD`];
                setForm(f=>({...f, amount:amt, localAmount: rate&&amt ? (Number(amt)*rate).toFixed(2) : f.localAmount, fxRate: rate||f.fxRate}));
              }} placeholder="e.g. 45000" />
            </div>
            <div className="form-group">
              <label>≈ USD Reference {fxLoading && <span style={{fontSize:11,color:"var(--text-muted)"}}>⟳ fetching…</span>}</label>
              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                <input type="number" value={form.localAmount||""} onChange={e=>setForm(f=>({...f,localAmount:e.target.value}))} placeholder="auto-calculated" style={{flex:1}} />
                {form.currency&&form.currency!=="USD"&&fxRates[`${form.currency}_USD`] && (
                  <span style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap",flexShrink:0}}>@ {fxRates[`${form.currency}_USD`].toFixed(4)}</span>
                )}
              </div>
            </div>
            <div className="form-group"><label>Paid Amount ({form.currency||"THB"})</label><input type="number" value={form.paid} onChange={e=>setForm(f=>({...f,paid:e.target.value}))} /></div>
            <div className="form-group"><label>Due Date</label><input type="date" value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))} /></div>
            <div className="form-group"><label>Paid Date</label><input type="date" value={form.paidDate} onChange={e=>setForm(f=>({...f,paidDate:e.target.value}))} /></div>
            <div className="form-group"><label>Payment Method</label><select value={form.method||""} onChange={e=>setForm(f=>({...f,method:e.target.value}))}><option value="">N/A</option><option>Bank Transfer</option><option>PromptPay</option><option>Credit Card</option><option>Cash</option><option>Wire Transfer</option></select></div>
            <div className="form-group full">
              <FileUpload files={form.receipt ? [form.receipt] : []} onChange={files=>setForm(f=>({...f,receipt:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png" multiple={false} label="Payment Receipt / Slip (optional)" hint="Upload receipt — PDF or Image, max 5MB" />
            </div>
          </div>
        </PagePanel>
      )}
      {modal === "edit" && editFee && (
        <PagePanel title={`Edit Fee — ${editFee.description}`} onClose={()=>{setModal(null);setEditFee(null);}} footer={
          <div style={{display:"flex",gap:8,width:"100%"}}>
            <button className="btn" style={{background:"var(--accent-rose-soft)",color:"var(--accent-rose)",border:"1px solid rgba(244,63,94,0.3)"}} onClick={()=>reverseFee(editFee)}>↩ Reverse Payment</button>
            <div style={{flex:1}}/>
            <button className="btn btn-ghost" onClick={()=>{setModal(null);setEditFee(null);}}>Cancel</button>
            <button className="btn btn-primary" onClick={saveEdit}>Save Changes</button>
          </div>
        }>
          <div style={{padding:"8px 12px",background:"rgba(59,130,246,0.07)",border:"1px solid rgba(59,130,246,0.2)",borderRadius:7,marginBottom:14,fontSize:13,color:"var(--accent-blue)"}}>
            <strong>Editing:</strong> {editFee.id} · Use "Reverse Payment" to reset a mistaken payment to Pending.
          </div>
          <div className="form-grid">
            <div className="form-group full">
              <label>Student Search</label>
              <input placeholder="Type name or ID to filter..." value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Student</label>
              <select value={form.studentId} onChange={e=>{
                const sid = e.target.value;
                const be = getStudentBillingEntity(sid);
                if (be) fetchFxRate(be.currency, "USD");
                setForm(f=>({...f, studentId:sid, billingEntityId:be?.id||"", currency:be?.currency||"THB"}));
              }}>
                <option value="">Select student...</option>
                {filteredStudents.map(s=><option key={s.id} value={s.id}>{s.id} — {s.firstName} {s.lastName}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Status</label><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Pending</option><option>Paid</option><option>Partial</option><option>Overdue</option></select></div>
            <div className="form-group full" style={{background:"rgba(59,130,246,0.04)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:8,padding:"10px 14px"}}>
              <label style={{fontSize:12,color:"var(--accent-blue)",fontWeight:600,marginBottom:6,display:"block"}}>🏦 Billing Entity &amp; Currency</label>
              <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
                <select value={form.billingEntityId||""} onChange={e=>{
                  const be = (data.billingEntities||[]).find(b=>b.id===e.target.value);
                  if (be) fetchFxRate(be.currency,"USD");
                  setForm(f=>({...f,billingEntityId:e.target.value,currency:be?.currency||f.currency}));
                }} style={{flex:2,minWidth:200,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="">— Not assigned —</option>
                  {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency})</option>)}
                </select>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
                  <span style={{fontSize:12,color:"var(--text-muted)"}}>Currency:</span>
                  <span style={{fontWeight:700,fontSize:14,color:"var(--text-primary)"}}>{form.currency||"THB"}</span>
                  {form.billingEntityId && (()=>{ const be=(data.billingEntities||[]).find(b=>b.id===form.billingEntityId); return be ? <span style={{fontSize:11,padding:"2px 8px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontWeight:600,marginLeft:4}}>{be.gateway==="stripe_th"?"💳 Stripe TH":be.gateway==="ksher"?"🔗 PromptPay":be.gateway==="stripe"?"💳 Stripe":be.gateway==="airwallex"?"🌐 Airwallex":"🏦 Manual"}</span> : null; })()}
                </div>
              </div>
            </div>
            <div className="form-group full"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="e.g. Tuition Fee - Term 1" /></div>
            <div className="form-group">
              <label>Amount ({form.currency||"THB"})</label>
              <input type="number" value={form.amount} onChange={e=>{
                const amt = e.target.value; const rate = fxRates[`${form.currency||"THB"}_USD`];
                setForm(f=>({...f, amount:amt, localAmount: rate&&amt ? (Number(amt)*rate).toFixed(2) : f.localAmount, fxRate: rate||f.fxRate}));
              }} placeholder="e.g. 45000" />
            </div>
            <div className="form-group">
              <label>≈ USD Reference {fxLoading && <span style={{fontSize:11,color:"var(--text-muted)"}}>⟳ fetching…</span>}</label>
              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                <input type="number" value={form.localAmount||""} onChange={e=>setForm(f=>({...f,localAmount:e.target.value}))} placeholder="auto-calculated" style={{flex:1}} />
                {form.currency&&form.currency!=="USD"&&fxRates[`${form.currency}_USD`] && (
                  <span style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap",flexShrink:0}}>@ {fxRates[`${form.currency}_USD`].toFixed(4)}</span>
                )}
              </div>
            </div>
            <div className="form-group"><label>Paid Amount ({form.currency||"THB"})</label><input type="number" value={form.paid} onChange={e=>setForm(f=>({...f,paid:e.target.value}))} /></div>
            <div className="form-group"><label>Due Date</label><input type="date" value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))} /></div>
            <div className="form-group"><label>Paid Date</label><input type="date" value={form.paidDate} onChange={e=>setForm(f=>({...f,paidDate:e.target.value}))} /></div>
            <div className="form-group"><label>Payment Method</label><select value={form.method||""} onChange={e=>setForm(f=>({...f,method:e.target.value}))}><option value="">N/A</option><option>Bank Transfer</option><option>PromptPay</option><option>Credit Card</option><option>Cash</option><option>Wire Transfer</option></select></div>
            <div className="form-group full">
              <FileUpload files={form.receipt ? [form.receipt] : []} onChange={files=>setForm(f=>({...f,receipt:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png" multiple={false} label="Payment Receipt / Slip (optional)" hint="Upload receipt — PDF or Image, max 5MB" />
            </div>
          </div>
        </PagePanel>
      )}
    </div>
  );
}


const FinanceModule = ({ data, setData, embedded }) => {
  const [tab, setTab] = useState("transactions");
  const [entityFilter, setEntityFilter] = useState("all"); // "all" or billingEntityId
  const [stripePk, setStripePk] = useState(localStorage.getItem("stripePk")||"");
  const [stripeSaved, setStripeSaved] = useState(!!localStorage.getItem("stripePk"));
  const [txnFilter, setTxnFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [coaForm, setCoaForm] = useState({});

  const transactions = data.transactions || [];
  const fees = data.fees || [];
  const coa = data.chartOfAccounts || [];
  const students = data.students || [];
  const programs = data.programs || [];
  const billingEntities = data.billingEntities || [];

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
  const totalAR = arItems.reduce((s, f) => s + f.outstanding, 0);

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
  const openAddCOA = () => { setCoaForm({ code: "", name: "", type: "Asset", billingEntityId: entityFilter !== "all" ? entityFilter : "" }); setModal("addCOA"); };
  const saveCOA = () => { setData(d => ({ ...d, chartOfAccounts: [...(d.chartOfAccounts || []), { ...coaForm, id: genId("COA"), status: "Active" }] })); setModal(null); };
  const removeCOA = (id) => { if (confirm("Remove this account?")) setData(d => ({ ...d, chartOfAccounts: (d.chartOfAccounts || []).filter(c => c.id !== id) })); };

  // Scoped COA
  const scopedCOA = entityFilter === "all" ? coa : coa.filter(c => !c.billingEntityId || c.billingEntityId === entityFilter);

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
  const EntityBar = () => (
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:20,padding:"10px 14px",background:"var(--bg-surface)",borderRadius:8,border:"1px solid var(--border)"}}>
      <span style={{fontSize:12,fontWeight:600,color:"var(--text-muted)",whiteSpace:"nowrap"}}>🏦 Entity:</span>
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        <button className={`btn btn-sm ${entityFilter==="all"?"btn-primary":"btn-ghost"}`} onClick={()=>setEntityFilter("all")}>All Entities</button>
        {billingEntities.filter(e=>e.active!==false).map(e=>(
          <button key={e.id} className={`btn btn-sm ${entityFilter===e.id?"btn-primary":"btn-ghost"}`} onClick={()=>setEntityFilter(e.id)}>{e.name}</button>
        ))}
      </div>
      {entityFilter !== "all" && (
        <span style={{marginLeft:"auto",fontSize:11,color:"var(--accent-blue)",fontWeight:600,background:"rgba(59,130,246,0.1)",padding:"2px 8px",borderRadius:4}}>{entityName}</span>
      )}
    </div>
  );

  return (
    <div>
      {!modal && (<>
      {!embedded&&<div className="page-header"><h1>Finance & Accounting</h1><p>Track income, expenses, AR/AP, and chart of accounts by entity</p></div>}

      <EntityBar />

      <div className="stat-grid">
        <div className="stat-card stat-emerald"><div className="label">Fee Revenue</div><div className="value">{formatCurrency(feeRevenue)}</div></div>
        <div className="stat-card stat-blue"><div className="label">Other Income</div><div className="value">{formatCurrency(totalIncome)}</div></div>
        <div className="stat-card stat-rose"><div className="label">Total Expenses</div><div className="value">{formatCurrency(totalExpense)}</div></div>
        <div className="stat-card stat-amber"><div className="label">AR Outstanding</div><div className="value">{formatCurrency(totalAR)}</div></div>
      </div>

      <div className="toolbar" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {[["transactions","Transactions"],["ar","Receivables (AR)"],["ap","Payables (AP)"],["coa","Chart of Accounts"],["pl","P&L Statement"],["reports","Reports"],["settings","⚙ Settings"]].map(([k,label]) => (
            <button key={k} className={`btn btn-sm ${tab===k?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(k)}>{label}</button>
          ))}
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
                  <td className="text-right" style={{fontWeight:600,color:t.type==="Income"?"var(--accent-emerald)":"var(--accent-rose)"}}>{t.type==="Income"?"+":"-"}{formatCurrency(t.amount)}</td>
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
            <div className="stat-card stat-amber"><div className="label">Total Receivable</div><div className="value">{formatCurrency(totalAR)}</div></div>
            <div className="stat-card stat-rose"><div className="label">Overdue</div><div className="value">{arItems.filter(f=>f.status==="Overdue").length}</div></div>
            <div className="stat-card stat-blue"><div className="label">Pending</div><div className="value">{arItems.filter(f=>f.status==="Pending").length}</div></div>
          </div>
          <div className="card"><div className="card-header"><h3>Accounts Receivable — Unpaid Student Fees {entityFilter!=="all"&&`(${entityName})`}</h3></div><div className="table-wrap"><table><thead><tr><th>Student</th><th>Description</th><th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th><th>Due Date</th><th>Status</th></tr></thead><tbody>
            {arItems.length===0 ? <tr><td colSpan={7} className="empty-state">All fees collected</td></tr> :
            arItems.map(f=>(
              <tr key={f.id}>
                <td style={{color:"var(--text-primary)"}}>{f.studentName}</td><td>{f.description}</td>
                <td className="text-right">{formatCurrency(f.amount)}</td><td className="text-right">{formatCurrency(f.paid||0)}</td>
                <td className="text-right" style={{fontWeight:600,color:"var(--accent-amber)"}}>{formatCurrency(f.outstanding)}</td>
                <td>{f.dueDate}</td><td><Badge type={f.status?.toLowerCase()||"pending"}>{f.status||"Pending"}</Badge></td>
              </tr>
            ))}
            {arItems.length>0&&<tr><td colSpan={4} style={{fontWeight:600,textAlign:"right"}}>Total Outstanding</td><td className="text-right" style={{fontWeight:700,color:"var(--accent-amber)",fontSize:15}}>{formatCurrency(totalAR)}</td><td colSpan={2}/></tr>}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── AP ── */}
      {tab === "ap" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-rose"><div className="label">Total Payable</div><div className="value">{formatCurrency(totalAP)}</div></div>
            <div className="stat-card stat-violet"><div className="label">Partners</div><div className="value">{apItems.length}</div></div>
          </div>
          <div className="card"><div className="card-header"><h3>Accounts Payable — Partner Commissions</h3></div><div className="table-wrap"><table><thead><tr><th>Partner</th><th>Commission</th><th className="text-right">Fees Collected</th><th className="text-right">Due</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th></tr></thead><tbody>
            {apItems.length===0?<tr><td colSpan={6} className="empty-state">No payables</td></tr>:
            apItems.map(a=>(
              <tr key={a.agencyId}>
                <td style={{color:"var(--text-primary)",fontWeight:500}}>{a.agencyName}</td>
                <td style={{fontSize:12}}>{a.commissionType==="fixed"?`฿${Number(a.commission||0).toLocaleString()}`:`${a.commission||0}%`}</td>
                <td className="text-right">{formatCurrency(a.paidFees)}</td>
                <td className="text-right">{formatCurrency(a.commissionDue)}</td>
                <td className="text-right">{formatCurrency(a.commissionPaid)}</td>
                <td className="text-right" style={{fontWeight:600,color:a.outstanding>0?"var(--accent-rose)":"var(--accent-emerald)"}}>{formatCurrency(Math.max(0,a.outstanding))}</td>
              </tr>
            ))}
            {apItems.length>0&&<tr><td colSpan={5} style={{fontWeight:600,textAlign:"right"}}>Total Payable</td><td className="text-right" style={{fontWeight:700,color:"var(--accent-rose)",fontSize:15}}>{formatCurrency(totalAP)}</td></tr>}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── Chart of Accounts ── */}
      {tab === "coa" && (
        <div>
          <div style={{display:"flex",justifyContent:"flex-end",marginBottom:16}}>
            <button className="btn btn-primary" onClick={openAddCOA}><Icon name="plus" size={16}/>Add Account</button>
          </div>
          {COA_TYPES.map(type => {
            const accounts = scopedCOA.filter(c=>c.type===type);
            if (accounts.length===0) return null;
            return (
              <div key={type} className="card" style={{marginBottom:16}}>
                <div className="card-header"><h3>{type}</h3><span style={{fontSize:12,color:"var(--text-muted)"}}>{accounts.length} account(s)</span></div>
                <div className="table-wrap"><table><thead><tr><th>Code</th><th>Account Name</th><th>Entity</th><th>Status</th><th></th></tr></thead><tbody>
                  {accounts.sort((a,b)=>a.code.localeCompare(b.code)).map(c=>{
                    const ent = billingEntities.find(e=>e.id===c.billingEntityId);
                    return (
                      <tr key={c.id}>
                        <td style={{fontWeight:600,color:"var(--accent-blue)"}}>{c.code}</td>
                        <td style={{color:"var(--text-primary)"}}>{c.name}</td>
                        <td style={{fontSize:11,color:"var(--text-muted)"}}>{ent?.name||"Shared"}</td>
                        <td><Badge type={c.status?.toLowerCase()||"active"}>{c.status||"Active"}</Badge></td>
                        <td><button className="btn-icon" onClick={()=>removeCOA(c.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button></td>
                      </tr>
                    );
                  })}
                </tbody></table></div>
              </div>
            );
          })}
          {scopedCOA.length===0&&<div className="card"><div className="card-body"><div className="empty-state">No accounts yet — add your first account</div></div></div>}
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
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Fee Revenue</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Other Income</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-blue)"}}>{formatCurrency(pl.otherIncome)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Total Expenses</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-rose)"}}>{formatCurrency(pl.expenses)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:pl.netProfit>=0?"rgba(34,197,94,0.08)":"rgba(239,68,68,0.08)",borderRadius:8,border:`1px solid ${pl.netProfit>=0?"rgba(34,197,94,0.3)":"rgba(239,68,68,0.3)"}`}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Net Profit</div><div style={{fontSize:20,fontWeight:700,color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{formatCurrency(pl.netProfit)}</div></div>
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
                        <span style={{fontSize:11,padding:"2px 8px",borderRadius:4,fontWeight:600,background:pl.netProfit>=0?"rgba(34,197,94,0.1)":"rgba(239,68,68,0.1)",color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{pl.netProfit>=0?"Profit":"Loss"}: {formatCurrency(Math.abs(pl.netProfit))}</span>
                      </div>
                      <div className="card-body" style={{padding:"12px 16px"}}>
                        <div style={{fontSize:13,display:"flex",flexDirection:"column",gap:6}}>
                          <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Fee Revenue</span><span style={{fontWeight:600,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue)}</span></div>
                          {pl.otherIncome>0&&<div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Other Income</span><span style={{fontWeight:600,color:"var(--accent-blue)"}}>{formatCurrency(pl.otherIncome)}</span></div>}
                          <div style={{borderTop:"1px solid var(--border)",margin:"4px 0"}}/>
                          <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Expenses</span><span style={{fontWeight:600,color:"var(--accent-rose)"}}>({formatCurrency(pl.expenses)})</span></div>
                          {Object.entries(pl.byExpCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                            <div key={cat} style={{display:"flex",justifyContent:"space-between",paddingLeft:12,fontSize:12}}><span style={{color:"var(--text-muted)"}}>{cat}</span><span style={{color:"var(--text-secondary)"}}>({formatCurrency(amt)})</span></div>
                          ))}
                          <div style={{borderTop:"1px solid var(--border)",margin:"4px 0"}}/>
                          <div style={{display:"flex",justifyContent:"space-between",fontWeight:700}}><span>Net Profit / Loss</span><span style={{color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{formatCurrency(pl.netProfit)}</span></div>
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
                        <tr><td style={{padding:"8px 12px 4px 24px",color:"var(--text-secondary)"}}>Fee Revenue (collected)</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:600,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue)}</td></tr>
                        {pl.otherIncome>0&&<tr><td style={{padding:"4px 12px 8px 24px",color:"var(--text-secondary)"}}>Other Income</td><td style={{padding:"4px 12px",textAlign:"right",fontWeight:600,color:"var(--accent-blue)"}}>{formatCurrency(pl.otherIncome)}</td></tr>}
                        <tr style={{borderTop:"1px solid var(--border)"}}><td style={{padding:"8px 12px",fontWeight:700}}>Total Revenue</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue+pl.otherIncome)}</td></tr>
                        <tr style={{background:"var(--bg-surface)"}}><td colSpan={2} style={{padding:"8px 12px",fontWeight:700,color:"var(--text-primary)",fontSize:13,letterSpacing:".04em",textTransform:"uppercase",marginTop:8}}>Expenses</td></tr>
                        {Object.entries(pl.byExpCat).length===0
                          ? <tr><td colSpan={2} style={{padding:"8px 12px 8px 24px",color:"var(--text-muted)",fontSize:12}}>No expenses recorded</td></tr>
                          : Object.entries(pl.byExpCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                            <tr key={cat}><td style={{padding:"6px 12px 6px 24px",color:"var(--text-secondary)"}}>{cat}</td><td style={{padding:"6px 12px",textAlign:"right",color:"var(--accent-rose)"}}>({formatCurrency(amt)})</td></tr>
                          ))
                        }
                        <tr style={{borderTop:"1px solid var(--border)"}}><td style={{padding:"8px 12px",fontWeight:700}}>Total Expenses</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:700,color:"var(--accent-rose)"}}>({formatCurrency(pl.expenses)})</td></tr>
                        <tr style={{borderTop:"2px solid var(--border)",background:pl.netProfit>=0?"rgba(34,197,94,0.05)":"rgba(239,68,68,0.05)"}}><td style={{padding:"14px 12px",fontWeight:800,fontSize:16}}>Net Profit / Loss</td><td style={{padding:"14px 12px",textAlign:"right",fontWeight:800,fontSize:16,color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{formatCurrency(pl.netProfit)}</td></tr>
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
                    <span style={{fontWeight:600,color:"var(--accent-emerald)"}}>{formatCurrency(amt)}</span>
                  </div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",padding:"12px 0 0",fontWeight:700}}><span>Total Income</span><span style={{color:"var(--accent-emerald)"}}>{formatCurrency(totalIncome)}</span></div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3>Expense by Category</h3></div>
              <div className="card-body">
                {Object.keys(expenseByCategory).length===0?<div className="empty-state">No expenses recorded</div>:
                Object.entries(expenseByCategory).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                  <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <span style={{color:"var(--text-primary)",fontWeight:500}}>{cat}</span>
                    <span style={{fontWeight:600,color:"var(--accent-rose)"}}>{formatCurrency(amt)}</span>
                  </div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",padding:"12px 0 0",fontWeight:700}}><span>Total Expenses</span><span style={{color:"var(--accent-rose)"}}>{formatCurrency(totalExpense)}</span></div>
              </div>
            </div>
          </div>
          <div className="card" style={{marginTop:16}}>
            <div className="card-header"><h3>Summary {entityFilter!=="all"&&`— ${entityName}`}</h3></div>
            <div className="card-body">
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:16}}>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Fee Revenue</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(feeRevenue)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Expenses</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-rose)"}}>{formatCurrency(totalExpense)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Receivables</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-amber)"}}>{formatCurrency(totalAR)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Payables</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-violet)"}}>{formatCurrency(totalAP)}</div></div>
              </div>
            </div>
          </div>
        </div>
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
      {modal === "addCOA" && (
        <PagePanel title="Add Account" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveCOA} disabled={!coaForm.code||!coaForm.name}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Account Code</label><input value={coaForm.code} onChange={e=>setCoaForm(f=>({...f,code:e.target.value}))} placeholder="e.g. 6000"/></div>
            <div className="form-group"><label>Account Type</label><select value={coaForm.type} onChange={e=>setCoaForm(f=>({...f,type:e.target.value}))}>{COA_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
            <div className="form-group full"><label>Account Name</label><input value={coaForm.name} onChange={e=>setCoaForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Insurance Expense"/></div>
            <div className="form-group full"><label>Billing Entity <span style={{fontWeight:400,color:"var(--text-muted)"}}>optional — leave blank for shared accounts</span></label><select value={coaForm.billingEntityId||""} onChange={e=>setCoaForm(f=>({...f,billingEntityId:e.target.value}))}><option value="">Shared (all entities)</option>{billingEntities.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
          </div>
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
                        <td style={{padding:"7px 10px",textAlign:"right"}}>{fmtCur(f.amount)}</td>
                        <td style={{padding:"7px 10px",textAlign:"right",color:"var(--accent-emerald)"}}>{fmtCur(f.paid)}</td>
                        <td style={{padding:"7px 10px",textAlign:"right",fontWeight:600,color:bal>0?"var(--accent-amber)":"var(--accent-emerald)"}}>{fmtCur(bal)}</td>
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
        </div>
      </div>
      {tab==="fees"&&<FeesModule data={data} setData={setData} onLog={onLog} embedded />}
      {tab==="finance"&&<FinanceModule data={data} setData={setData} embedded />}
    </div>
  );
}


