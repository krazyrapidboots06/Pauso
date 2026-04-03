import { useState, useMemo } from "react";
import { Icon } from "./components.jsx";

const printActivityLogPDF = (logs, dateFrom, dateTo) => {
  const fmtTs = ts => ts ? new Date(ts).toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"}) : "—";
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
  const typeColor = { login:"#3b82f6", logout:"#94a3b8", data_change:"#d97706", view:"#64748b", error:"#dc2626" };
  const rows = logs.map((l,i) => `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
    <td style="padding:6px 8px;font-size:11px;white-space:nowrap;color:#555">${fmtTs(l.timestamp)}</td>
    <td style="padding:6px 8px;font-size:11px;font-weight:500">${l.user||"—"}</td>
    <td style="padding:6px 8px;font-size:10px;color:#64748b">${l.role||"—"}</td>
    <td style="padding:6px 8px"><span style="font-size:10px;font-weight:700;color:${typeColor[l.type]||"#555"};background:${(typeColor[l.type]||"#555")+"18"};padding:2px 6px;border-radius:4px">${l.type||"—"}</span></td>
    <td style="padding:6px 8px;font-size:11px">${l.action||"—"}</td>
    <td style="padding:6px 8px;font-size:11px;color:#64748b;max-width:200px;overflow:hidden;text-overflow:ellipsis">${l.detail||"—"}</td>
    <td style="padding:6px 8px;font-size:10px;font-family:monospace;color:#94a3b8">${l.ip||"—"}</td>
  </tr>`).join("");
  const range = dateFrom || dateTo ? `${dateFrom||"start"} → ${dateTo||"now"}` : "All dates";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Activity Log</title>
  <style>body{font-family:Arial,sans-serif;margin:0;padding:24px;font-size:12px}h1{font-size:18px;margin:0 0 2px;color:#1e293b}.sub{font-size:11px;color:#64748b;margin:0 0 16px}table{width:100%;border-collapse:collapse}th{background:#1e2d5a;color:#fff;padding:7px 8px;font-size:10px;font-weight:600;text-transform:uppercase;text-align:left}@media print{body{padding:12px}}</style>
  </head><body>
  <h1>Activity Log — ADVEX IMS</h1>
  <div class="sub">Period: ${range} &nbsp;·&nbsp; Total: ${logs.length} events &nbsp;·&nbsp; Printed: ${printDate}</div>
  <table><thead><tr><th>Timestamp</th><th>User</th><th>Role</th><th>Type</th><th>Action</th><th>Detail</th><th>IP Address</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <script>window.onload=()=>window.print();</script></body></html>`;
  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups to print."); return; }
  w.document.write(html); w.document.close();
};

const ActivityLog = ({ data, setData, saveToDrive, embedded }) => {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [userFilter, setUserFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const allLogs = data.activityLog || [];
  const types = [...new Set(allLogs.map(l=>l.type))].filter(Boolean);
  const users = [...new Set(allLogs.map(l=>l.user))].filter(Boolean);
  const typeColor = { login:"var(--accent-blue)", logout:"var(--text-muted)", data_change:"var(--accent-amber)", view:"var(--text-secondary)", error:"var(--accent-rose)" };

  const logs = useMemo(() => {
    let list = [...allLogs].reverse();
    if (typeFilter !== "All") list = list.filter(l => l.type === typeFilter);
    if (userFilter !== "All") list = list.filter(l => l.user === userFilter);
    if (dateFrom) list = list.filter(l => l.timestamp && l.timestamp >= dateFrom);
    if (dateTo)   list = list.filter(l => l.timestamp && l.timestamp <= dateTo + "T23:59:59");
    if (search) { const q = search.toLowerCase(); list = list.filter(l => `${l.user} ${l.action} ${l.detail||""} ${l.ip||""} ${l.role||""}`.toLowerCase().includes(q)); }
    return list;
  }, [allLogs, search, typeFilter, userFilter, dateFrom, dateTo]);

  const todayStr = new Date().toISOString().slice(0,10);

  return (
    <div>
      <div className="page-header" style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}}>
        <div><h1>Activity Log</h1><p>All user actions — login, data changes, and access events</p></div>
        <div style={{display:"flex",gap:8}}>
          <button className="btn btn-primary" onClick={()=>printActivityLogPDF(logs,dateFrom,dateTo)} style={{display:"flex",alignItems:"center",gap:6}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Export PDF
          </button>
          <button className="btn" style={{display:"flex",alignItems:"center",gap:6,background:"var(--accent-rose-soft)",color:"var(--accent-rose)",border:"1px solid rgba(244,63,94,0.3)"}}
            onClick={()=>{
              if (!confirm(`Archive and clear all ${allLogs.length} log entries?\n\nThis will:\n1. Export a PDF of ALL logs first\n2. Then permanently delete all log entries\n\nProceed?`)) return;
              printActivityLogPDF(allLogs,"","");
              setTimeout(()=>{
                if (confirm("PDF exported. Clear all log entries now?")) {
                  setData(d=>{
                    const cleared = {...d, activityLog:[]};
                    saveToDrive(cleared);
                    return cleared;
                  });
                }
              }, 500);
            }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            Archive &amp; Clear
          </button>
        </div>
      </div>
      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total Events</div><div className="value">{allLogs.length}</div></div>
        <div className="stat-card stat-amber"><div className="label">Data Changes</div><div className="value">{allLogs.filter(l=>l.type==="data_change").length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Logins Today</div><div className="value">{allLogs.filter(l=>l.type==="login"&&l.timestamp?.startsWith(todayStr)).length}</div></div>
        <div className="stat-card stat-rose"><div className="label">Unique Users</div><div className="value">{new Set(allLogs.map(l=>l.user)).size}</div></div>
      </div>

      {/* Filters */}
      <div style={{display:"flex",flexWrap:"wrap",gap:10,marginBottom:16,alignItems:"center"}}>
        <div className="search-box" style={{flex:"1 1 180px"}}>
          <Icon name="search" size={16}/><input placeholder="Search logs..." value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <select className="filter-select" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}>
          <option value="All">All Types</option>
          {types.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        <select className="filter-select" value={userFilter} onChange={e=>setUserFilter(e.target.value)} style={{maxWidth:200}}>
          <option value="All">All Users</option>
          {users.map(u=><option key={u} value={u}>{u}</option>)}
        </select>
        <div style={{display:"flex",alignItems:"center",gap:6,fontSize:13,color:"var(--text-secondary)"}}>
          <span style={{whiteSpace:"nowrap"}}>From:</span>
          <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}
            style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:12,color:"var(--text-primary)",fontFamily:"var(--font-body)"}} />
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6,fontSize:13,color:"var(--text-secondary)"}}>
          <span>To:</span>
          <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)}
            style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:12,color:"var(--text-primary)",fontFamily:"var(--font-body)"}} />
        </div>
        {(dateFrom||dateTo||typeFilter!=="All"||userFilter!=="All"||search) && (
          <button className="btn btn-ghost btn-sm" onClick={()=>{setDateFrom("");setDateTo("");setTypeFilter("All");setUserFilter("All");setSearch("");}}>
            Clear filters
          </button>
        )}
      </div>

      <div style={{marginBottom:8,fontSize:12,color:"var(--text-muted)"}}>Showing {logs.length} of {allLogs.length} events</div>

      <div className="card"><div className="table-wrap"><table>
        <thead><tr>
          <th style={{whiteSpace:"nowrap"}}>Date &amp; Time</th>
          <th>User</th>
          <th>Role</th>
          <th>Type</th>
          <th>Action</th>
          <th>Detail</th>
          <th>IP Address</th>
        </tr></thead>
        <tbody>
          {logs.length===0 ? <tr><td colSpan={7} className="empty-state">No activity found for selected filters</td></tr> :
          logs.map((l,i)=>(
            <tr key={i}>
              <td style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap"}}>
                {l.timestamp ? new Date(l.timestamp).toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"}) : "—"}
              </td>
              <td style={{fontWeight:500,fontSize:12}}>{l.user||"—"}</td>
              <td style={{fontSize:11,color:"var(--text-secondary)"}}>{l.role||"—"}</td>
              <td><span style={{fontSize:11,fontWeight:600,color:typeColor[l.type]||"var(--text-secondary)",background:"var(--bg-surface)",padding:"2px 7px",borderRadius:4,whiteSpace:"nowrap"}}>{l.type||"—"}</span></td>
              <td style={{fontSize:12,color:"var(--text-primary)",whiteSpace:"nowrap"}}>{l.action||"—"}</td>
              <td style={{fontSize:11,color:"var(--text-secondary)",maxWidth:240,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={l.detail||""}>{l.detail||"—"}</td>
              <td style={{fontSize:11,color:"var(--text-muted)",fontFamily:"monospace",whiteSpace:"nowrap"}}>{l.ip||"—"}</td>
            </tr>
          ))}
        </tbody>
      </table></div></div>
    </div>
  );
};


export { printActivityLogPDF };
export default ActivityLog;
