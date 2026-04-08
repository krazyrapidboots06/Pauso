// FeesModule.jsx — Fee management with auto-JE integration
// Extracted from FinanceModule.jsx
import { useState, useMemo } from "react";
import { genId, formatCurrency, downloadDataUrl, openDataUrlInNewTab } from "./utils.js";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";
import { createAutoJE } from "./JournalEntryModule.jsx";

const FEE_TYPES = [
  { value: "Tuition", label: "Tuition Fee" },
  { value: "Registration", label: "Registration Fee" },
  { value: "Application Fee", label: "Application Fee" },
  { value: "Material Fee", label: "Material Fee" },
  { value: "Qualification Fee", label: "Qualification Fee (Award Body)" },
  { value: "Other Income", label: "Other Fee" },
];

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

  const openAdd = () => { setForm({ studentId:"",feeType:"Tuition",description:"",amount:"",currency:"THB",billingEntityId:"",localAmount:"",fxRate:"",paid:"0",dueDate:"",paidDate:"",status:"Pending",method:"",receipt:null }); setStudentSearch(""); setModal("add"); };

  const openEdit = (fee) => {
    setEditFee(fee);
    const be = getBillingEntity(fee) || getStudentBillingEntity(fee.studentId);
    setForm({ studentId: fee.studentId, feeType: fee.feeType || "Tuition", description: fee.description, amount: String(fee.amount), paid: String(fee.paid),
      dueDate: fee.dueDate||"", paidDate: fee.paidDate||"", status: fee.status, method: fee.method||"", receipt: fee.receipt||null,
      currency: fee.currency || be?.currency || "THB", billingEntityId: fee.billingEntityId || be?.id || "",
      localAmount: fee.localAmount ? String(fee.localAmount) : "", fxRate: fee.fxRate ? String(fee.fxRate) : "" });
    if (be) fetchFxRate(be.currency, "USD");
    setModal("edit");
  };

  const save = () => {
    const fee = { ...form, id: genId("FEE"), amount: Number(form.amount), paid: Number(form.paid),
      feeType: form.feeType || "Tuition",
      currency: form.currency || "THB", billingEntityId: form.billingEntityId || "",
      localAmount: form.localAmount ? Number(form.localAmount) : undefined,
      fxRate: form.fxRate ? Number(form.fxRate) : undefined };
    setData(d => {
      let updated = { ...d, fees: [...d.fees, fee] };
      // Legacy TXN (backward compat)
      if (Number(form.paid) > 0) {
        const txn = { id: genId("TXN"), date: form.paidDate || new Date().toISOString().slice(0,10), type: "Income", category: form.feeType || "Tuition", description: `${form.studentId} - ${form.description}`, amount: Number(form.paid), account: "Main Account" };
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
      fees: d.fees.map(f => f.id === editFee.id ? { ...f, feeType: form.feeType || "Tuition", description: form.description, amount: Number(form.amount), paid: Number(form.paid),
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
        transactions: [...d.transactions, { id: genId("TXN"), date: new Date().toISOString().slice(0,10), type: "Expense", category: "Reversal", description: `[REVERSED] ${fee.studentId} - ${fee.description}`, amount: fee.paid, account: "Main Account", currency: fee.currency || "THB" }],
      };
      // Auto-JE: reversal → reverse payment + reverse revenue
      updated = createAutoJE(updated, "reversal", { fee, amount: fee.paid });
      return updated;
    });
    if (onLog) {
      const stu = (data.students||[]).find(s => s.id === fee.studentId);
      const stuName = stu ? `${stu.firstName} ${stu.lastName}` : fee.studentId;
      onLog("Reversed payment", `${stuName} · ${fee.description} · ${fee.id} · ฿${fee.paid.toLocaleString()} reversed to ฿0`);
    }
  };

  const markPaid = (fee) => {
    const remaining = fee.amount - fee.paid;
    const paidDate = new Date().toISOString().slice(0,10);
    const cur = fee.currency || "THB";
    const curSym = { THB: "฿", HKD: "HK$", USD: "$", GBP: "£", MYR: "RM" }[cur] || cur;
    setData(d => {
      let updated = {
        ...d,
        fees: d.fees.map(f => f.id === fee.id ? { ...f, paid: f.amount, status: "Paid", paidDate, method: "Bank Transfer" } : f),
        transactions: [...d.transactions, { id: genId("TXN"), date: paidDate, type: "Income", category: fee.feeType || "Tuition", description: `${fee.studentId} - ${fee.description}`, amount: remaining, account: "Main Account", currency: cur }],
      };
      // Auto-JE: payment → Dr Cash / Cr AR + Dr Deferred Rev / Cr Revenue
      updated = createAutoJE(updated, "payment", { fee: { ...fee, paidDate }, amount: remaining });
      return updated;
    });
    if (onLog) {
      const stu = (data.students||[]).find(s => s.id === fee.studentId);
      const stuName = stu ? `${stu.firstName} ${stu.lastName}` : fee.studentId;
      onLog("Marked fee as Paid", `${stuName} · ${fee.description} · ${fee.id} · ${curSym}${fee.amount.toLocaleString()} (paid ${curSym}${remaining.toLocaleString()} via Bank Transfer)`);
    }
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
            <td>{f.feeType && f.feeType !== "Tuition" && <span style={{fontSize:10,padding:"1px 6px",borderRadius:4,background:f.feeType==="Qualification Fee"?"#EEEDFE":"#E6F1FB",color:f.feeType==="Qualification Fee"?"#534AB7":"#185FA5",fontWeight:600,marginRight:6}}>{f.feeType}</span>}{f.description}</td>
            <td className="text-right" style={{fontWeight:600}}>
              {f.currency && f.currency !== "THB" ? <><span style={{fontSize:11,color:"var(--text-muted)",marginRight:3}}>{f.currency}</span>{Number(f.amount).toLocaleString()}</> : formatCurrency(f.amount)}
              {f.localAmount && f.currency !== "USD" ? <div style={{fontSize:10,color:"var(--text-muted)"}}>≈ USD {Number(f.localAmount).toLocaleString()}</div> : null}
            </td>
            <td className="text-right">
              {f.currency && f.currency !== "THB" ? <><span style={{fontSize:11,color:"var(--text-muted)",marginRight:3}}>{f.currency}</span>{Number(f.paid).toLocaleString()}</> : formatCurrency(f.paid)}
            </td>
            <td>{f.dueDate}</td>
            <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
            <td>{f.receipt && (f.receipt.data || f.receipt.url) ? (
              <div style={{display:"flex",gap:2,alignItems:"center"}}>
                <button type="button" className="btn-icon" title="View receipt" style={{color:"var(--accent-emerald)"}}
                  onClick={() => f.receipt.data ? openDataUrlInNewTab(f.receipt.data, f.receipt.name) : window.open(f.receipt.url,"_blank","noopener,noreferrer")}>
                  <Icon name="eye" size={14}/>
                </button>
                <button type="button" className="btn-icon" title="Download receipt" style={{color:"var(--accent-blue)"}}
                  onClick={() => f.receipt.data
                    ? downloadDataUrl(f.receipt.data, f.receipt.name || `receipt-${f.id}.file`)
                    : (() => { const a = document.createElement("a"); a.href = f.receipt.url; a.download = f.receipt.name || `receipt-${f.id}`; a.target = "_blank"; a.rel = "noopener noreferrer"; document.body.appendChild(a); a.click(); document.body.removeChild(a); })()}>
                  <Icon name="download" size={14}/>
                </button>
              </div>
            ) : <span style={{color:"var(--text-muted)",fontSize:12}}>&mdash;</span>}</td>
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
                setForm(f=>({...f, studentId:sid, billingEntityId:be?.id||"", currency: f.currency || "THB"}));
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
                  setForm(f=>({...f,billingEntityId:e.target.value}));
                }} style={{flex:2,minWidth:200,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="">— Not assigned —</option>
                  {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency})</option>)}
                </select>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
                  <span style={{fontSize:12,color:"var(--text-muted)"}}>Currency:</span>
                  <select value={form.currency||"THB"} onChange={e=>setForm(f=>({...f,currency:e.target.value}))} style={{padding:"4px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:13,fontWeight:700,color:"var(--text-primary)"}}>
                    <option value="THB">THB 🇹🇭</option>
                    <option value="HKD">HKD 🇭🇰</option>
                    <option value="USD">USD 🇺🇸</option>
                    <option value="GBP">GBP 🇬🇧</option>
                    <option value="EUR">EUR 🇪🇺</option>
                    <option value="SGD">SGD 🇸🇬</option>
                    <option value="MYR">MYR 🇲🇾</option>
                  </select>
                  {form.billingEntityId && (()=>{ const be=(data.billingEntities||[]).find(b=>b.id===form.billingEntityId); return be ? <span style={{fontSize:11,padding:"2px 8px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontWeight:600,marginLeft:4}}>{be.gateway==="stripe_th"?"💳 Stripe TH":be.gateway==="stripe"?"💳 Stripe":be.gateway==="airwallex"?"🌐 Airwallex":"🏦 Manual"}</span> : null; })()}
                </div>
              </div>
            </div>
            <div className="form-group"><label>Fee Type</label><select value={form.feeType||"Tuition"} onChange={e=>{setForm(f=>({...f,feeType:e.target.value,description:f.description||e.target.options[e.target.selectedIndex].text}))}}>{FEE_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
            <div className="form-group"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="e.g. Term 1 — HND Business Level 5" /></div>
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
                setForm(f=>({...f, studentId:sid, billingEntityId:be?.id||"", currency: f.currency || "THB"}));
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
                  setForm(f=>({...f,billingEntityId:e.target.value}));
                }} style={{flex:2,minWidth:200,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="">— Not assigned —</option>
                  {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency})</option>)}
                </select>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
                  <span style={{fontSize:12,color:"var(--text-muted)"}}>Currency:</span>
                  <select value={form.currency||"THB"} onChange={e=>setForm(f=>({...f,currency:e.target.value}))} style={{padding:"4px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:13,fontWeight:700,color:"var(--text-primary)"}}>
                    <option value="THB">THB 🇹🇭</option>
                    <option value="HKD">HKD 🇭🇰</option>
                    <option value="USD">USD 🇺🇸</option>
                    <option value="GBP">GBP 🇬🇧</option>
                    <option value="EUR">EUR 🇪🇺</option>
                    <option value="SGD">SGD 🇸🇬</option>
                    <option value="MYR">MYR 🇲🇾</option>
                  </select>
                  {form.billingEntityId && (()=>{ const be=(data.billingEntities||[]).find(b=>b.id===form.billingEntityId); return be ? <span style={{fontSize:11,padding:"2px 8px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontWeight:600,marginLeft:4}}>{be.gateway==="stripe_th"?"💳 Stripe TH":be.gateway==="stripe"?"💳 Stripe":be.gateway==="airwallex"?"🌐 Airwallex":"🏦 Manual"}</span> : null; })()}
                </div>
              </div>
            </div>
            <div className="form-group"><label>Fee Type</label><select value={form.feeType||"Tuition"} onChange={e=>{setForm(f=>({...f,feeType:e.target.value,description:f.description||e.target.options[e.target.selectedIndex].text}))}}>{FEE_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
            <div className="form-group"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="e.g. Term 1 — HND Business Level 5" /></div>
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

export default FeesModule;
