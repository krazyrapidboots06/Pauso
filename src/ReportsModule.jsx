// ReportsModule.jsx — All reports extracted from App.jsx
// Includes: generateTranscript, TranscriptModule, ReportsHub, PartnerNetworkReport, ReportsPage
import { useState, useMemo } from "react";
import { formatCurrency, printPaymentSchedulePDF } from "./utils.js";
import { Icon, Badge } from "./components.jsx";
import { FeeReport, StudentPaymentReport } from "./FinanceModule.jsx";
import { LOGO_B64 } from "./logos.js";

const generateTranscript = (student, enrollment, data) => {
  // Find program: prefer enrollment.programId, fall back to first result's programId
  let effectiveProgramId = enrollment?.programId;
  let program = data.programs?.find(p => p.id === effectiveProgramId);
  if (!program) {
    const fallback = (data.results||[]).find(r => r.studentId === student.id && data.programs?.find(p => p.id === r.programId));
    if (fallback) { effectiveProgramId = fallback.programId; program = data.programs?.find(p => p.id === effectiveProgramId); }
  }
  const awardBody = data.awardBodies?.find(a => a.id === program?.awardBodyId);
  const agency = data.agencies?.find(a => a.id === student.agencyId);
  const results = (data.results||[]).filter(r => r.studentId === student.id && r.programId === effectiveProgramId);

  const today = new Date();
  const printDate = today.toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric" });

  // Build one row per result — directly driven by actual results, not programUnits
  const unitRows = results.filter(r => r.unitId).map((r, i) => {
    const u = (data.units||[]).find(x => x.id === r.unitId);
    const pu = (program?.programUnits||[]).find(p => p.unitId === r.unitId);
    const name   = u?.name || r.unitId;
    const level  = pu?.level || u?.level || "";
    const credit = pu?.credit || u?.credit || "";
    const score  = r.score ? `${r.score}%` : "";
    const grade  = r.grade || "";
    const bg     = i % 2 !== 0 ? "#F4F6FA" : "#FFFFFF";
    return `<tr style="background:${bg}">
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px">${name}</td>
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px;text-align:center">${level}</td>
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px;text-align:center">${credit}</td>
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px;text-align:center">${score}</td>
    </tr>`;
  }).join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Transcript — ${student.firstName} ${student.lastName}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#1a1a1a;padding:40px 50px 30px;max-width:760px;margin:0 auto;min-height:100vh;display:flex;flex-direction:column}
    @media print{
      body{padding:0;max-width:100%;min-height:auto}
      .no-print{display:none!important}
      @page{size:A4;margin:15mm 15mm 20mm}
    }
    .logo{text-align:center;margin-bottom:18px}
    .logo img{height:62px;object-fit:contain}
    .title{text-align:center;font-size:15px;font-weight:bold;letter-spacing:0.06em;margin-bottom:6px}
    .rule{border:none;border-top:1px solid #ccc;margin:0 0 24px}
    .name{text-align:center;font-size:30px;font-weight:bold;margin-bottom:6px}
    .sid{text-align:center;font-size:11px;color:#777;margin-bottom:14px}
    .program{text-align:center;font-size:15px;font-weight:bold;margin-bottom:3px}
    .ab{text-align:center;font-size:14px;color:#333;margin-bottom:22px}
    .intro{text-align:center;font-size:11px;color:#444;margin-bottom:14px}
    table{width:100%;border-collapse:collapse;margin-bottom:22px}
    thead tr{background:#1E2D5A}
    thead th{padding:8px 10px;font-size:11px;font-weight:bold;color:#fff;text-align:left}
    thead th.c{text-align:center}
    .date{text-align:center;font-size:11px;color:#444;margin-bottom:3px}
    .unofficial{text-align:center;font-size:10px;color:#666;margin-bottom:0}
    .rule2{border:none;border-top:1px solid #ccc;margin:28px 0 14px}
    .alt-site{font-size:10px;color:#555;margin-bottom:16px}
    .disclaimer{font-size:10px;color:#333;line-height:1.6}
    .disclaimer strong{font-weight:bold}
    .spacer{flex:1}
    .btn{display:inline-block;margin:0 5px 20px;padding:9px 22px;background:#1E2D5A;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;font-family:Arial}
    .actions{text-align:center;margin-bottom:24px}
  </style>
</head>
<body>
  <div class="no-print actions">
    <button class="btn" onclick="window.print()">🖨 Print / Save as PDF</button>
    <button class="btn" style="background:#555" onclick="window.close()">Close</button>
  </div>

  <div class="logo"><img src="data:image/png;base64,${LOGO_B64}" alt="ADVEX Management School"/></div>

  <div class="title">TRANSCRIPT OF RECORDS</div>
  <hr class="rule"/>

  <div class="name">${student.firstName} ${student.lastName}</div>
  <div class="sid">${student.id}</div>
  <div class="program">Program: ${program?.name||""}</div>
  <div class="ab">${awardBody?.name||"Award Body"} &nbsp;·&nbsp; <span style="font-weight:400;font-size:13px">${program?.framework||"SCQF"}</span></div>

  <div class="intro">This learner is recommended to be awarded credit for the following units:</div>

  <table>
    <thead><tr>
      <th>Unit Title</th>
      <th class="c" style="width:65px">Level</th>
      <th class="c" style="width:65px">Credit</th>
      <th class="c" style="width:55px">%</th>
    </tr></thead>
    <tbody>${unitRows}</tbody>
  </table>

  <div class="date">This transcript was printed on [${printDate}]</div>
  <div class="unofficial">This is an unofficial, system-generated record of the learner's results.</div>

  <div class="spacer"></div>

  <hr class="rule2"/>
  <div class="alt-site">Alternative Assessment Site : ${agency?.name||"Partner"}</div>
  <div class="disclaimer">
    <strong>Disclaimer:</strong> ADVEX provides an online learning platform but does not confer degrees or grant academic credit.
    The awarding and transfer of any credit are strictly at the discretion of the receiving educational institution (award body).
    ADVEX reserves the right to share your learning records with recognized institutions without prior notice.
  </div>
</body>
</html>`;

  const w = window.open("", "_blank", "width=850,height=1100");
  if (!w) { alert("Please allow pop-ups for this site to open the transcript."); return; }
  w.document.write(html);
  w.document.close();
};



/* ─────────────────────── STUDENTS ─────────────────────── */

/* ─────────────────────── FEES ─────────────────────── */
/* ─────────────────────── TRANSCRIPT MODULE ─────────────────────── */
const TranscriptModule = ({ data, onBack }) => {
  const [programFilter, setProgramFilter] = useState("All");
  const [agencyFilter, setAgencyFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [downloading, setDownloading] = useState(null); // studentId being downloaded

  // Derive rows — one row per student×program combination (from enrollments + results)
  const rows = useMemo(() => {
    const rowsMap = new Map();
    data.students.forEach(s => {
      // From enrollments
      const enrs = (s.enrollments && s.enrollments.length > 0)
        ? s.enrollments
        : [{ programId: s.programId, intake: s.intake, status: s.status||"Active" }];
      enrs.filter(e => e.programId).forEach(e => {
        const key = `${s.id}::${e.programId}`;
        if (!rowsMap.has(key)) rowsMap.set(key, { student: s, enrollment: e });
      });
      // Also cover programs referenced in results (catches results entered without matching enrollment)
      const resultProgramIds = [...new Set((data.results||[]).filter(r=>r.studentId===s.id&&r.programId).map(r=>r.programId))];
      resultProgramIds.forEach(programId => {
        const key = `${s.id}::${programId}`;
        if (!rowsMap.has(key)) rowsMap.set(key, { student: s, enrollment: { programId, intake: s.intake, status: s.status||"Active" } });
      });
    });
    return [...rowsMap.values()].map(({ student: s, enrollment: e }) => {
      const prog = data.programs?.find(p => p.id === e.programId);
      const agency = data.agencies?.find(a => a.id === s.agencyId);
      const results = (data.results||[]).filter(r => r.studentId === s.id && r.programId === e.programId);
      return { student: s, enrollment: e, prog, agency, results };
    });
  }, [data]);

  const filtered = useMemo(() => {
    let list = rows;
    if (programFilter !== "All") list = list.filter(r => r.enrollment.programId === programFilter);
    if (agencyFilter !== "All")  list = list.filter(r => r.student.agencyId === agencyFilter);
    if (statusFilter !== "All")  list = list.filter(r => r.student.status === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(r => `${r.student.firstName} ${r.student.lastName} ${r.student.id}`.toLowerCase().includes(q));
    }
    return list;
  }, [rows, programFilter, agencyFilter, statusFilter, search]);

  const handleDownload = (row) => {
    const key = row.student.id + row.enrollment.programId;
    setDownloading(key);
    try {
      generateTranscript(row.student, row.enrollment, data);
    } catch (e) {
      console.error("Transcript generation failed:", e);
    }
    setTimeout(() => setDownloading(null), 2000);
  };

  const handleDownloadAll = () => {
    filtered.forEach((row, i) => {
      setTimeout(() => generateTranscript(row.student, row.enrollment, data), i * 600);
    });
  };

  return (
    <div>
      <div className="page-header">
        {onBack && <button className="btn btn-ghost btn-sm" onClick={onBack} style={{marginBottom:8,fontSize:12}}>← Back to Reports</button>}
        <h1>Transcript Report</h1>
        <p>Filter students and download transcripts as PDF</p>
      </div>

      <div className="stat-grid" style={{marginBottom:20}}>
        <div className="stat-card stat-blue"><div className="label">Showing</div><div className="value">{filtered.length}</div><div className="sub">of {rows.length} enrollments</div></div>
        <div className="stat-card stat-emerald"><div className="label">Programs</div><div className="value">{new Set(filtered.map(r=>r.enrollment.programId)).size}</div></div>
        <div className="stat-card stat-violet"><div className="label">Partners</div><div className="value">{new Set(filtered.map(r=>r.student.agencyId).filter(Boolean)).size}</div></div>
        <div className="stat-card stat-amber"><div className="label">With Results</div><div className="value">{filtered.filter(r=>r.results.length>0).length}</div></div>
      </div>

      {/* Filters */}
      <div className="toolbar" style={{flexWrap:"wrap",gap:8,marginBottom:16}}>
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search student name or ID..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={programFilter} onChange={e=>setProgramFilter(e.target.value)}>
          <option value="All">All Programs</option>
          {(data.programs||[]).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="filter-select" value={agencyFilter} onChange={e=>setAgencyFilter(e.target.value)}>
          <option value="All">All Partners</option>
          {(data.agencies||[]).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {["Active","Pending","Graduated","Withdrawn"].map(s=><option key={s}>{s}</option>)}
        </select>
        <div style={{flex:1}}/>
        {filtered.length > 0 && (
          <button className="btn btn-primary" onClick={handleDownloadAll}>
            <Icon name="download" size={15}/>
            Download All ({filtered.length}) PDFs
          </button>
        )}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Program</th>
                <th>Intake</th>
                <th>Partner</th>
                <th>Status</th>
                <th>Results</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="empty-state">No students match your filters</td></tr>
              ) : filtered.map((row, i) => {
                const key = row.student.id + row.enrollment.programId;
                const isLoading = downloading === key;
                return (
                  <tr key={i}>
                    <td>
                      <div style={{fontWeight:500,color:"var(--text-primary)"}}>{row.student.firstName} {row.student.lastName}</div>
                      <div style={{fontSize:11,color:"var(--text-muted)"}}>{row.student.id}</div>
                    </td>
                    <td style={{fontSize:13,color:"var(--text-secondary)"}}>{row.prog?.name||"—"}</td>
                    <td style={{fontSize:12,color:"var(--text-muted)"}}>{row.enrollment.intake||"—"}</td>
                    <td style={{fontSize:12,color:"var(--text-secondary)"}}>{row.agency?.name||"—"}</td>
                    <td><Badge type={row.student.status.toLowerCase()}>{row.student.status}</Badge></td>
                    <td style={{textAlign:"center",fontSize:12}}>
                      {row.results.length > 0
                        ? <span style={{color:"var(--accent-emerald)",fontWeight:600}}>{row.results.length} unit{row.results.length!==1?"s":""}</span>
                        : <span style={{color:"var(--text-muted)"}}>—</span>}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={()=>handleDownload(row)}
                        disabled={isLoading}
                        style={{fontSize:11,minWidth:80}}
                      >
                        {isLoading ? "Saving..." : "⬇ PDF"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────── REPORTS HUB ─────────────────────── */
const ReportsHub = ({ onNavigate }) => {
  const reports = [
    {
      key: "feeReport",
      title: "Fee Report",
      desc: "Outstanding balances, payment status and next due dates per student. Filter by program, partner and status.",
      icon: "fees",
      color: "var(--accent-emerald)",
      bg: "var(--accent-emerald-soft)",
    },
    {
      key: "transcripts",
      title: "Transcript",
      desc: "Generate and download student transcripts as PDF. Filter by student, program or partner.",
      icon: "award",
      color: "var(--accent-blue)",
      bg: "var(--accent-blue-soft)",
    },
    {
      key: "partnerPayment",
      title: "Partner Payment Schedule",
      desc: "Print a full PDF report of all partner payment schedules — outstanding balances, due dates, and status.",
      icon: "agency",
      color: "var(--accent-amber)",
      bg: "var(--accent-amber-soft)",
    },
    {
      key: "studentPayment",
      title: "Student Payment Detail",
      desc: "Per-student payment breakdown by program — installments, paid/outstanding amounts, and due dates. Print individual PDF reports.",
      icon: "fees",
      color: "var(--accent-violet)",
      bg: "rgba(139,92,246,0.1)",
    },
    {
      key: "partnerNetwork",
      title: "Partner Network Report",
      desc: "Visual overview of partner hierarchy — Parent/Child relationships, assigned Partnership Staff, student count and commission per partner.",
      icon: "agency",
      color: "var(--accent-blue)",
      bg: "var(--accent-blue-soft)",
    },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>Reports</h1>
        <p>Select a report to view or download</p>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:20,marginTop:8}}>
        {reports.map(r => (
          <button
            key={r.key}
            onClick={() => onNavigate(r.key)}
            style={{
              background:"var(--bg-card)",
              border:"1px solid var(--border)",
              borderRadius:12,
              padding:"28px 24px",
              textAlign:"left",
              cursor:"pointer",
              transition:"border-color 0.15s, box-shadow 0.15s",
              display:"flex",
              flexDirection:"column",
              gap:12,
              fontFamily:"var(--font-body)",
            }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor=r.color;e.currentTarget.style.boxShadow=`0 4px 16px rgba(0,0,0,0.08)`;}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor="var(--border)";e.currentTarget.style.boxShadow="none";}}
          >
            <div style={{width:44,height:44,borderRadius:10,background:r.bg,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Icon name={r.icon} size={22} style={{color:r.color}}/>
            </div>
            <div>
              <div style={{fontSize:16,fontWeight:600,color:"var(--text-primary)",marginBottom:6}}>{r.title}</div>
              <div style={{fontSize:13,color:"var(--text-secondary)",lineHeight:1.6}}>{r.desc}</div>
            </div>
            <div style={{fontSize:12,color:r.color,fontWeight:500,marginTop:4}}>Open report →</div>
          </button>
        ))}
      </div>
    </div>
  );
};

// ─── Moodle Sync Module ────────────────────────────────────────────────────



// ── Partner Network Report with filters ──
const PartnerNetworkReport = ({ data, onBack }) => {
  const now = new Date();
  const [staffFilter, setStaffFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [programFilter, setProgramFilter] = useState("all");
  const [periodFrom, setPeriodFrom] = useState(now.toISOString().slice(0, 7));
  const [periodTo, setPeriodTo] = useState(now.toISOString().slice(0, 7));

  const agencies = data.agencies || [];
  const allStudents = data.students || [];
  const users = data.users || [];
  const allFees = data.fees || [];
  const programs = data.programs || [];
  const billingEntities = data.billingEntities || [];
  const psStaff = users.filter(u => u.role === "partnershipStaff");

  // Entity filter: scope students/fees through program → billingEntityId
  const students = useMemo(() => {
    if (entityFilter === "all") return allStudents;
    const progIds = new Set(programs.filter(p => p.billingEntityId === entityFilter).map(p => p.id));
    return allStudents.filter(s => {
      const enr = (s.enrollments || [])[0];
      return progIds.has(enr?.programId || s.programId);
    });
  }, [allStudents, programs, entityFilter]);

  const fees = useMemo(() => {
    if (entityFilter === "all") return allFees;
    const stuIds = new Set(students.map(s => s.id));
    return allFees.filter(f => stuIds.has(f.studentId));
  }, [allFees, students, entityFilter]);

  // Program filter: further scope students
  const scopedStudents = useMemo(() => {
    if (programFilter === "all") return students;
    return students.filter(s => {
      const enr = (s.enrollments || [])[0];
      return (enr?.programId || s.programId) === programFilter;
    });
  }, [students, programFilter]);

  const scopedFees = useMemo(() => {
    const stuIds = new Set(scopedStudents.map(s => s.id));
    return fees.filter(f => stuIds.has(f.studentId));
  }, [fees, scopedStudents]);

  // Staff filter
  const filteredAgencies = useMemo(() => {
    if (staffFilter === "all") return agencies;
    const staff = users.find(u => u.id === staffFilter);
    if (!staff) return agencies;
    const assigned = new Set(staff.assignedAgencyIds || []);
    return agencies.filter(a => assigned.has(a.id) || (a.parentId && assigned.has(a.parentId)));
  }, [agencies, staffFilter, users]);

  // Helpers
  const getRevenue = (agencyId) => {
    const stuIds = new Set(scopedStudents.filter(s => s.agencyId === agencyId).map(s => s.id));
    return scopedFees.filter(f => stuIds.has(f.studentId) && (f.paidDate || "") >= periodFrom && (f.paidDate || "").slice(0, 7) <= periodTo).reduce((s, f) => s + (f.paid || 0), 0);
  };
  const getAllTimeRevenue = (agencyId) => {
    const stuIds = new Set(scopedStudents.filter(s => s.agencyId === agencyId).map(s => s.id));
    return scopedFees.filter(f => stuIds.has(f.studentId)).reduce((s, f) => s + (f.paid || 0), 0);
  };
  const getStudentCount = (agencyId) => scopedStudents.filter(s => s.agencyId === agencyId).length;
  const getStaffForAgency = (agencyId) => psStaff.filter(u => (u.assignedAgencyIds || []).includes(agencyId));
  const getPrograms = (agencyId) => {
    const pids = [...new Set(scopedStudents.filter(s => s.agencyId === agencyId).map(s => { const e = (s.enrollments || [])[0]; return e?.programId || s.programId; }).filter(Boolean))];
    return pids.map(pid => programs.find(p => p.id === pid)).filter(Boolean);
  };

  // Build hierarchy
  const topLevel = [...filteredAgencies.filter(a => !a.parentId), ...filteredAgencies.filter(a => a.parentId && !filteredAgencies.find(p => p.id === a.parentId))].sort((a, b) => a.name.localeCompare(b.name));

  let totalStudents = 0, totalPeriodRev = 0, totalAllRev = 0;
  const rows = [];
  topLevel.forEach(parent => {
    const children = filteredAgencies.filter(a => a.parentId === parent.id).sort((a, b) => a.name.localeCompare(b.name));
    const pStu = getStudentCount(parent.id); const pRev = getRevenue(parent.id); const pAll = getAllTimeRevenue(parent.id);
    totalStudents += pStu; totalPeriodRev += pRev; totalAllRev += pAll;
    rows.push({ ...parent, isParent: true, hasChildren: children.length > 0, studentCount: pStu, periodRevenue: pRev, allTimeRevenue: pAll, staff: getStaffForAgency(parent.id), progs: getPrograms(parent.id) });
    children.forEach(c => {
      const cS = getStudentCount(c.id); const cR = getRevenue(c.id); const cA = getAllTimeRevenue(c.id);
      totalStudents += cS; totalPeriodRev += cR; totalAllRev += cA;
      rows.push({ ...c, isChild: true, studentCount: cS, periodRevenue: cR, allTimeRevenue: cA, staff: getStaffForAgency(c.id), progs: getPrograms(c.id) });
    });
  });

  const fmtMonth = (m) => new Date(m + "-01").toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const periodLabel = periodFrom === periodTo ? fmtMonth(periodFrom) : `${fmtMonth(periodFrom)} — ${fmtMonth(periodTo)}`;
  const staffName = staffFilter === "all" ? "All Staff" : (users.find(u => u.id === staffFilter)?.name || "—");
  const entityName = entityFilter === "all" ? "All Entities" : (billingEntities.find(e => e.id === entityFilter)?.name || "—");
  const progName = programFilter === "all" ? "All Programs" : (programs.find(p => p.id === programFilter)?.name || "—");

  // Print
  const printPDF = () => {
    const th = 'padding:6px 8px;text-align:left;border-bottom:2px solid #ccc;font-size:10px;color:#666;';
    const td = 'padding:6px 8px;border-bottom:1px solid #eee;';
    let html = `<table style="width:100%;border-collapse:collapse;font-size:11px;">
      <thead><tr style="background:#f0f4f8;"><th style="${th}">Partner</th><th style="${th}">Type</th><th style="${th}">Country</th><th style="${th}">Staff</th><th style="${th}">Programs</th><th style="${th}text-align:right;">Stu.</th><th style="${th}text-align:right;">Comm.</th><th style="${th}text-align:right;">${periodLabel}</th><th style="${th}text-align:right;">All-time</th><th style="${th}text-align:center;">Status</th></tr></thead><tbody>`;
    rows.forEach(r => {
      const bg = r.isChild ? "" : "background:#fafbfc;font-weight:600;";
      const ind = r.isChild ? "padding-left:24px;" : "";
      const pre = r.isChild ? "↳ " : r.hasChildren ? "▼ " : "● ";
      const type = r.isChild ? "Sub" : r.hasChildren ? "Parent" : "Indep.";
      const sn = r.staff.map(u => u.name || u.email).join(", ") || "—";
      const pr = r.progs.map(p => p.name).join(", ") || "—";
      const cm = r.commissionType === "fixed" ? `฿${r.commission}` : `${r.commission}%`;
      const sc = r.status === "Active" ? "#16a34a" : "#dc2626";
      html += `<tr style="${bg}"><td style="${td}${ind}">${pre}${r.name}</td><td style="${td}color:#999;font-size:10px;">${type}</td><td style="${td}">${r.country || "—"}</td><td style="${td}font-size:10px;">${sn}</td><td style="${td}font-size:10px;">${pr}</td><td style="${td}text-align:right;">${r.studentCount}</td><td style="${td}text-align:right;">${cm}</td><td style="${td}text-align:right;font-family:monospace;">฿${r.periodRevenue.toLocaleString()}</td><td style="${td}text-align:right;font-family:monospace;">฿${r.allTimeRevenue.toLocaleString()}</td><td style="${td}text-align:center;"><span style="color:${sc};font-size:10px;font-weight:600;">${r.status || "Active"}</span></td></tr>`;
    });
    html += `<tr style="font-weight:700;background:#f0f4f8;border-top:2px solid #333;"><td style="padding:8px;" colspan="5">TOTAL (${rows.length})</td><td style="padding:8px;text-align:right;">${totalStudents}</td><td></td><td style="padding:8px;text-align:right;font-family:monospace;">฿${totalPeriodRev.toLocaleString()}</td><td style="padding:8px;text-align:right;font-family:monospace;">฿${totalAllRev.toLocaleString()}</td><td></td></tr></tbody></table>`;
    const shown = staffFilter === "all" ? psStaff : psStaff.filter(u => u.id === staffFilter);
    if (shown.length > 0) {
      html += `<h3 style="font-size:13px;margin:20px 0 6px;">Staff Assignment</h3><table style="width:100%;border-collapse:collapse;font-size:11px;"><thead><tr style="background:#f0f4f8;"><th style="${th}">Staff</th><th style="${th}">Email</th><th style="${th}">Partners</th><th style="${th}text-align:right;">Students</th></tr></thead><tbody>`;
      shown.forEach(s => { const nm = (s.assignedAgencyIds||[]).map(id=>agencies.find(a=>a.id===id)?.name||id).join(", ")||"None"; const sc = scopedStudents.filter(st=>(s.assignedAgencyIds||[]).includes(st.agencyId)).length; html += `<tr><td style="${td}font-weight:500;">${s.name||"—"}</td><td style="${td}">${s.email}</td><td style="${td}font-size:10px;">${nm}</td><td style="${td}text-align:right;">${sc}</td></tr>`; });
      html += `</tbody></table>`;
    }
    const w = window.open("", "_blank", "width=1100,height=700");
    w.document.write(`<!DOCTYPE html><html><head><title>Partner Network Report</title><style>body{font-family:-apple-system,'Segoe UI',sans-serif;margin:30px;color:#1a1a1a;}h1{font-size:17px;margin:0 0 4px;}h2{font-size:12px;font-weight:400;color:#666;margin:0 0 12px;}.meta{font-size:10px;color:#888;margin-bottom:10px;}@media print{body{margin:15px;}}</style></head><body><h1>Partner Network Report — ADVEX Management School</h1><h2>Staff: ${staffName} | Entity: ${entityName} | Program: ${progName} | Period: ${periodLabel}</h2><div class="meta">Generated: ${new Date().toLocaleString()} | Partners: ${rows.length} | Students: ${totalStudents}</div>${html}<script>window.print();<\/script></body></html>`);
    w.document.close();
  };

  return (
    <div>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
        <button className="btn btn-sm btn-ghost" onClick={onBack}>← Back</button>
        <h2 style={{fontSize:16,fontWeight:600,margin:0}}>Partner Network Report</h2>
      </div>
      <div style={{display:"flex",gap:10,marginBottom:20,alignItems:"end",flexWrap:"wrap",padding:"12px 16px",background:"var(--bg-surface)",borderRadius:10,border:"1px solid var(--border)"}}>
        <div><div style={{fontSize:10,fontWeight:600,color:"var(--text-muted)",marginBottom:3}}>STAFF</div><select value={staffFilter} onChange={e=>setStaffFilter(e.target.value)} style={{padding:"6px 8px",border:"1px solid var(--border)",borderRadius:6,fontSize:12,minWidth:140}}><option value="all">All Staff</option>{psStaff.map(s=><option key={s.id} value={s.id}>{s.name||s.email}</option>)}</select></div>
        <div><div style={{fontSize:10,fontWeight:600,color:"var(--text-muted)",marginBottom:3}}>ENTITY</div><select value={entityFilter} onChange={e=>setEntityFilter(e.target.value)} style={{padding:"6px 8px",border:"1px solid var(--border)",borderRadius:6,fontSize:12,minWidth:140}}><option value="all">All Entities</option>{billingEntities.filter(e=>e.active!==false).map(e=><option key={e.id} value={e.id}>{e.name} ({e.currency})</option>)}</select></div>
        <div><div style={{fontSize:10,fontWeight:600,color:"var(--text-muted)",marginBottom:3}}>PROGRAM</div><select value={programFilter} onChange={e=>setProgramFilter(e.target.value)} style={{padding:"6px 8px",border:"1px solid var(--border)",borderRadius:6,fontSize:12,minWidth:160}}><option value="all">All Programs</option>{programs.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div><div style={{fontSize:10,fontWeight:600,color:"var(--text-muted)",marginBottom:3}}>FROM</div><input type="month" value={periodFrom} onChange={e=>{setPeriodFrom(e.target.value);if(e.target.value>periodTo)setPeriodTo(e.target.value);}} style={{padding:"6px 8px",border:"1px solid var(--border)",borderRadius:6,fontSize:12}} /></div>
        <div><div style={{fontSize:10,fontWeight:600,color:"var(--text-muted)",marginBottom:3}}>TO</div><input type="month" value={periodTo} onChange={e=>{setPeriodTo(e.target.value);if(e.target.value<periodFrom)setPeriodFrom(e.target.value);}} style={{padding:"6px 8px",border:"1px solid var(--border)",borderRadius:6,fontSize:12}} /></div>
        <div style={{flex:1}} />
        <button className="btn btn-primary" onClick={printPDF} style={{whiteSpace:"nowrap"}}>🖨 Print / PDF</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:20}}>
        <div className="stat-card stat-blue"><div className="label">Partners</div><div className="value">{rows.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Students</div><div className="value">{totalStudents}</div></div>
        <div className="stat-card stat-amber"><div className="label">{periodLabel}</div><div className="value">{formatCurrency(totalPeriodRev)}</div></div>
        <div className="stat-card" style={{background:"rgba(139,92,246,0.08)"}}><div className="label" style={{color:"#7c3aed"}}>All-time</div><div className="value" style={{color:"#7c3aed"}}>{formatCurrency(totalAllRev)}</div></div>
      </div>
      <div className="table-wrap"><table><thead><tr><th>Partner</th><th>Type</th><th>Country</th><th>Staff</th><th>Programs</th><th className="text-right">Students</th><th className="text-right">Comm.</th><th className="text-right">{periodLabel}</th><th className="text-right">All-time</th><th>Status</th></tr></thead><tbody>
        {rows.length===0&&<tr><td colSpan={10} style={{textAlign:"center",padding:30,color:"var(--text-muted)"}}>No partners match filters</td></tr>}
        {rows.map(r=>(<tr key={r.id} style={{background:r.isChild?undefined:"var(--bg-surface)",fontWeight:r.isChild?400:600}}><td style={{paddingLeft:r.isChild?32:undefined}}>{r.isChild?"↳ ":r.hasChildren?"▼ ":"● "}{r.name}</td><td style={{fontSize:11,color:"var(--text-muted)"}}>{r.isChild?"Sub":r.hasChildren?"Parent":"Indep."}</td><td>{r.country||"—"}</td><td style={{fontSize:11}}>{r.staff.map(u=>u.name||u.email).join(", ")||"—"}</td><td style={{fontSize:11,maxWidth:150,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={r.progs.map(p=>p.name).join(", ")}>{r.progs.length>0?r.progs.map(p=>p.name).join(", "):"—"}</td><td className="text-right">{r.studentCount}</td><td className="text-right">{r.commissionType==="fixed"?`฿${r.commission}`:`${r.commission}%`}</td><td className="text-right" style={{fontFamily:"monospace",color:r.periodRevenue>0?"var(--accent-emerald)":"var(--text-muted)"}}>{formatCurrency(r.periodRevenue)}</td><td className="text-right" style={{fontFamily:"monospace"}}>{formatCurrency(r.allTimeRevenue)}</td><td><span style={{fontSize:11,fontWeight:600,color:r.status==="Active"?"var(--accent-emerald)":"var(--accent-rose)"}}>{r.status||"Active"}</span></td></tr>))}
        {rows.length>0&&<tr style={{fontWeight:700,background:"var(--bg-surface)",borderTop:"2px solid var(--border)"}}><td colSpan={5}>TOTAL</td><td className="text-right">{totalStudents}</td><td></td><td className="text-right" style={{fontFamily:"monospace"}}>{formatCurrency(totalPeriodRev)}</td><td className="text-right" style={{fontFamily:"monospace"}}>{formatCurrency(totalAllRev)}</td><td></td></tr>}
      </tbody></table></div>
      {psStaff.length>0&&<div style={{marginTop:24}}><div style={{fontSize:14,fontWeight:600,marginBottom:12}}>Partnership Staff Assignment</div><div className="table-wrap"><table><thead><tr><th>Staff</th><th>Email</th><th>Assigned Partners</th><th className="text-right">Students</th></tr></thead><tbody>
        {(staffFilter==="all"?psStaff:psStaff.filter(s=>s.id===staffFilter)).map(s=>(<tr key={s.id}><td style={{fontWeight:500}}>{s.name||"—"}</td><td>{s.email}</td><td style={{fontSize:11}}>{(s.assignedAgencyIds||[]).map(id=>agencies.find(a=>a.id===id)?.name||id).join(", ")||"None"}</td><td className="text-right">{scopedStudents.filter(st=>(s.assignedAgencyIds||[]).includes(st.agencyId)).length}</td></tr>))}
      </tbody></table></div></div>}
    </div>
  );
};

const ReportsPage = ({ data, user = {} }) => {
  const [subPage, setSubPage] = useState(null);
  const goBack = () => setSubPage(null);
  // Build allowed agency IDs for partnershipStaff
  const isPS = user.role === "partnershipStaff";
  const assignedIds = isPS && (user.assignedAgencyIds||[]).length > 0 ? new Set(user.assignedAgencyIds) : null;
  // Scope data: filter students to assigned agencies only (+ their sub-partners)
  const scopedAgencies = assignedIds ? data.agencies.filter(a => assignedIds.has(a.id) || (a.parentId && assignedIds.has(a.parentId))) : data.agencies;
  const scopedAgencyIds = new Set(scopedAgencies.map(a=>a.id));
  const scopedData = assignedIds ? { ...data, students: data.students.filter(s => scopedAgencyIds.has(s.agencyId)), agencies: scopedAgencies } : data;
  const goBackFn = goBack;
  if (subPage === "feeReport")   return <FeeReport data={scopedData} onBack={goBackFn} />;
  if (subPage === "transcripts") return <TranscriptModule data={scopedData} onBack={goBackFn} />;
  if (subPage === "partnerPayment") {
    const rows = scopedAgencies.map(agency => {
      const studs = scopedData.students.filter(s => s.agencyId === agency.id);
      const fees  = (scopedData.fees||[]).filter(f => studs.some(s => s.id === f.studentId));
      const upcoming = fees.filter(f => f.status !== "Paid").sort((a,b)=>(a.dueDate||"").localeCompare(b.dueDate||""));
      const totalOwed = fees.reduce((s,f)=>s+f.amount,0);
      const totalPaid = fees.reduce((s,f)=>s+f.paid,0);
      return { agency, studs, fees, upcoming, totalOwed, totalPaid, balance: totalOwed - totalPaid };
    });
    printPaymentSchedulePDF(rows, scopedData);
    goBack();
    return null;
  }
  if (subPage === "studentPayment") return <StudentPaymentReport data={scopedData} onBack={goBackFn} />;
  if (subPage === "partnerNetwork") return <PartnerNetworkReport data={scopedData} onBack={goBackFn} />;
  return <ReportsHub onNavigate={setSubPage} />;
};

export default ReportsPage;
export { PartnerNetworkReport, TranscriptModule };
