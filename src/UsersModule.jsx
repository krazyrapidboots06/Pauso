// UsersModule.jsx — User & role management
import { useState } from "react";
import { genId } from "./utils.js";
import { Icon, Badge, PagePanel } from "./components.jsx";

export default function UsersModule({ data, setData, onLog, embedded }) {
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({});
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetDone, setResetDone] = useState(false);
  const [resetDateFrom, setResetDateFrom] = useState("");
  const [resetDateTo, setResetDateTo] = useState("");
  const [resetItems, setResetItems] = useState({
    enrollments: true, fees: true, transactions: true,
    applications: true, approvalQueue: true, results: true, activityLog: true,
  });

  // Go-Live Reset state — one-time clean slate for production launch
  const [goLiveConfirm, setGoLiveConfirm] = useState("");
  const [goLiveDone, setGoLiveDone] = useState(false);
  const [goLiveKeep, setGoLiveKeep] = useState({
    programs: true,     // keep if Alex has entered real programs
    awardBodies: true,  // keep if real award bodies entered
    agencies: true,     // keep if real partner agencies entered
    frameworks: true,   // system defaults — always keep
    units: true,        // system defaults — always keep
  });

  const inRange = (dateStr) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (resetDateFrom && d < resetDateFrom) return false;
    if (resetDateTo && d > resetDateTo) return false;
    return true;
  };

  const doReset = () => {
    if (resetConfirm !== "RESET") return;
    const hasDateFilter = resetDateFrom || resetDateTo;
    setData(d => {
      const next = { ...d };
      if (resetItems.fees)         next.fees = hasDateFilter ? (d.fees||[]).filter(f => !inRange(f.createdAt||f.dueDate||f.date)) : [];
      if (resetItems.transactions)  next.transactions = hasDateFilter ? (d.transactions||[]).filter(t => !inRange(t.date)) : [];
      if (resetItems.applications)  next.applications = hasDateFilter ? (d.applications||[]).filter(a => !inRange(a.submittedAt||a.createdAt)) : [];
      if (resetItems.approvalQueue) next.approvalQueue = hasDateFilter ? (d.approvalQueue||[]).filter(q => !inRange(q.submittedAt||q.createdAt)) : [];
      if (resetItems.results)       next.results = hasDateFilter ? (d.results||[]).filter(r => !inRange(r.date||r.createdAt)) : [];
      if (resetItems.activityLog)   next.activityLog = hasDateFilter ? (d.activityLog||[]).filter(l => !inRange(l.timestamp)) : [];
      if (resetItems.enrollments)   next.students = (d.students||[]).map(s => ({
        ...s,
        enrollments: hasDateFilter ? (s.enrollments||[]).filter(e => !inRange(e.startDate||e.createdAt)) : [],
        documents: hasDateFilter ? (s.documents||[]).filter(doc => !inRange(doc.uploadedAt||doc.createdAt)) : [],
        photo: hasDateFilter ? s.photo : null,
      }));
      return next;
    });
    const cleared = Object.entries(resetItems).filter(([,v])=>v).map(([k])=>k).join(", ");
    const dateNote = hasDateFilter ? ` (${resetDateFrom||"start"} → ${resetDateTo||"end"})` : " (all dates)";
    if (onLog) onLog("Reset Operational Data", `Cleared: ${cleared}${dateNote}`);
    setResetDone(true);
    setResetConfirm("");
    setTimeout(() => { setModal(null); setResetDone(false); }, 2500);
  };

  // ═══════════════════════════════════════════════════════════════
  // GO-LIVE RESET — one-time clean slate for production launch
  // Always keeps: users, chartOfAccounts, billingEntities
  // Optional keep: programs, awardBodies, agencies, frameworks, units
  // Clears everything else: students, fees, transactions, journalEntries,
  //   closedPeriods, applications, approvalQueue, results, activityLog,
  //   dismissedApplicationRefs, feeRevenueAccrual, moodleSyncLog
  // ═══════════════════════════════════════════════════════════════
  const doGoLiveReset = () => {
    if (goLiveConfirm !== "GO-LIVE") return;
    setData(d => {
      const next = { ...d };
      // ALWAYS KEEP (critical system data)
      next.users = d.users || [];
      next.chartOfAccounts = d.chartOfAccounts || [];
      next.billingEntities = d.billingEntities || [];
      // OPTIONALLY KEEP
      next.frameworks = goLiveKeep.frameworks ? (d.frameworks || []) : [];
      next.units = goLiveKeep.units ? (d.units || []) : [];
      next.programs = goLiveKeep.programs ? (d.programs || []) : [];
      next.awardBodies = goLiveKeep.awardBodies ? (d.awardBodies || []) : [];
      next.agencies = goLiveKeep.agencies ? (d.agencies || []) : [];
      // CLEAR (operational/transactional data)
      next.students = [];
      next.fees = [];
      next.transactions = [];
      next.journalEntries = [];
      next.closedPeriods = [];
      next.applications = [];
      next.approvalQueue = [];
      next.results = [];
      next.activityLog = [];
      next.dismissedApplicationRefs = [];
      next.feeRevenueAccrual = null;
      next.moodleSyncLog = [];
      next.pendingPayments = [];
      next.formSubmissions = [];
      next.customForms = d.customForms || [];
      // Preserve settings & misc system config
      if (d.settings) next.settings = d.settings;
      return next;
    });
    const kept = Object.entries(goLiveKeep).filter(([,v])=>v).map(([k])=>k).join(", ") || "none";
    if (onLog) onLog("Go-Live Reset", `Production reset complete · Optional keep: ${kept}`);
    setGoLiveDone(true);
    setGoLiveConfirm("");
    setTimeout(() => { setModal(null); setGoLiveDone(false); }, 3500);
  };

  const users = data.users || [];
  const pendingUsers = users.filter(u => u.role === "pending");
  const activeUsers  = users.filter(u => u.role !== "pending");

  const openEdit = (u) => {
    setSelected(u);
    setForm({ role: u.role, roles: u.roles || [u.role], agencyId: u.agencyId || "", awardBodyId: u.awardBodyId || "", assignedAgencyIds: u.assignedAgencyIds || [], name: u.name || "", email: u.email || "" });
    setNewPw(""); setPwMsg("");
    setModal("edit");
  };

  const openAdd = () => {
    setSelected(null);
    setForm({ role: "academicStaff", roles: ["academicStaff"], name: "", email: "", agencyId: "", awardBodyId: "" });
    setNewPw(""); setPwMsg("");
    setModal("add");
  };

  const save = async () => {
    if (!form.email?.trim()) { alert("Email is required"); return; }
    let passwordHash = selected?.passwordHash || null;
    let passwordIsDefault = selected?.passwordIsDefault ?? true;

    if (newPw) {
      passwordHash = await hashPassword(newPw);
      passwordIsDefault = false;
    } else if (!passwordHash) {
      // New user with no password — set default
      passwordHash = await hashPassword(DEFAULT_PASSWORD);
      passwordIsDefault = true;
    }

    // roles array: always include primary role; deduplicate
    const rolesArr = Array.from(new Set([form.role, ...(form.roles || [])])).filter(Boolean);
    const assignedIds = form.role === "partnershipStaff" ? (form.assignedAgencyIds || []) : undefined;

    if (modal === "add") {
      const exists = users.find(u => u.email?.toLowerCase() === form.email.toLowerCase());
      if (exists) { alert("A user with this email already exists"); return; }
      const newUser = {
        id: genId("USR"),
        email: form.email.trim().toLowerCase(),
        name: form.name.trim() || form.email.split("@")[0],
        role: form.role,
        roles: rolesArr,
        domain: form.email.split("@")[1],
        agencyId: form.role === "agency" ? form.agencyId : undefined,
        awardBodyId: form.role === "awardBody" ? form.awardBodyId : undefined,
        assignedAgencyIds: assignedIds,
        passwordHash,
        passwordIsDefault,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setData(d => ({ ...d, users: [...(d.users || []), newUser] }));
    } else {
      setData(d => ({
        ...d,
        users: d.users.map(u => u.id === selected.id ? {
          ...u,
          name: form.name || u.name,
          role: form.role,
          roles: rolesArr,
          agencyId: form.role === "agency" ? form.agencyId : undefined,
          awardBodyId: form.role === "awardBody" ? form.awardBodyId : undefined,
          assignedAgencyIds: assignedIds,
          passwordHash,
          passwordIsDefault,
        } : u),
      }));
    }
    if (onLog) onLog(modal==="add"?"Added user":"Edited user role", `${form.email} → role: ${form.role}`);
    setModal(null);
  };

  const remove = (id) => {
    const usr = (data.users||[]).find(u => u.id === id);
    if (confirm(`Remove user ${usr?.email||id}? They will lose access immediately.`)) {
      setData(d => ({ ...d, users: d.users.filter(u => u.id !== id) }));
      if (onLog) onLog("Removed user", `${usr?.email||id} \u00b7 role: ${usr?.role||"\u2014"}`);
    }
  };

  const resetPassword = async (u) => {
    if (!confirm(`Reset password for ${u.email} to default (${DEFAULT_PASSWORD})?`)) return;
    const defaultHash = await hashPassword(DEFAULT_PASSWORD);
    setData(d => ({
      ...d,
      users: d.users.map(x => x.id === u.id ? { ...x, passwordHash: defaultHash, passwordIsDefault: true } : x),
    }));
    alert("Password reset to default: " + DEFAULT_PASSWORD);
  };

  const quickApprove = (u, role) => {
    setData(d => ({
      ...d,
      users: d.users.map(x => x.id === u.id ? { ...x, role } : x),
    }));
  };

  const RoleSelect = ({ value, onChange }) => (
    <select value={value} onChange={onChange}>
      <option value="pending">Pending (no access)</option>
      <option value="admin">Admin — Super (full access)</option>
      <option value="adminStaff">Admin Staff (operations, no finance/users)</option>
      <option value="academicStaff">Academic Staff</option>
      <option value="admissionStaff">Admission Staff</option>
      <option value="partnershipStaff">Partnership Staff</option>
      <option value="accountantStaff">Accountant Staff</option>
      <option value="agency">Partner / Agency</option>
      <option value="awardBody">Award Body</option>
    </select>
  );

  return (
    <div>
      {!modal && (<>
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          {!embedded && <div><h1>User Management</h1><p>Manage staff accounts and access roles</p></div>}
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={15} /> Add User</button>
            <button className="btn" style={{background:"rgba(244,63,94,0.1)",color:"var(--accent-rose)",border:"1px solid rgba(244,63,94,0.3)"}} onClick={()=>{setResetConfirm("");setResetDone(false);setModal("reset");}}>🗑 Reset Data</button>
            <button className="btn" style={{background:"linear-gradient(135deg,rgba(16,185,129,0.15),rgba(59,130,246,0.15))",color:"var(--accent-emerald)",border:"1px solid rgba(16,185,129,0.4)",fontWeight:700}} onClick={()=>{setGoLiveConfirm("");setGoLiveDone(false);setModal("goLiveReset");}}>🚀 Go-Live Reset</button>
          </div>
        </div>
      </div>

      {pendingUsers.length > 0 && (
        <div className="card" style={{ marginBottom: 24, borderColor: "rgba(245,158,11,0.3)" }}>
          <div className="card-header" style={{ background: "var(--accent-amber-soft)" }}>
            <h3 style={{ color: "var(--accent-amber)" }}><Icon name="alert" size={18} /> Pending Approval ({pendingUsers.length})</h3>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Requested</th><th>Actions</th></tr></thead>
              <tbody>
                {pendingUsers.map(u => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.requestedAt || "—"}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button className="btn btn-sm btn-primary" onClick={() => quickApprove(u, "admin")}>Admin</button>
                        <button className="btn btn-sm btn-ghost" onClick={() => openEdit(u)}>Set Role</button>
                        <button className="btn btn-sm" style={{ background: "var(--accent-rose-soft)", color: "var(--accent-rose)" }} onClick={() => remove(u.id)}>Deny</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total Users</div><div className="value">{users.length}</div></div>
        <div className="stat-card stat-amber"><div className="label">Pending</div><div className="value">{pendingUsers.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Admins</div><div className="value">{users.filter(u => u.role === "admin").length}</div></div>
        <div className="stat-card stat-violet"><div className="label">Staff</div><div className="value">{users.filter(u => !["admin","pending"].includes(u.role)).length}</div></div>
      </div>

      <div className="card">
        <div className="card-header"><h3>All Users</h3></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Password</th><th>Actions</th></tr></thead>
            <tbody>
              {users.length === 0 ? <tr><td colSpan={5} className="empty-state">No users yet</td></tr> :
              users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 500 }}>{u.name || "—"}</td>
                  <td style={{ fontSize: 12 }}>{u.email}</td>
                  <td><Badge type={u.role === "admin" ? "active" : u.role === "pending" ? "pending" : "partial"}>{u.role}</Badge></td>
                  <td>
                    {u.passwordHash
                      ? <span style={{ fontSize: 11, color: u.passwordIsDefault ? "#D97706" : "#10B981", fontWeight: 600 }}>
                          {u.passwordIsDefault ? "Default" : "Custom"}
                        </span>
                      : <span style={{ fontSize: 11, color: "#94A3B8" }}>Not set</span>
                    }
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button className="btn-icon" title="Edit" onClick={() => openEdit(u)}><Icon name="edit" size={14} /></button>
                      <button className="btn-icon" title="Reset password" onClick={() => resetPassword(u)} style={{ color: "var(--accent-amber)" }}><Icon name="key" size={14} /></button>
                      <button className="btn-icon" title="Remove" onClick={() => remove(u.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      </>)}
      {modal === "reset" && (
        <PagePanel title="Reset Operational Data" onClose={()=>setModal(null)}>
          <div style={{maxWidth:560}}>
            {/* Warning */}
            <div style={{background:"rgba(244,63,94,0.07)",border:"1px solid rgba(244,63,94,0.25)",borderRadius:12,padding:"14px 18px",marginBottom:20}}>
              <div style={{fontSize:14,fontWeight:700,color:"var(--accent-rose)"}}>⚠️ This action cannot be undone — deleted data cannot be recovered</div>
            </div>

            {/* Date Range Filter */}
            <div style={{background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:10,padding:"16px 18px",marginBottom:20}}>
              <div style={{fontSize:13,fontWeight:700,color:"var(--text-primary)",marginBottom:12}}>📅 Date Range Filter <span style={{fontSize:11,fontWeight:400,color:"var(--text-muted)"}}>— leave blank to delete ALL dates</span></div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div className="form-group" style={{margin:0}}>
                  <label style={{fontSize:12}}>From Date</label>
                  <input type="date" value={resetDateFrom} onChange={e=>setResetDateFrom(e.target.value)} style={{fontSize:13}}/>
                </div>
                <div className="form-group" style={{margin:0}}>
                  <label style={{fontSize:12}}>To Date</label>
                  <input type="date" value={resetDateTo} onChange={e=>setResetDateTo(e.target.value)} style={{fontSize:13}}/>
                </div>
              </div>
              {(resetDateFrom||resetDateTo)&&(
                <div style={{marginTop:10,fontSize:12,color:"var(--accent-amber)",fontWeight:600}}>
                  🎯 Only records dated {resetDateFrom||"(any)"} → {resetDateTo||"(any)"} will be deleted
                </div>
              )}
            </div>

            {/* Checkboxes */}
            <div style={{background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:10,padding:"16px 18px",marginBottom:20}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <div style={{fontSize:13,fontWeight:700,color:"var(--text-primary)"}}>🗂 Select Data to Delete</div>
                <div style={{display:"flex",gap:8}}>
                  <button className="btn btn-sm btn-ghost" style={{fontSize:11}} onClick={()=>setResetItems({enrollments:true,fees:true,transactions:true,applications:true,approvalQueue:true,results:true,activityLog:true})}>Select All</button>
                  <button className="btn btn-sm btn-ghost" style={{fontSize:11}} onClick={()=>setResetItems({enrollments:false,fees:false,transactions:false,applications:false,approvalQueue:false,results:false,activityLog:false})}>Clear All</button>
                </div>
              </div>
              {[
                {key:"enrollments",label:"Student Enrollments & Documents",desc:"Enrollment records, uploaded docs, photos"},
                {key:"fees",label:"Fee Records",desc:"All tuition and fee entries"},
                {key:"transactions",label:"Finance Transactions",desc:"Income/expense ledger entries"},
                {key:"applications",label:"Applications",desc:"Student application submissions"},
                {key:"approvalQueue",label:"Approval Queue",desc:"Pending/processed partner submissions"},
                {key:"results",label:"Student Results / Grades",desc:"Moodle sync and manually entered grades"},
                {key:"activityLog",label:"Activity Log",desc:"Login and data change history"},
              ].map(({key,label,desc})=>(
                <label key={key} style={{display:"flex",alignItems:"flex-start",gap:10,padding:"8px 0",borderBottom:"1px solid var(--border)",cursor:"pointer"}}>
                  <input type="checkbox" checked={resetItems[key]} onChange={e=>setResetItems(r=>({...r,[key]:e.target.checked}))} style={{marginTop:2,accentColor:"var(--accent-rose)",width:16,height:16,flexShrink:0}}/>
                  <div>
                    <div style={{fontSize:13,fontWeight:600,color:resetItems[key]?"var(--accent-rose)":"var(--text-muted)"}}>{label}</div>
                    <div style={{fontSize:11,color:"var(--text-muted)"}}>{desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {/* KEPT section */}
            <div style={{background:"rgba(16,185,129,0.07)",border:"1px solid rgba(16,185,129,0.25)",borderRadius:10,padding:"12px 16px",marginBottom:20}}>
              <div style={{fontSize:12,fontWeight:600,color:"#10B981",marginBottom:4}}>✅ Always KEPT (cannot be deleted here):</div>
              <div style={{fontSize:12,color:"var(--text-secondary)"}}>Students (names/profiles) · Programs · Award Bodies · Frameworks · Users & Roles · Partners</div>
            </div>

            {/* Summary */}
            {Object.values(resetItems).some(Boolean) && (
              <div style={{background:"rgba(244,63,94,0.06)",borderRadius:8,padding:"10px 14px",marginBottom:16,fontSize:12,color:"var(--accent-rose)"}}>
                Will delete: <strong>{Object.entries(resetItems).filter(([,v])=>v).map(([k])=>({enrollments:"Enrollments",fees:"Fees",transactions:"Transactions",applications:"Applications",approvalQueue:"Approval Queue",results:"Results",activityLog:"Activity Log"})[k]).join(" · ")}</strong>
                {(resetDateFrom||resetDateTo)&&<span style={{color:"var(--accent-amber)"}}> · Date: {resetDateFrom||"start"} → {resetDateTo||"today"}</span>}
              </div>
            )}

            {!resetDone ? (
              <div className="form-group">
                <label style={{fontWeight:600,color:"var(--text-primary)"}}>Type <span style={{fontFamily:"monospace",background:"var(--bg-surface)",padding:"2px 8px",borderRadius:4,color:"var(--accent-rose)"}}>RESET</span> to confirm</label>
                <input
                  value={resetConfirm}
                  onChange={e=>setResetConfirm(e.target.value)}
                  placeholder="Type RESET here..."
                  style={{fontFamily:"monospace",fontSize:15,letterSpacing:2}}
                  autoFocus
                />
                <button
                  className="btn"
                  style={{marginTop:12,width:"100%",padding:"12px",background:(resetConfirm==="RESET"&&Object.values(resetItems).some(Boolean))?"var(--accent-rose)":"var(--bg-surface)",color:(resetConfirm==="RESET"&&Object.values(resetItems).some(Boolean))?"#fff":"var(--text-muted)",border:"none",fontSize:14,fontWeight:600,borderRadius:8,cursor:(resetConfirm==="RESET"&&Object.values(resetItems).some(Boolean))?"pointer":"default",transition:"all 0.2s"}}
                  onClick={doReset}
                  disabled={resetConfirm !== "RESET" || !Object.values(resetItems).some(Boolean)}
                >
                  🗑 Permanently Delete Selected Data
                </button>
              </div>
            ) : (
              <div style={{textAlign:"center",padding:"24px 0"}}>
                <div style={{fontSize:40,marginBottom:12}}>✅</div>
                <div style={{fontSize:16,fontWeight:700,color:"#10B981"}}>Reset Complete</div>
                <div style={{fontSize:13,color:"var(--text-secondary)",marginTop:6}}>All operational data has been cleared. System is ready for live use.</div>
              </div>
            )}
          </div>
        </PagePanel>
      )}
      {modal === "goLiveReset" && (
        <PagePanel title="🚀 Go-Live Reset — Production Launch" onClose={()=>setModal(null)}>
          <div style={{padding:"10px 24px 24px"}}>
            {/* Warning banner */}
            <div style={{background:"linear-gradient(135deg,rgba(16,185,129,0.08),rgba(59,130,246,0.08))",border:"1px solid rgba(16,185,129,0.3)",borderRadius:10,padding:"14px 16px",marginBottom:18}}>
              <div style={{fontSize:14,fontWeight:700,color:"var(--accent-emerald)",marginBottom:6}}>🧼 Clean slate for go-live</div>
              <div style={{fontSize:12,color:"var(--text-secondary)",lineHeight:1.6}}>
                Clears ALL test data in one click — students, fees, transactions, journal entries, closed periods, applications, approval queue, results, activity log, and dismissed refs. Use this only once, right before production launch.
              </div>
            </div>

            {/* Always keep */}
            <div style={{background:"rgba(16,185,129,0.06)",border:"1px solid rgba(16,185,129,0.2)",borderRadius:8,padding:"12px 14px",marginBottom:14}}>
              <div style={{fontSize:12,fontWeight:700,color:"var(--accent-emerald)",marginBottom:8}}>✅ ALWAYS KEEP (critical system data)</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,fontSize:12,color:"var(--text-secondary)"}}>
                <div>👥 Users ({(data.users||[]).length})</div>
                <div>📊 Chart of Accounts ({(data.chartOfAccounts||[]).length})</div>
                <div>🏦 Billing Entities ({(data.billingEntities||[]).length})</div>
              </div>
            </div>

            {/* Optional keep */}
            <div style={{background:"rgba(59,130,246,0.05)",border:"1px solid rgba(59,130,246,0.2)",borderRadius:8,padding:"12px 14px",marginBottom:14}}>
              <div style={{fontSize:12,fontWeight:700,color:"var(--accent-blue)",marginBottom:10}}>⚙️ OPTIONAL KEEP (uncheck to clear)</div>
              <div style={{display:"grid",gap:8}}>
                {[
                  { key:"frameworks",  label:"📐 Frameworks",   count:(data.frameworks||[]).length,  hint:"SCQF, AQRF (system defaults)" },
                  { key:"units",       label:"📚 Units",        count:(data.units||[]).length,       hint:"Business Strategy, Marketing, etc." },
                  { key:"programs",    label:"🎓 Programs",     count:(data.programs||[]).length,    hint:"Uncheck if all test data" },
                  { key:"awardBodies", label:"🏆 Award Bodies", count:(data.awardBodies||[]).length, hint:"Uncheck if all test data" },
                  { key:"agencies",    label:"🤝 Agencies",     count:(data.agencies||[]).length,    hint:"Partner agencies — uncheck if test" },
                ].map(({key,label,count,hint}) => (
                  <label key={key} style={{display:"flex",alignItems:"center",gap:10,cursor:"pointer"}}>
                    <input type="checkbox" checked={goLiveKeep[key]} onChange={e=>setGoLiveKeep(k=>({...k,[key]:e.target.checked}))} style={{accentColor:"var(--accent-blue)",width:16,height:16,flexShrink:0}}/>
                    <div style={{flex:1}}>
                      <div style={{fontSize:13,fontWeight:600,color:goLiveKeep[key]?"var(--text-primary)":"var(--text-muted)"}}>{label} <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>({count})</span></div>
                      <div style={{fontSize:11,color:"var(--text-muted)"}}>{hint}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Will clear list */}
            <div style={{background:"rgba(244,63,94,0.05)",border:"1px solid rgba(244,63,94,0.2)",borderRadius:8,padding:"12px 14px",marginBottom:14}}>
              <div style={{fontSize:12,fontWeight:700,color:"var(--accent-rose)",marginBottom:8}}>🗑 WILL BE CLEARED (all operational data)</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,fontSize:12,color:"var(--text-secondary)"}}>
                <div>👤 Students ({(data.students||[]).length})</div>
                <div>💵 Fees ({(data.fees||[]).length})</div>
                <div>💳 Transactions ({(data.transactions||[]).length})</div>
                <div>📒 Journal Entries ({(data.journalEntries||[]).length})</div>
                <div>🔒 Closed Periods ({(data.closedPeriods||[]).length})</div>
                <div>📝 Applications ({(data.applications||[]).length})</div>
                <div>📥 Approval Queue ({(data.approvalQueue||[]).length})</div>
                <div>🎯 Results ({(data.results||[]).length})</div>
                <div>📋 Activity Log ({(data.activityLog||[]).length})</div>
                <div>🚫 Dismissed Refs ({(data.dismissedApplicationRefs||[]).length})</div>
                <div>Pending Payments ({(data.pendingPayments||[]).length})</div>
                <div>Form Submissions ({(data.formSubmissions||[]).length})</div>
              </div>
            </div>

            {/* Final warning + confirm */}
            <div style={{background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.3)",borderRadius:8,padding:"10px 14px",marginBottom:14,fontSize:12,color:"var(--accent-amber)"}}>
              ⚠️ <strong>Before clicking:</strong> close ALL other SMS tabs (including on other devices) to prevent stale state from overwriting the reset. Also clear Netlify Forms submissions at <strong>app.netlify.com/sites/advex-sms/forms</strong> — Sync pulls from there separately.
            </div>

            {!goLiveDone ? (
              <div className="form-group">
                <label style={{fontWeight:600,color:"var(--text-primary)"}}>
                  Type <span style={{fontFamily:"monospace",background:"var(--bg-surface)",padding:"2px 8px",borderRadius:4,color:"var(--accent-emerald)"}}>GO-LIVE</span> to confirm
                </label>
                <input
                  value={goLiveConfirm}
                  onChange={e=>setGoLiveConfirm(e.target.value)}
                  placeholder="Type GO-LIVE here..."
                  style={{fontFamily:"monospace",fontSize:14,letterSpacing:2}}
                />
                <button
                  className="btn"
                  style={{marginTop:12,width:"100%",padding:"14px",background:goLiveConfirm==="GO-LIVE"?"linear-gradient(135deg,var(--accent-emerald),var(--accent-blue))":"var(--bg-surface)",color:goLiveConfirm==="GO-LIVE"?"#fff":"var(--text-muted)",border:"none",fontSize:15,fontWeight:700,borderRadius:8,cursor:goLiveConfirm==="GO-LIVE"?"pointer":"default",transition:"all 0.2s"}}
                  onClick={doGoLiveReset}
                  disabled={goLiveConfirm !== "GO-LIVE"}
                >
                  🚀 Execute Go-Live Reset
                </button>
              </div>
            ) : (
              <div style={{textAlign:"center",padding:"30px 0"}}>
                <div style={{fontSize:48,marginBottom:12}}>🎉</div>
                <div style={{fontSize:18,fontWeight:700,color:"var(--accent-emerald)"}}>Go-Live Reset Complete!</div>
                <div style={{fontSize:13,color:"var(--text-secondary)",marginTop:8,lineHeight:1.6}}>
                  System is now clean and ready for production.<br/>
                  Don't forget to clear Netlify Forms submissions too.
                </div>
              </div>
            )}
          </div>
        </PagePanel>
      )}
      {(modal === "edit" || modal === "add") && (
        <PagePanel
          title={modal === "add" ? "Add New User" : `Edit User — ${selected?.name || selected?.email}`}
          onClose={() => setModal(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}
        >
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. John Smith" />
            </div>
            <div className="form-group">
              <label>Email Address</label>
              <input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="user@advex.ac.th" disabled={modal === "edit"} />
            </div>
            <div className="form-group full">
              <label>Primary Role</label>
              <RoleSelect value={form.role} onChange={e => {
                const r = e.target.value;
                setForm(f => ({ ...f, role: r, roles: Array.from(new Set([r, ...(f.roles||[])]).values()) }));
              }} />
            </div>
            {!(["agency","awardBody","pending","admin"].includes(form.role)) && (
              <div className="form-group full">
                <label style={{display:"block",marginBottom:6}}>Additional Roles <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(1 user can hold multiple roles)</span></label>
                <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                  {["academicStaff","admissionStaff","partnershipStaff","accountantStaff","adminStaff"].filter(r=>r!==form.role).map(r=>{
                    const labels = {academicStaff:"Academic Staff",admissionStaff:"Admission Staff",partnershipStaff:"Partnership Staff",accountantStaff:"Accountant Staff",adminStaff:"Admin Staff"};
                    const checked = (form.roles||[]).includes(r);
                    return (
                      <label key={r} style={{display:"flex",alignItems:"center",gap:6,fontSize:13,padding:"5px 10px",border:`1px solid ${checked?"#3B82F6":"var(--border)"}`,borderRadius:6,cursor:"pointer",background:checked?"rgba(59,130,246,0.08)":"transparent",color:checked?"#1E40AF":"var(--text-secondary)",userSelect:"none"}}>
                        <input type="checkbox" checked={checked} style={{accentColor:"#3B82F6"}} onChange={e=>{
                          const cur = form.roles||[];
                          setForm(f=>({...f, roles: e.target.checked ? Array.from(new Set([...cur,r])) : cur.filter(x=>x!==r)}));
                        }} />
                        {labels[r]}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            {form.role === "agency" && (
              <div className="form-group full">
                <label>Link to Agency</label>
                <select value={form.agencyId} onChange={e => setForm(f => ({ ...f, agencyId: e.target.value }))}>
                  <option value="">Select partner...</option>
                  {data.agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}
            {form.role === "partnershipStaff" && (
              <div className="form-group full">
                <label style={{display:"block",marginBottom:6}}>Assigned Partners <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(leave empty = access to all partners)</span></label>
                <div style={{display:"flex",flexDirection:"column",gap:6,padding:"10px 12px",border:"1px solid var(--border)",borderRadius:7,maxHeight:180,overflowY:"auto"}}>
                  {data.agencies.map(a => {
                    const checked = (form.assignedAgencyIds||[]).includes(a.id);
                    const isSubPartner = !!a.parentId;
                    const parentName = isSubPartner ? data.agencies.find(p=>p.id===a.parentId)?.name : null;
                    return (
                      <label key={a.id} style={{display:"flex",alignItems:"center",gap:8,fontSize:13,cursor:"pointer",paddingLeft:isSubPartner?16:0}}>
                        <input type="checkbox" checked={checked} style={{accentColor:"#3B82F6"}} onChange={e=>{
                          const cur = form.assignedAgencyIds||[];
                          setForm(f=>({...f, assignedAgencyIds: e.target.checked ? [...cur,a.id] : cur.filter(x=>x!==a.id)}));
                        }}/>
                        <span style={{color:checked?"var(--text-primary)":"var(--text-secondary)"}}>{isSubPartner?"↳ ":""}{a.name}{parentName?<span style={{fontSize:11,color:"var(--text-muted)",marginLeft:4}}>({parentName})</span>:null}</span>
                      </label>
                    );
                  })}
                  {data.agencies.length===0 && <span style={{fontSize:12,color:"var(--text-muted)"}}>No partners yet</span>}
                </div>
                {(form.assignedAgencyIds||[]).length===0 && (
                  <div style={{fontSize:11,color:"var(--accent-amber)",marginTop:4}}>⚠ No partners assigned — this staff will see ALL partners</div>
                )}
              </div>
            )}
            {form.role === "awardBody" && (
              <div className="form-group full">
                <label>Link to Award Body</label>
                <select value={form.awardBodyId} onChange={e => setForm(f => ({ ...f, awardBodyId: e.target.value }))}>
                  <option value="">Select award body...</option>
                  {data.awardBodies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}
            <div className="form-group full">
              <label>{modal === "add" ? "Password (leave blank to use default: Advex@d204)" : "New Password (leave blank to keep current)"}</label>
              <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder={modal === "add" ? "Default: Advex@d204" : "Leave blank to keep current password"} />
            </div>
          </div>
          {modal === "edit" && selected?.passwordIsDefault && (
            <div style={{ padding: "8px 12px", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, fontSize: 12, color: "#92400E", marginTop: 8 }}>
              This user is still using the default password. They should change it after login.
            </div>
          )}
        </PagePanel>
      )}
    </div>
  );
}
