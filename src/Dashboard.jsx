// Dashboard.jsx — Main dashboard with statistics
import { useState } from "react";

export default function Dashboard({ data, userRole = "admin", userRoles = [] }) {
  const now = new Date();
  const [selMonth, setSelMonth] = useState(now.getMonth());
  const [selYear, setSelYear] = useState(now.getFullYear());

  const { students, fees, applications = [], agencies, programs = [] } = data;

  // ── Month options (last 12 months) ──
  const monthOpts = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthOpts.push({ label: d.toLocaleString("en", { month: "long", year: "numeric" }), month: d.getMonth(), year: d.getFullYear() });
  }
  const prefix = `${selYear}-${String(selMonth + 1).padStart(2, "0")}`;

  // ── Applications this month ──
  const appsThisMonth = applications.filter(a => (a.submittedAt || "").startsWith(prefix));
  const appsTotal = applications.length;

  // ── Application status counts ──
  const STATUS_LABELS = {
    new: { label: "New", color: "#6366F1" },
    reviewing: { label: "Reviewing", color: "#3B82F6" },
    under_review: { label: "Under Review", color: "#8B5CF6" },
    accepted: { label: "Accepted", color: "#10B981" },
    accepted_condition: { label: "Accepted (Cond.)", color: "#14B8A6" },
    payment_scheduled: { label: "Payment Scheduled", color: "#F59E0B" },
    rejected: { label: "Rejected", color: "#F43F5E" },
    converted: { label: "Enrolled ✓", color: "#22C55E" },
  };
  const statusCounts = appsThisMonth.reduce((acc, a) => { acc[a.status] = (acc[a.status] || 0) + 1; return acc; }, {});
  const statusMax = Math.max(...Object.values(statusCounts), 1);

  // ── Top programs by application count (all time) ──
  const progAppCount = applications.reduce((acc, a) => {
    const name = a.programName || programs.find(p => p.id === a.programId)?.name || "Unknown";
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});
  const topPrograms = Object.entries(progAppCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topProgMax = topPrograms[0]?.[1] || 1;

  // ── Top agencies ──
  const agencyStats = agencies.map(ag => {
    const agStudents = students.filter(s => s.agencyId === ag.id);
    const agApps = applications.filter(a => a.agencyId === ag.id || agStudents.some(s => s.id === a.studentId));
    const agFees = fees.filter(f => agStudents.some(s => s.id === f.studentId));
    const collected = agFees.reduce((s, f) => s + (f.paid || 0), 0);
    const total = agFees.reduce((s, f) => s + (f.amount || 0), 0);
    return { name: ag.name, apps: agApps.length, students: agStudents.length, collected, total };
  }).filter(a => a.apps > 0 || a.students > 0).sort((a, b) => b.apps - a.apps).slice(0, 6);

  // ── Student status summary ──
  const stuByStatus = students.reduce((acc, s) => { acc[s.status] = (acc[s.status] || 0) + 1; return acc; }, {});
  const pendingApproval = (data.approvalQueue || []).filter(q => q.status === "pending").length;
  const overdueFees = fees.filter(f => f.status === "Overdue").length;

  const fmtCur = n => `฿${Number(n || 0).toLocaleString()}`;
  const pct = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0;

  return (
    <div>
      <div className="page-header"><h1>Dashboard</h1><p>Operations overview — students, applications & partners</p></div>

      {/* ── Capacity banner ── */}
      {(()=>{
        const total = students.length;
        if (total >= 500) return (
          <div className="capacity-banner danger">
            <div className="capacity-banner-icon">🔴</div>
            <div><div className="capacity-banner-title">ระบบมีนักเรียน {total} คน — ถึงเวลา Optimize แล้ว</div>
            <div className="capacity-banner-body">ขนาดข้อมูลเริ่มส่งผลต่อความเร็ว แนะนำปรึกษาการแยก Blob หรือย้ายไป Supabase</div></div>
          </div>
        );
        if (total >= 300) return (
          <div className="capacity-banner warn">
            <div className="capacity-banner-icon">⚠️</div>
            <div><div className="capacity-banner-title">นักเรียน {total} คน — เริ่มเข้าใกล้ 500 คน</div>
            <div className="capacity-banner-body">ระบบยังทำงานได้ดี แต่ควรเริ่มวางแผน optimize ก่อนถึง 500 คน</div></div>
          </div>
        );
        return null;
      })()}

      {/* ── KPI row ── */}
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="stat-card stat-blue">
          <div className="label">Active Students</div>
          <div className="value">{stuByStatus["Active"] || 0}</div>
          <div className="sub">of {students.length} total</div>
        </div>
        <div className="stat-card stat-violet" style={{ "--accent": "#8B5CF6" }}>
          <div className="label">Applications (Total)</div>
          <div className="value">{appsTotal}</div>
          <div className="sub">{applications.filter(a => a.status === "converted").length} enrolled</div>
        </div>
        <div className="stat-card stat-amber">
          <div className="label">Pending Approval</div>
          <div className="value">{pendingApproval}</div>
          <div className="sub">in approval queue</div>
        </div>
        <div className="stat-card stat-rose">
          <div className="label">Overdue Fees</div>
          <div className="value">{overdueFees}</div>
          <div className="sub">{fees.filter(f => f.status === "Pending").length} pending</div>
        </div>
      </div>

      {/* ── Row 1: Applications this month + Status breakdown ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>

        {/* Applications this month */}
        <div className="card">
          <div className="card-header" style={{ alignItems: "center" }}>
            <h3 style={{ flex: 1 }}>Applications</h3>
            <select
              value={`${selYear}-${selMonth}`}
              onChange={e => { const [y, m] = e.target.value.split("-"); setSelYear(Number(y)); setSelMonth(Number(m)); }}
              style={{ padding: "5px 10px", fontSize: 12, background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 7, color: "var(--text-primary)", fontFamily: "var(--font-body)" }}
            >
              {monthOpts.map(o => (
                <option key={o.label} value={`${o.year}-${o.month}`}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginBottom: 20 }}>
              <div style={{ fontSize: 48, fontWeight: 800, color: "var(--accent-blue)", lineHeight: 1 }}>{appsThisMonth.length}</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", paddingBottom: 6 }}>
                applications<br/>
                <span style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  {appsThisMonth.filter(a => a.status === "converted").length} enrolled · {appsThisMonth.filter(a => a.status === "rejected").length} rejected
                </span>
              </div>
            </div>
            {/* Mini bar by status */}
            {Object.entries(statusCounts).length === 0
              ? <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: "16px 0" }}>No applications this month</div>
              : Object.entries(STATUS_LABELS).filter(([k]) => statusCounts[k]).map(([k, { label, color }]) => (
                <div key={k} style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 3 }}>
                    <span style={{ color: "var(--text-secondary)" }}>{label}</span>
                    <span style={{ fontWeight: 600, color }}>{statusCounts[k] || 0}</span>
                  </div>
                  <div style={{ height: 6, background: "var(--bg-surface)", borderRadius: 10 }}>
                    <div style={{ height: "100%", width: `${pct(statusCounts[k] || 0, statusMax)}%`, background: color, borderRadius: 10, transition: "width 0.4s" }} />
                  </div>
                </div>
              ))
            }
          </div>
        </div>

        {/* Top Programs */}
        <div className="card">
          <div className="card-header"><h3>Top Programs by Applications</h3></div>
          <div className="card-body">
            {topPrograms.length === 0
              ? <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: "24px 0" }}>No application data yet</div>
              : topPrograms.map(([name, count], i) => (
                <div key={name} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span style={{ color: "var(--text-primary)", fontWeight: i === 0 ? 600 : 400, display: "flex", alignItems: "center", gap: 6 }}>
                      {i === 0 && <span style={{ fontSize: 10, background: "rgba(245,158,11,0.15)", color: "#D97706", padding: "1px 6px", borderRadius: 6, fontWeight: 700 }}>TOP</span>}
                      {name}
                    </span>
                    <span style={{ fontWeight: 700, color: "var(--accent-blue)" }}>{count}</span>
                  </div>
                  <div style={{ height: 7, background: "var(--bg-surface)", borderRadius: 10 }}>
                    <div style={{ height: "100%", width: `${pct(count, topProgMax)}%`, background: i === 0 ? "linear-gradient(90deg,#3B82F6,#6366F1)" : "var(--border)", borderRadius: 10, transition: "width 0.4s" }} />
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      {/* ── Row 2: Student status + Top Agencies ── */}
      <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 16, marginBottom: 16 }}>

        {/* Student status donut-style */}
        <div className="card">
          <div className="card-header"><h3>Student Status</h3></div>
          <div className="card-body">
            {[
              { key: "Active", color: "#10B981", label: "Active" },
              { key: "Pending", color: "#F59E0B", label: "Pending" },
              { key: "Graduated", color: "#3B82F6", label: "Graduated" },
              { key: "Graduation Requested", color: "#8B5CF6", label: "Grad Requested" },
              { key: "Withdrawn", color: "#F43F5E", label: "Withdrawn" },
            ].map(({ key, color, label }) => {
              const cnt = stuByStatus[key] || 0;
              const total = students.length || 1;
              return (
                <div key={key} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 13, color: "var(--text-secondary)" }}>{label}</span>
                  <span style={{ fontWeight: 700, fontSize: 14, color: cnt > 0 ? "var(--text-primary)" : "var(--text-muted)", minWidth: 28, textAlign: "right" }}>{cnt}</span>
                  <div style={{ width: 80, height: 6, background: "var(--bg-surface)", borderRadius: 10 }}>
                    <div style={{ height: "100%", width: `${pct(cnt, total)}%`, background: color, borderRadius: 10 }} />
                  </div>
                  <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 32, textAlign: "right" }}>{pct(cnt, total)}%</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Agencies */}
        <div className="card">
          <div className="card-header"><h3>Top Partners — Applications & Fee Collection</h3></div>
          <div className="card-body" style={{ padding: 0 }}>
            {agencyStats.length === 0
              ? <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: "32px 0" }}>No partner data yet</div>
              : <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "10px 16px", textAlign: "left", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Partner</th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Applications</th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Students</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Collected</th>
                      <th style={{ padding: "10px 16px 10px 8px", textAlign: "right", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agencyStats.map((ag, i) => (
                      <tr key={ag.name} style={{ borderBottom: "1px solid var(--border)", background: i % 2 === 0 ? "transparent" : "var(--bg-surface)" }}>
                        <td style={{ padding: "10px 16px", fontWeight: 600, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 7 }}>
                          {i === 0 && <span style={{ fontSize: 10, background: "rgba(245,158,11,0.15)", color: "#D97706", padding: "1px 6px", borderRadius: 6, fontWeight: 700 }}>🏆</span>}
                          {ag.name}
                        </td>
                        <td style={{ padding: "10px 12px", textAlign: "center" }}>
                          <span style={{ fontWeight: 700, color: "#6366F1" }}>{ag.apps}</span>
                        </td>
                        <td style={{ padding: "10px 12px", textAlign: "center", color: "var(--text-secondary)" }}>{ag.students}</td>
                        <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 600, color: "#10B981" }}>{fmtCur(ag.collected)}</td>
                        <td style={{ padding: "10px 16px 10px 8px", textAlign: "right" }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: ag.total > 0 && pct(ag.collected, ag.total) >= 80 ? "#10B981" : "var(--accent-amber)" }}>
                            {ag.total > 0 ? `${pct(ag.collected, ag.total)}%` : "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
            }
          </div>
        </div>
      </div>

    </div>
  );
}