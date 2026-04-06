// AwardBodyPortal.jsx — Student Records Portal for Award Body users
// Scope: Award Body sees ONLY students in programs where program.awardBodyId === user.awardBodyId
// Filter: by Program (within scope) + Result Date range
// Export: PDF (transcript per student + summary table) / CSV (1 row per student-unit)
import { useState, useMemo } from "react";
import { Icon } from "./components.jsx";
import { LOGO_BLUE } from "./logos.js";

export default function AwardBodyPortal({ data, user, effectiveUser }) {
  // Determine scoping award body
  // - If user role is awardBody → scope to user.awardBodyId
  // - If admin is previewing as awardBody → scope to effectiveUser.awardBodyId (if set)
  // - If admin viewing without scope → let them choose award body from dropdown
  const viewer = effectiveUser || user || {};
  const isAwardBodyRole = viewer.role === "awardBody" || (viewer.roles || []).includes("awardBody");
  const isAdminViewing = !isAwardBodyRole && (viewer.role === "admin" || (viewer.roles || []).includes("admin"));

  // For award body role: scope is locked to their awardBodyId
  // For admin: allow picking (or show all their own award body if set)
  const [adminSelectedAB, setAdminSelectedAB] = useState("");
  const scopedAwardBodyId = isAwardBodyRole
    ? (viewer.awardBodyId || "")
    : adminSelectedAB;

  // Filters
  const [programFilter, setProgramFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");

  // ───────── DATA SCOPING ─────────
  const allAwardBodies = data.awardBodies || [];
  const allPrograms = data.programs || [];
  const allStudents = data.students || [];
  const allResults = data.results || [];
  const allUnits = data.units || [];

  // Programs that belong to the scoped award body
  const scopedPrograms = useMemo(() => {
    if (!scopedAwardBodyId) return [];
    return allPrograms.filter(p => p.awardBodyId === scopedAwardBodyId);
  }, [allPrograms, scopedAwardBodyId]);

  const scopedProgramIds = useMemo(() => new Set(scopedPrograms.map(p => p.id)), [scopedPrograms]);

  // Students in scoped programs (exclude Withdrawn/Suspended/Pending — only Active + Graduated per requirements)
  const VISIBLE_STATUSES = new Set(["Active", "Graduated", "Graduation Requested", "On Leave"]);
  const scopedStudents = useMemo(() => {
    return allStudents.filter(s =>
      scopedProgramIds.has(s.programId) &&
      VISIBLE_STATUSES.has(s.status)
    );
  }, [allStudents, scopedProgramIds]);

  // Apply user-level filters (program dropdown + search)
  const filteredStudents = useMemo(() => {
    return scopedStudents.filter(s => {
      if (programFilter !== "all" && s.programId !== programFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = `${s.firstName} ${s.lastName} ${s.email} ${s.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedStudents, programFilter, search]);

  // Results scoped + date-filtered
  const inDateRange = (dateStr) => {
    if (!dateStr) return !dateFrom && !dateTo; // if no date on record, only include when no filter
    const d = dateStr.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const scopedResults = useMemo(() => {
    const studentIds = new Set(filteredStudents.map(s => s.id));
    return allResults.filter(r =>
      studentIds.has(r.studentId) &&
      scopedProgramIds.has(r.programId) &&
      inDateRange(r.date)
    );
  }, [allResults, filteredStudents, scopedProgramIds, dateFrom, dateTo]);

  // Lookups
  const programById = useMemo(() => Object.fromEntries(allPrograms.map(p => [p.id, p])), [allPrograms]);
  const unitById = useMemo(() => Object.fromEntries(allUnits.map(u => [u.id, u])), [allUnits]);
  const awardBodyById = useMemo(() => Object.fromEntries(allAwardBodies.map(a => [a.id, a])), [allAwardBodies]);

  const scopedAB = awardBodyById[scopedAwardBodyId];

  // Stats
  const stats = useMemo(() => {
    const studentsWithResults = new Set(scopedResults.map(r => r.studentId));
    return {
      programs: scopedPrograms.length,
      students: filteredStudents.length,
      studentsWithResults: studentsWithResults.size,
      results: scopedResults.length,
    };
  }, [scopedPrograms, filteredStudents, scopedResults]);

  // ───────── EXPORTS ─────────

  const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // Build per-student data bundle for reports
  const buildStudentBundle = (student) => {
    const program = programById[student.programId];
    const studentResults = scopedResults.filter(r => r.studentId === student.id);
    return { student, program, results: studentResults };
  };

  // ───── PDF: Transcript per student (1 file per student in 1 print window as multi-page) ─────
  const printTranscripts = () => {
    if (filteredStudents.length === 0) { alert("No students to export."); return; }
    const bundles = filteredStudents.map(buildStudentBundle);
    const today = new Date().toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" });
    const abName = scopedAB?.name || "Award Body";

    const pages = bundles.map(({ student, program, results }) => {
      const rows = results.length > 0 ? results.map(r => {
        const unit = unitById[r.unitId];
        return `<tr>
          <td>${escapeHtml(r.unitId)}</td>
          <td>${escapeHtml(unit?.name || "—")}</td>
          <td style="text-align:center"><strong>${escapeHtml(r.grade)}</strong></td>
          <td style="text-align:center">${escapeHtml(r.date || "—")}</td>
        </tr>`;
      }).join("") : `<tr><td colspan="4" style="text-align:center;color:#94A3B8;padding:20px">No results recorded in this period</td></tr>`;

      return `
      <div class="page">
        <div class="header">
          <img src="${LOGO_BLUE}" class="logo" alt="ADVEX"/>
          <div class="header-right">
            <div class="title">ACADEMIC TRANSCRIPT</div>
            <div class="sub">${escapeHtml(abName)}</div>
          </div>
        </div>

        <div class="student-box">
          <div class="row"><span class="label">Student ID:</span><span class="val">${escapeHtml(student.id)}</span></div>
          <div class="row"><span class="label">Full Name:</span><span class="val"><strong>${escapeHtml(student.firstName)} ${escapeHtml(student.lastName)}</strong></span></div>
          <div class="row"><span class="label">Date of Birth:</span><span class="val">${escapeHtml(student.dob || "—")}</span></div>
          <div class="row"><span class="label">Nationality:</span><span class="val">${escapeHtml(student.nationality || "—")}</span></div>
          <div class="row"><span class="label">Passport:</span><span class="val">${escapeHtml(student.passport || "—")}</span></div>
          <div class="row"><span class="label">Email:</span><span class="val">${escapeHtml(student.email || "—")}</span></div>
          <div class="row"><span class="label">Program:</span><span class="val"><strong>${escapeHtml(program?.name || "—")}</strong></span></div>
          <div class="row"><span class="label">Framework:</span><span class="val">${escapeHtml(program?.framework || "—")}</span></div>
          <div class="row"><span class="label">Intake:</span><span class="val">${escapeHtml(student.intake || "—")}</span></div>
          <div class="row"><span class="label">Status:</span><span class="val">${escapeHtml(student.status)}</span></div>
        </div>

        <div class="section-title">Academic Results</div>
        <table class="results">
          <thead><tr><th>Unit Code</th><th>Unit Name</th><th>Grade</th><th>Date</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>

        ${(student.documents || []).length > 0 ? `
          <div class="section-title">Submitted Documents</div>
          <ul class="docs">
            ${(student.documents || []).map(d => `<li>${escapeHtml(d.name || d.type || d.label || "Document")} ${d.uploadedAt ? `<span class="muted">(${escapeHtml(d.uploadedAt.slice(0,10))})</span>` : ""}</li>`).join("")}
          </ul>
        ` : ""}

        <div class="footer">
          <div>Issued by ${escapeHtml(abName)} via ADVEX Management School</div>
          <div>Generated: ${today}</div>
        </div>
      </div>`;
    }).join('<div class="page-break"></div>');

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Academic Transcripts</title><style>
      @page { margin: 15mm; size: A4; }
      * { box-sizing: border-box; }
      body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1E293B; font-size: 12px; margin: 0; padding: 0; }
      .page { padding: 10mm 0; page-break-inside: avoid; }
      .page-break { page-break-after: always; }
      .header { display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 3px solid #1E3A5F; padding-bottom: 12px; margin-bottom: 18px; }
      .logo { height: 50px; }
      .header-right { text-align: right; }
      .title { font-size: 18px; font-weight: 900; color: #1E3A5F; letter-spacing: 1px; }
      .sub { font-size: 12px; color: #64748B; margin-top: 2px; }
      .student-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 14px 18px; margin-bottom: 18px; }
      .row { display: flex; padding: 4px 0; font-size: 12px; }
      .label { width: 130px; color: #64748B; font-weight: 600; }
      .val { flex: 1; color: #1E293B; }
      .section-title { font-size: 13px; font-weight: 700; color: #1E3A5F; margin: 18px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #CBD5E1; }
      table.results { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
      table.results th { background: #1E3A5F; color: #fff; padding: 8px 10px; text-align: left; font-size: 11px; font-weight: 600; }
      table.results td { padding: 7px 10px; border-bottom: 1px solid #E2E8F0; font-size: 11px; }
      table.results tr:nth-child(even) td { background: #F8FAFC; }
      .docs { margin: 6px 0 12px 18px; padding: 0; font-size: 11px; }
      .docs li { margin: 3px 0; }
      .muted { color: #94A3B8; font-size: 10px; }
      .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; font-size: 10px; color: #64748B; }
    </style></head><body>
      ${pages}
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
    </body></html>`;

    const w = window.open("", "_blank");
    w.document.write(html);
    w.document.close();
  };

  // ───── PDF: Summary table (all students in one page) ─────
  const printSummary = () => {
    if (filteredStudents.length === 0) { alert("No students to export."); return; }
    const today = new Date().toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" });
    const abName = scopedAB?.name || "Award Body";
    const periodLabel = (dateFrom || dateTo) ? `${dateFrom || "start"} → ${dateTo || "today"}` : "All dates";
    const programLabel = programFilter === "all" ? "All programs" : (programById[programFilter]?.name || programFilter);

    // For each student, compute: total results, grade breakdown
    const rows = filteredStudents.map(s => {
      const rs = scopedResults.filter(r => r.studentId === s.id);
      const gradeCounts = {};
      rs.forEach(r => { gradeCounts[r.grade] = (gradeCounts[r.grade] || 0) + 1; });
      const gradeSummary = Object.entries(gradeCounts).map(([g,c]) => `${g}: ${c}`).join(", ") || "—";
      const program = programById[s.programId];
      return `<tr>
        <td>${escapeHtml(s.id)}</td>
        <td>${escapeHtml(s.firstName)} ${escapeHtml(s.lastName)}</td>
        <td>${escapeHtml(s.nationality || "—")}</td>
        <td>${escapeHtml(program?.name || "—")}</td>
        <td>${escapeHtml(s.intake || "—")}</td>
        <td style="text-align:center">${rs.length}</td>
        <td style="font-size:10px">${escapeHtml(gradeSummary)}</td>
        <td>${escapeHtml(s.status)}</td>
      </tr>`;
    }).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Student Records Summary</title><style>
      @page { margin: 12mm; size: A4 landscape; }
      body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1E293B; font-size: 11px; margin: 0; }
      .header { display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 3px solid #1E3A5F; padding-bottom: 10px; margin-bottom: 14px; }
      .logo { height: 44px; }
      .header-right { text-align: right; }
      .title { font-size: 16px; font-weight: 900; color: #1E3A5F; letter-spacing: 1px; }
      .sub { font-size: 11px; color: #64748B; margin-top: 2px; }
      .meta { background: #F1F5F9; padding: 8px 12px; border-radius: 4px; font-size: 11px; margin-bottom: 12px; display: flex; gap: 20px; flex-wrap: wrap; }
      .meta strong { color: #1E3A5F; }
      table { width: 100%; border-collapse: collapse; }
      th { background: #1E3A5F; color: #fff; padding: 7px 8px; text-align: left; font-size: 10px; font-weight: 600; }
      td { padding: 6px 8px; border-bottom: 1px solid #E2E8F0; font-size: 10px; }
      tr:nth-child(even) td { background: #F8FAFC; }
      .footer { margin-top: 16px; padding-top: 8px; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; font-size: 9px; color: #64748B; }
    </style></head><body>
      <div class="header">
        <img src="${LOGO_BLUE}" class="logo"/>
        <div class="header-right">
          <div class="title">STUDENT RECORDS SUMMARY</div>
          <div class="sub">${escapeHtml(abName)}</div>
        </div>
      </div>
      <div class="meta">
        <div><strong>Period:</strong> ${escapeHtml(periodLabel)}</div>
        <div><strong>Program:</strong> ${escapeHtml(programLabel)}</div>
        <div><strong>Students:</strong> ${filteredStudents.length}</div>
        <div><strong>Total Results:</strong> ${scopedResults.length}</div>
      </div>
      <table>
        <thead><tr><th>Student ID</th><th>Name</th><th>Nationality</th><th>Program</th><th>Intake</th><th># Results</th><th>Grade Breakdown</th><th>Status</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="footer">
        <div>Issued by ${escapeHtml(abName)} via ADVEX Management School</div>
        <div>Generated: ${today}</div>
      </div>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
    </body></html>`;

    const w = window.open("", "_blank");
    w.document.write(html);
    w.document.close();
  };

  // ───── CSV: 1 row per student-unit result ─────
  const exportCSV = () => {
    if (filteredStudents.length === 0) { alert("No students to export."); return; }

    const headers = [
      "Student ID","First Name","Last Name","Email","Date of Birth","Nationality","Passport",
      "Program ID","Program Name","Framework","Intake","Status","Enroll Date",
      "Unit ID","Unit Name","Grade","Result Date"
    ];

    const esc = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = [];
    filteredStudents.forEach(s => {
      const program = programById[s.programId];
      const studentResults = scopedResults.filter(r => r.studentId === s.id);
      if (studentResults.length === 0) {
        // Include student with no results as one row
        rows.push([
          s.id, s.firstName, s.lastName, s.email, s.dob, s.nationality, s.passport || "",
          s.programId, program?.name || "", program?.framework || "", s.intake, s.status, s.enrollDate || "",
          "", "", "", ""
        ]);
      } else {
        studentResults.forEach(r => {
          const unit = unitById[r.unitId];
          rows.push([
            s.id, s.firstName, s.lastName, s.email, s.dob, s.nationality, s.passport || "",
            s.programId, program?.name || "", program?.framework || "", s.intake, s.status, s.enrollDate || "",
            r.unitId, unit?.name || "", r.grade, r.date || ""
          ]);
        });
      }
    });

    const csv = [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const abSlug = (scopedAB?.name || "awardbody").replace(/[^a-z0-9]/gi, "_").toLowerCase();
    const dateSlug = new Date().toISOString().slice(0, 10);
    a.download = `${abSlug}_student_results_${dateSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ───────── NO SCOPE SELECTED (admin preview without awardBodyId) ─────────
  if (!scopedAwardBodyId) {
    return (
      <div style={{ padding: "24px 0" }}>
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: "40px 32px", textAlign: "center" }}>
          <div style={{ fontSize: 42, marginBottom: 12 }}>🏆</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>Award Body Student Records</div>
          {isAdminViewing ? (
            <>
              <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 18 }}>Select an Award Body to view their students and results</div>
              <select
                value={adminSelectedAB}
                onChange={e => setAdminSelectedAB(e.target.value)}
                style={{ padding: "10px 14px", fontSize: 13, borderRadius: 8, border: "1px solid var(--border)", minWidth: 280 }}
              >
                <option value="">— Select Award Body —</option>
                {allAwardBodies.map(ab => (
                  <option key={ab.id} value={ab.id}>{ab.name}</option>
                ))}
              </select>
            </>
          ) : (
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
              No award body is linked to your account. Please contact an administrator.
            </div>
          )}
        </div>
      </div>
    );
  }

  // ───────── MAIN UI ─────────
  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, rgba(30,58,95,0.04), rgba(59,130,246,0.04))", border: "1px solid var(--border)", borderRadius: 12, padding: "18px 22px", marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>Award Body Portal</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>{scopedAB?.name || "—"}</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>Student records and academic results for your programs</div>
          </div>
          {isAdminViewing && (
            <div>
              <select
                value={adminSelectedAB}
                onChange={e => setAdminSelectedAB(e.target.value)}
                style={{ padding: "8px 12px", fontSize: 12, borderRadius: 8, border: "1px solid var(--border)" }}
              >
                {allAwardBodies.map(ab => (
                  <option key={ab.id} value={ab.id}>{ab.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="stat-grid" style={{ marginBottom: 18 }}>
        <div className="stat-card stat-blue"><div className="label">Programs</div><div className="value">{stats.programs}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Students</div><div className="value">{stats.students}</div></div>
        <div className="stat-card stat-violet"><div className="label">With Results</div><div className="value">{stats.studentsWithResults}</div></div>
        <div className="stat-card stat-amber"><div className="label">Total Results</div><div className="value">{stats.results}</div></div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-body" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, alignItems: "end" }}>
          <div>
            <label style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, display: "block", marginBottom: 4 }}>Program</label>
            <select value={programFilter} onChange={e => setProgramFilter(e.target.value)} style={{ width: "100%", padding: "8px 10px", fontSize: 13, borderRadius: 6, border: "1px solid var(--border)" }}>
              <option value="all">All Programs ({scopedPrograms.length})</option>
              {scopedPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, display: "block", marginBottom: 4 }}>Result Date — From</label>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ width: "100%", padding: "8px 10px", fontSize: 13, borderRadius: 6, border: "1px solid var(--border)" }}/>
          </div>
          <div>
            <label style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, display: "block", marginBottom: 4 }}>Result Date — To</label>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ width: "100%", padding: "8px 10px", fontSize: 13, borderRadius: 6, border: "1px solid var(--border)" }}/>
          </div>
          <div>
            <label style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, display: "block", marginBottom: 4 }}>Search</label>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, email, ID..." style={{ width: "100%", padding: "8px 10px", fontSize: 13, borderRadius: 6, border: "1px solid var(--border)" }}/>
          </div>
          {(programFilter !== "all" || dateFrom || dateTo || search) && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setProgramFilter("all"); setDateFrom(""); setDateTo(""); setSearch(""); }} style={{ fontSize: 11 }}>
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Export buttons */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <button className="btn btn-primary" onClick={printTranscripts} disabled={filteredStudents.length === 0}>
          <Icon name="download" size={14}/> PDF — Transcripts ({filteredStudents.length})
        </button>
        <button className="btn" onClick={printSummary} disabled={filteredStudents.length === 0} style={{ background: "var(--accent-violet-soft)", color: "var(--accent-violet)" }}>
          <Icon name="download" size={14}/> PDF — Summary Table
        </button>
        <button className="btn" onClick={exportCSV} disabled={filteredStudents.length === 0} style={{ background: "var(--accent-emerald-soft)", color: "var(--accent-emerald)" }}>
          <Icon name="download" size={14}/> CSV — Results Export
        </button>
      </div>

      {/* Students table */}
      <div className="card">
        <div className="card-header"><h3>Students ({filteredStudents.length})</h3></div>
        <div className="card-body" style={{ padding: 0 }}>
          {filteredStudents.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-muted)", fontSize: 13 }}>
              {scopedStudents.length === 0
                ? "No students found in your programs."
                : "No students match the current filters."}
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Nationality</th>
                    <th>Program</th>
                    <th>Intake</th>
                    <th style={{ textAlign: "center" }}>Results</th>
                    <th>Documents</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map(s => {
                    const rs = scopedResults.filter(r => r.studentId === s.id);
                    const program = programById[s.programId];
                    const docCount = (s.documents || []).length;
                    return (
                      <tr key={s.id}>
                        <td style={{ fontFamily: "monospace", fontSize: 11, color: "var(--text-muted)" }}>{s.id}</td>
                        <td><strong>{s.firstName} {s.lastName}</strong><div style={{ fontSize: 11, color: "var(--text-muted)" }}>{s.email}</div></td>
                        <td>{s.nationality || "—"}</td>
                        <td>{program?.name || "—"}</td>
                        <td>{s.intake || "—"}</td>
                        <td style={{ textAlign: "center" }}>
                          <span style={{ display: "inline-block", minWidth: 24, padding: "2px 8px", borderRadius: 10, background: rs.length > 0 ? "var(--accent-emerald-soft)" : "var(--bg-surface)", color: rs.length > 0 ? "var(--accent-emerald)" : "var(--text-muted)", fontSize: 11, fontWeight: 700 }}>{rs.length}</span>
                        </td>
                        <td>{docCount > 0 ? <span style={{ fontSize: 11, color: "var(--accent-blue)" }}>📎 {docCount}</span> : <span style={{ fontSize: 11, color: "var(--text-muted)" }}>—</span>}</td>
                        <td><span className="badge badge-active">{s.status}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Privacy notice */}
      <div style={{ marginTop: 14, padding: "10px 14px", background: "rgba(59,130,246,0.05)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 6, fontSize: 11, color: "var(--text-muted)" }}>
        🔒 You are viewing records scoped to <strong>{scopedAB?.name}</strong> only. Students and results from other award bodies are not accessible.
      </div>
    </div>
  );
}
