// AgencyPortal.jsx — Partner/Agency admin portal (recruitment partners view)
// Extracted from App.jsx
import { useState } from "react";
import { genId, formatFileSize } from "./utils.js";
import { printPaymentSchedulePDF } from "./utils.js";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";

export default function AgencyPortal({ data, setData, user }) {
  const isAdmin = user.role === "admin";
  const isPartnership = user.role === "partnershipStaff";
  const canManage = isAdmin || isPartnership;
  // partnershipStaff: filter by assignedAgencyIds; if empty = all; also include sub-agencies of assigned parents
  const agencies = (() => {
    if (!canManage) return data.agencies.filter(a => a.id === user.agencyId);
    if (isPartnership && (user.assignedAgencyIds||[]).length > 0) {
      const assigned = new Set(user.assignedAgencyIds);
      return data.agencies.filter(a => assigned.has(a.id) || (a.parentId && assigned.has(a.parentId)));
    }
    return data.agencies;
  })();
  const agencyIds = agencies.map(a => a.id);
  const myStudents = data.students.filter(s => agencyIds.includes(s.agencyId));
  const [tab, setTab] = useState("agencies");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [selected, setSelected] = useState(null);
  const [actingAsAgencyId, setActingAsAgencyId] = useState(null);
  const filtered = search ? myStudents.filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(search.toLowerCase())) : myStudents;
  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;

  const openAddAgency = () => { setForm({ name:"",contact:"",email:"",phone:"",country:"",address:"",authorizedSignatory:"",bankAccount:"",commission:"",commissionType:"percent",programCommissions:[],status:"Active",documents:[],parentId:"" }); setModal("addAgency"); };
  const openEditAgency = (a) => { setForm({...a, commissionType: a.commissionType||"percent", programCommissions: a.programCommissions||[] }); setSelected(a); setModal("editAgency"); };
  const saveAgency = () => {
    if (modal === "addAgency") {
      setData(d => ({ ...d, agencies: [...d.agencies, { ...form, id: genId("AGY"), commission: Number(form.commission), commissionType: form.commissionType||"percent", programCommissions: form.programCommissions||[], parentId: form.parentId||null }] }));
    } else {
      setData(d => ({ ...d, agencies: d.agencies.map(a => a.id === selected.id ? { ...a, ...form, commission: Number(form.commission), commissionType: form.commissionType||"percent", programCommissions: form.programCommissions||[], parentId: form.parentId||null } : a) }));
    }
    setModal(null);
  };
  const removeAgency = (id) => {
    const count = data.students?.filter(s => s.agencyId === id).length || 0;
    if (count > 0 && !confirm(`${count} student(s) linked to this partner. Remove anyway?`)) return;
    if (!count && !confirm("Remove this partner?")) return;
    setData(d => ({ ...d, agencies: d.agencies.filter(a => a.id !== id) }));
  };
  const openViewAgency = (a) => { setSelected(a); setModal("viewAgency"); };

  const [partnerSearch, setPartnerSearch] = useState("");
  const paymentScheduleRows = agencies.map(agency => {
    const studs = data.students.filter(s => s.agencyId === agency.id);
    const fees  = (data.fees||[]).filter(f => studs.some(s => s.id === f.studentId));
    const upcoming = fees.filter(f => f.status !== "Paid").sort((a,b) => (a.dueDate||"").localeCompare(b.dueDate||""));
    const totalOwed = fees.reduce((s,f)=>s+f.amount,0);
    const totalPaid = fees.reduce((s,f)=>s+f.paid,0);
    return { agency, studs, fees, upcoming, totalOwed, totalPaid, balance: totalOwed - totalPaid };
  });

  const overdueRows = (data.fees||[])
    .filter(f => f.status === "Overdue")
    .map(f => {
      const stu = data.students.find(s => s.id === f.studentId);
      const agency = stu ? data.agencies.find(a => a.id === stu.agencyId) : null;
      if (!agencyIds.includes(agency?.id)) return null;
      const prog = data.programs?.find(p => p.id === f.programId);
      return { ...f, student: stu, agency, program: prog };
    })
    .filter(Boolean)
    .sort((a,b) => (a.dueDate||"").localeCompare(b.dueDate||""));
  const totalOverdue = overdueRows.reduce((s,f)=>s+(f.amount-f.paid),0);

  const tabList = [
    { key:"agencies", label:"Agencies" },
    { key:"students", label:"Students" },
    { key:"paymentSchedule", label:"Payment Schedule" },
    { key:"overdueReport", label:`Overdue${overdueRows.length>0?` (${overdueRows.length})`:""}` },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>Commercial Partners</h1>
        <p>{canManage ? "Manage partners, payment schedules and overdue tracking" : `Welcome, ${user.name}`}</p>
      </div>
      {!modal && (<>

      {isPartnership && (
        <div style={{background:"rgba(139,92,246,0.08)",border:"0.5px solid rgba(139,92,246,0.25)",borderRadius:8,padding:"10px 14px",marginBottom:16,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <span style={{fontSize:13,color:"var(--text-secondary)"}}>Act on behalf of:</span>
          <select value={actingAsAgencyId||""} onChange={e=>setActingAsAgencyId(e.target.value||null)} style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:13,color:"var(--text-primary)",fontFamily:"var(--font-body)"}}>
            <option value="">— Select partner —</option>
            {agencies.map(a=><option key={a.id} value={a.id}>{a.parentId?"↳ ":""}{a.name}</option>)}
          </select>
          {actingAsAgencyId && (
            <button className="btn btn-sm btn-primary" onClick={()=>window.open(`/?partner=${actingAsAgencyId}`,"_blank")}>🔗 Open Agency Portal</button>
          )}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total Agencies</div><div className="value">{agencies.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Students</div><div className="value">{myStudents.length}</div></div>
        <div className="stat-card stat-rose"><div className="label">Overdue Fees</div><div className="value">{overdueRows.length}</div><div className="sub">{fmtCur(totalOverdue)}</div></div>
        <div className="stat-card stat-amber"><div className="label">Total Outstanding</div><div className="value">{fmtCur(paymentScheduleRows.reduce((s,r)=>s+r.balance,0))}</div></div>
      </div>

      <div className="toolbar" style={{marginBottom:20}}>
        {tabList.map(t=>(
          <button key={t.key} className={`btn btn-sm ${tab===t.key?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {tab === "agencies" && <>
        {canManage && <div className="toolbar"><div style={{flex:1}}/><button className="btn btn-primary" onClick={openAddAgency}><Icon name="plus" size={14}/>Add Partner</button></div>}
        <div className="card"><div className="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Contact</th><th>Country</th><th>Commission</th><th>Students</th><th>Outstanding</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {agencies.map(a => {
            const studs = data.students.filter(s=>s.agencyId===a.id);
            const agFees = (data.fees||[]).filter(f=>studs.some(s=>s.id===f.studentId));
            const balance = agFees.reduce((s,f)=>s+f.amount,0) - agFees.reduce((s,f)=>s+f.paid,0);
            return (<tr key={a.id}>
              <td style={{fontWeight:600,color:"var(--text-primary)"}}>{a.id}</td>
              <td style={{color:"var(--text-primary)"}}>{a.name}</td>
              <td>{a.contact}</td><td>{a.country}</td><td>{a.commissionType==="fixed"?`฿${Number(a.commission||0).toLocaleString()} fixed`:`${a.commission||0}%`}</td><td>{studs.length}</td>
              <td style={{fontWeight:600,color:balance>0?"var(--accent-amber)":"var(--text-muted)"}}>{balance>0?fmtCur(balance):"—"}</td>
              <td><Badge type={a.status.toLowerCase()}>{a.status}</Badge></td>
              <td><div style={{display:"flex",gap:4}}>
                <button className="btn-icon" title="View" onClick={()=>openViewAgency(a)}><Icon name="eye" size={14}/></button>
                {canManage && <><button className="btn-icon" title="Edit" onClick={()=>openEditAgency(a)}><Icon name="edit" size={14}/></button>
                <button className="btn-icon" title="Delete" onClick={()=>removeAgency(a.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button></>}
              </div></td>
            </tr>);
          })}
        </tbody></table></div></div>
      </>}

      {tab === "students" && <>
        <div className="toolbar"><div className="search-box"><Icon name="search" size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
        <div className="card"><div className="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Program</th><th>Intake</th>{canManage&&<th>Partner</th>}<th>Status</th></tr></thead><tbody>
          {filtered.length === 0 ? <tr><td colSpan={canManage?6:5} className="empty-state">No students found</td></tr> :
          filtered.map(s => (<tr key={s.id}>
            <td style={{fontWeight:600,color:"var(--text-primary)"}}>{s.id}</td>
            <td style={{color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</td>
            <td>{data.programs?.find(p=>p.id===s.programId)?.name||"—"}</td>
            <td>{s.intake}</td>
            {canManage&&<td>{data.agencies.find(a=>a.id===s.agencyId)?.name||"—"}</td>}
            <td><Badge type={s.status.toLowerCase()}>{s.status}</Badge></td>
          </tr>))}
        </tbody></table></div></div>
      </>}

      {tab === "paymentSchedule" && <>
        <div className="toolbar" style={{marginBottom:16}}>
          <div className="search-box" style={{minWidth:240}}><Icon name="search" size={16}/><input placeholder="Search partner..." value={partnerSearch} onChange={e=>setPartnerSearch(e.target.value)}/></div>
          <div style={{flex:1}}/>
          <button className="btn btn-ghost" onClick={()=>printPaymentSchedulePDF(paymentScheduleRows.filter(r=>!partnerSearch||r.agency.name.toLowerCase().includes(partnerSearch.toLowerCase())), data)} style={{fontSize:12}}>⬇ PDF Report</button>
        </div>
        {paymentScheduleRows.filter(r=>!partnerSearch||r.agency.name.toLowerCase().includes(partnerSearch.toLowerCase())).map(row => (
          <div key={row.agency.id} className="card" style={{marginBottom:16}}>
            <div className="card-header">
              <div><h3>{row.agency.name}</h3><div style={{fontSize:12,color:"var(--text-muted)",marginTop:2}}>{row.studs.length} student(s) — Commission: {row.agency.commissionType==="fixed"?`฿${Number(row.agency.commission||0).toLocaleString()} fixed`:`${row.agency.commission||0}%`}</div></div>
              <div style={{display:"flex",gap:20,fontSize:13}}>
                <span>Collected: <strong style={{color:"var(--accent-emerald)"}}>{fmtCur(row.totalPaid)}</strong></span>
                <span>Outstanding: <strong style={{color:row.balance>0?"var(--accent-amber)":"var(--text-muted)"}}>{fmtCur(row.balance)}</strong></span>
              </div>
            </div>
            {row.upcoming.length === 0
              ? <div className="empty-state" style={{padding:"1.5rem"}}>All fees paid</div>
              : <div className="table-wrap"><table>
                  <thead><tr><th>Student</th><th>Program</th><th>Description</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th className="text-right">Balance</th><th>Due Date</th><th>Status</th></tr></thead>
                  <tbody>
                    {row.upcoming.map(f => {
                      const stu = row.studs.find(s=>s.id===f.studentId);
                      const prog = data.programs?.find(p=>p.id===f.programId);
                      return (<tr key={f.id}>
                        <td style={{color:"var(--text-primary)",fontWeight:500}}>{stu?`${stu.firstName} ${stu.lastName}`:f.studentId}</td>
                        <td style={{fontSize:12,color:"var(--text-secondary)"}}>{prog?.name||"—"}</td>
                        <td>{f.description}</td>
                        <td className="text-right">{fmtCur(f.amount)}</td>
                        <td className="text-right" style={{color:"var(--accent-emerald)"}}>{fmtCur(f.paid)}</td>
                        <td className="text-right" style={{fontWeight:600,color:"var(--accent-amber)"}}>{fmtCur(f.amount-f.paid)}</td>
                        <td style={{fontSize:12,color:f.status==="Overdue"?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate||"—"}</td>
                        <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
                      </tr>);
                    })}
                  </tbody>
                </table></div>
            }
          </div>
        ))}
      </>}

      {tab === "overdueReport" && <>
        <div className="stat-grid" style={{marginBottom:16}}>
          <div className="stat-card stat-rose"><div className="label">Overdue Items</div><div className="value">{overdueRows.length}</div></div>
          <div className="stat-card stat-amber"><div className="label">Total Overdue</div><div className="value">{fmtCur(totalOverdue)}</div></div>
          <div className="stat-card stat-blue"><div className="label">Affected Students</div><div className="value">{new Set(overdueRows.map(f=>f.studentId)).size}</div></div>
          <div className="stat-card stat-violet"><div className="label">Affected Agencies</div><div className="value">{new Set(overdueRows.map(f=>f.agency?.id).filter(Boolean)).size}</div></div>
        </div>
        {overdueRows.length === 0
          ? <div className="card"><div className="empty-state" style={{padding:"3rem"}}>No overdue fees — all up to date!</div></div>
          : <div className="card"><div className="table-wrap"><table>
              <thead><tr><th>Partner</th><th>Student</th><th>Program</th><th>Description</th><th className="text-right">Owed</th><th>Due Date</th><th>Days Overdue</th></tr></thead>
              <tbody>
                {overdueRows.map(f => {
                  const days = f.dueDate ? Math.floor((Date.now()-new Date(f.dueDate).getTime())/86400000) : null;
                  return (<tr key={f.id}>
                    <td style={{fontWeight:500,color:"var(--text-primary)"}}>{f.agency?.name||"—"}</td>
                    <td>{f.student?`${f.student.firstName} ${f.student.lastName}`:f.studentId}</td>
                    <td style={{fontSize:12,color:"var(--text-secondary)"}}>{f.program?.name||"—"}</td>
                    <td>{f.description}</td>
                    <td className="text-right" style={{fontWeight:600,color:"var(--accent-rose)"}}>{fmtCur(f.amount-f.paid)}</td>
                    <td style={{color:"var(--accent-rose)",fontSize:12}}>{f.dueDate||"—"}</td>
                    <td style={{fontSize:12,fontWeight:600,color:days&&days>30?"var(--accent-rose)":"var(--accent-amber)"}}>{days!=null?`${days}d`:"—"}</td>
                  </tr>);
                })}
              </tbody>
            </table></div></div>
        }
      </>}

      </>)}
      {modal === "viewAgency" && selected && (
        <PagePanel title={selected.name} onClose={()=>setModal(null)}>
          <div className="detail-grid">
            {[["ID",selected.id],["Contact Person",selected.contact],["Email",selected.email],["Phone",selected.phone],["Country",selected.country],["Commission", selected.commissionType==="fixed" ? `฿${Number(selected.commission||0).toLocaleString()} (fixed)` : `${selected.commission||0}%`],["Status",<Badge type={selected.status?.toLowerCase()||"active"}>{selected.status}</Badge>],["Authorized Signatory",selected.authorizedSignatory||"—"]].map(([dt,dd],i)=>(
              <div key={i} className="detail-item"><div className="dt">{dt}</div><div className="dd">{dd}</div></div>
            ))}
            <div className="detail-item" style={{gridColumn:"1/-1"}}><div className="dt">Address</div><div className="dd">{selected.address||"—"}</div></div>
            <div className="detail-item" style={{gridColumn:"1/-1"}}><div className="dt">Bank Account</div><div className="dd">{selected.bankAccount||"—"}</div></div>
          </div>
          <hr className="divider"/>
          <h4 style={{fontSize:14,marginBottom:12,display:"flex",alignItems:"center",gap:8}}><Icon name="file" size={16}/>Documents ({(selected.documents||[]).length})</h4>
          {(selected.documents||[]).length === 0 ? <p className="text-sm" style={{color:"var(--text-muted)"}}>No documents uploaded</p> :
          <div className="file-list">
            {(selected.documents||[]).map((f,i) => (
              <div key={i} className="file-item">
                {f.thumbnail ? <img src={f.thumbnail} className="file-thumb" alt="" /> : <div className="file-icon"><Icon name="file" size={20} /></div>}
                <div className="file-info"><div className="file-name">{f.name}</div><div className="file-size">{formatFileSize(f.size)} &bull; {f.uploadedAt}</div></div>
                {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View in Drive"><Icon name="eye" size={14} /></a>}
              </div>
            ))}
          </div>}
        </PagePanel>
      )}

      {(modal === "addAgency" || modal === "editAgency") && (
        <PagePanel title={modal === "addAgency" ? "Add Partner" : "Edit Partner"} onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveAgency}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Partner Name</label><input value={form.name||""} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/></div>
            <div className="form-group"><label>Contact Person</label><input value={form.contact||""} onChange={e=>setForm(f=>({...f,contact:e.target.value}))}/></div>
            <div className="form-group"><label>Authorized Signatory</label><input value={form.authorizedSignatory||""} onChange={e=>setForm(f=>({...f,authorizedSignatory:e.target.value}))} placeholder="Name of authorized person"/></div>
            <div className="form-group"><label>Email</label><input value={form.email||""} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/></div>
            <div className="form-group"><label>Phone</label><input value={form.phone||""} onChange={e=>setForm(f=>({...f,phone:e.target.value}))}/></div>
            <div className="form-group"><label>Country</label><input value={form.country||""} onChange={e=>setForm(f=>({...f,country:e.target.value}))}/></div>
            <div className="form-group full"><label>Address</label><textarea value={form.address||""} onChange={e=>setForm(f=>({...f,address:e.target.value}))} placeholder="Full address"/></div>
            <div className="form-group full"><label>Bank Account Details</label><textarea value={form.bankAccount||""} onChange={e=>setForm(f=>({...f,bankAccount:e.target.value}))} placeholder="Bank name, account number, branch, SWIFT code..." style={{minHeight:60}}/></div>
            {modal === "editAgency" && <div className="form-group"><label>Status</label><select value={form.status||"Active"} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Active</option><option>Inactive</option></select></div>}
            <div className="form-group full">
              <label>Parent Partner <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(leave blank if this is a top-level partner)</span></label>
              <select value={form.parentId||""} onChange={e=>setForm(f=>({...f,parentId:e.target.value||null}))}>
                <option value="">— None (top-level partner) —</option>
                {data.agencies.filter(a=>a.id!==(selected?.id||"")&&!a.parentId).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <hr className="divider"/>
          <h4 style={{fontSize:14,marginBottom:12}}>Commission Structure</h4>
          <div className="form-grid" style={{marginBottom:12}}>
            <div className="form-group"><label>Default Commission Type</label>
              <select value={form.commissionType||"percent"} onChange={e=>setForm(f=>({...f,commissionType:e.target.value}))}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount (฿)</option>
              </select>
            </div>
            <div className="form-group"><label>{form.commissionType==="fixed"?"Default Commission (฿)":"Default Commission (%)"}</label>
              <input type="number" value={form.commission||""} onChange={e=>setForm(f=>({...f,commission:e.target.value}))} placeholder={form.commissionType==="fixed"?"e.g. 5000":"e.g. 15"}/>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:13,color:"var(--text-secondary)",fontWeight:500}}>Per-Program Overrides <span style={{fontSize:11,color:"var(--text-muted)"}}>(leave blank to use default above)</span></span>
            <button className="btn btn-sm btn-ghost" onClick={()=>setForm(f=>({...f,programCommissions:[...(f.programCommissions||[]),{programId:"",commission:"",commissionType:f.commissionType||"percent"}]}))}><Icon name="plus" size={12}/>Add Override</button>
          </div>
          {(form.programCommissions||[]).map((pc,i)=>(
            <div key={i} style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:8,marginBottom:6,alignItems:"center"}}>
              <select value={pc.programId||""} onChange={e=>{const pcs=[...(form.programCommissions||[])];pcs[i]={...pcs[i],programId:e.target.value};setForm(f=>({...f,programCommissions:pcs}));}} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                <option value="">Select program...</option>
                {(data.programs||[]).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={pc.commissionType||"percent"} onChange={e=>{const pcs=[...(form.programCommissions||[])];pcs[i]={...pcs[i],commissionType:e.target.value};setForm(f=>({...f,programCommissions:pcs}));}} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                <option value="percent">%</option>
                <option value="fixed">฿ Fixed</option>
              </select>
              <input type="number" value={pc.commission||""} onChange={e=>{const pcs=[...(form.programCommissions||[])];pcs[i]={...pcs[i],commission:e.target.value};setForm(f=>({...f,programCommissions:pcs}));}} placeholder={pc.commissionType==="fixed"?"฿ amount":"%"} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
              <button className="btn-icon" onClick={()=>setForm(f=>({...f,programCommissions:(f.programCommissions||[]).filter((_,j)=>j!==i)}))} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={13}/></button>
            </div>
          ))}
          <hr className="divider"/>
          <FileUpload files={form.documents||[]} onChange={docs=>setForm(f=>({...f,documents:docs}))} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" label="Partner Documents (Contract, License, etc.)" hint="PDF, Word, Images — up to 5MB each"/>
        </PagePanel>
      )}
    </div>
  );
}
