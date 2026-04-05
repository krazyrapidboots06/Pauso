/**
 * ADVEX SMS — Forms Management Module (Admin)
 * ────────────────────────────────────────────
 * Admin view for reviewing, approving, and managing form submissions.
 * Shows all submissions with filtering, status management, and detail view.
 *
 * Usage in App.jsx:
 *   <FormsModule data={data} setData={setData} user={user} saveData={saveData} />
 */

import { useState, useMemo, useCallback } from "react";
import { FORM_CONFIGS, FORM_STATUSES, FORM_CATEGORIES, getFormConfig } from "./formConfigs";
import DynamicForm from "./DynamicForm";

// ════════════════════════════════════════════════════════════════
// STYLES
// ════════════════════════════════════════════════════════════════
const S = {
  container: { padding: 0 },
  toolbar: {
    display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 16, padding: "0 4px",
  },
  filterBtn: (active) => ({
    padding: "5px 14px", fontSize: 12, fontWeight: active ? 600 : 400, border: "1px solid",
    borderColor: active ? "#3B82F6" : "#E2E8F0", borderRadius: 20, cursor: "pointer",
    background: active ? "rgba(59,130,246,0.08)" : "#fff", color: active ? "#3B82F6" : "#64748B",
    transition: "all 0.15s",
  }),
  searchBox: {
    padding: "6px 12px", fontSize: 13, border: "1px solid #E2E8F0", borderRadius: 8,
    outline: "none", minWidth: 180, background: "#fff",
  },
  table: { width: "100%", borderCollapse: "separate", borderSpacing: 0 },
  th: {
    textAlign: "left", padding: "8px 12px", fontSize: 11, fontWeight: 600, color: "#64748B",
    borderBottom: "1px solid #E2E8F0", background: "#F8FAFC", textTransform: "uppercase", letterSpacing: 0.5,
  },
  td: { padding: "10px 12px", fontSize: 13, borderBottom: "1px solid #F1F5F9", color: "#334155" },
  statusBadge: (status) => {
    const s = FORM_STATUSES[status] || FORM_STATUSES.new;
    return {
      display: "inline-block", padding: "2px 10px", fontSize: 11, fontWeight: 500, borderRadius: 12,
      color: s.color, background: s.bg,
    };
  },
  actionBtn: {
    padding: "4px 12px", fontSize: 11, fontWeight: 500, border: "1px solid #E2E8F0", borderRadius: 6,
    background: "#fff", color: "#3B82F6", cursor: "pointer", transition: "all 0.15s",
  },
  emptyState: {
    textAlign: "center", padding: "48px 24px", color: "#94A3B8",
  },
  // Detail view
  detailOverlay: {
    position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)",
    display: "flex", justifyContent: "center", alignItems: "flex-start", paddingTop: 40, zIndex: 9999,
    overflowY: "auto",
  },
  detailCard: {
    background: "#fff", borderRadius: 16, width: "100%", maxWidth: 640, padding: 24,
    margin: "0 16px 40px", boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
  },
  detailHeader: {
    display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20,
  },
  fieldRow: {
    display: "flex", gap: 8, padding: "6px 0", borderBottom: "1px solid #F1F5F9",
  },
  fieldLabel: { fontSize: 12, color: "#64748B", minWidth: 140, fontWeight: 500 },
  fieldValue: { fontSize: 13, color: "#1E293B", flex: 1 },
  // New form selector
  formSelector: {
    display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12, padding: 8,
  },
  formCard: {
    padding: "14px 16px", borderRadius: 12, border: "1px solid #E2E8F0", background: "#fff",
    cursor: "pointer", transition: "all 0.2s",
  },
};

// ════════════════════════════════════════════════════════════════
// DETAIL MODAL
// ════════════════════════════════════════════════════════════════
const SubmissionDetail = ({ submission, data, setData, saveData, user, onClose }) => {
  const [notes, setNotes] = useState(submission.adminNotes || "");
  const config = getFormConfig(submission.formId);

  const updateStatus = async (newStatus) => {
    const updated = { ...data };
    const idx = updated.formSubmissions.findIndex(s => s.id === submission.id);
    if (idx === -1) return;
    updated.formSubmissions[idx] = {
      ...updated.formSubmissions[idx],
      status: newStatus,
      reviewedBy: user?.email || "admin",
      reviewedAt: new Date().toISOString(),
      adminNotes: notes,
    };
    if (saveData) await saveData(updated);
    else setData(updated);
    onClose();
  };

  const convertToStudent = async () => {
    if (!confirm("Convert this application to a student record?")) return;
    const d = submission.data;
    const updated = { ...data };
    const newStudent = {
      id: `STU-${Date.now().toString(36).toUpperCase()}`,
      name: d.fullNameEn || d.fullName || d.contactName || "",
      nameTh: d.fullNameTh || "",
      email: d.email || "",
      phone: d.phone || "",
      dob: d.dob || "",
      gender: d.gender || "",
      nationality: d.nationality || "",
      passportNo: d.passportNo || "",
      address: d.address || "",
      programId: d.programId || "",
      status: "Pending",
      enrolledDate: new Date().toISOString().slice(0, 10),
      agencyId: d.agencyId || "",
      source: `Form: ${submission.id}`,
    };
    if (!updated.students) updated.students = [];
    updated.students.push(newStudent);
    // Update submission status
    const idx = updated.formSubmissions.findIndex(s => s.id === submission.id);
    if (idx !== -1) {
      updated.formSubmissions[idx] = {
        ...updated.formSubmissions[idx],
        status: "converted",
        reviewedBy: user?.email || "admin",
        reviewedAt: new Date().toISOString(),
        convertedStudentId: newStudent.id,
        adminNotes: notes,
      };
    }
    if (saveData) await saveData(updated);
    else setData(updated);
    onClose();
  };

  // Get all fields from config for nice labels
  const fieldLabels = {};
  if (config) {
    config.sections.forEach(sec => sec.fields.forEach(f => {
      fieldLabels[f.name] = f.labelTh || f.label;
    }));
  }

  return (
    <div style={S.detailOverlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={S.detailCard}>
        <div style={S.detailHeader}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#1E293B" }}>
              {config?.icon} {config?.titleTh || config?.title || submission.formTitle}
            </div>
            <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
              {submission.id} • {new Date(submission.submittedAt).toLocaleString("th-TH")}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={S.statusBadge(submission.status)}>{FORM_STATUSES[submission.status]?.labelTh || submission.status}</span>
            <button onClick={onClose} style={{ border: "none", background: "none", fontSize: 20, cursor: "pointer", color: "#94A3B8" }}>✕</button>
          </div>
        </div>

        {/* Submitted by */}
        <div style={{ padding: "8px 12px", background: "#F8FAFC", borderRadius: 8, marginBottom: 16, fontSize: 12, color: "#64748B" }}>
          ส่งโดย: <strong style={{ color: "#334155" }}>{submission.submittedBy?.name || "—"}</strong> ({submission.submittedBy?.email || "—"})
        </div>

        {/* Form data */}
        <div style={{ marginBottom: 20 }}>
          {Object.entries(submission.data || {}).map(([key, value]) => {
            if (!value && value !== 0 && value !== false) return null;
            // Resolve program/agency names
            let displayValue = String(value);
            if (key === "programId") {
              const prog = data.programs?.find(p => p.id === value);
              displayValue = prog ? `${prog.name} (${value})` : value;
            }
            if (key === "agencyId" && value) {
              const ag = data.agencies?.find(a => a.id === value);
              displayValue = ag ? `${ag.name} (${value})` : value;
            }
            if (key === "newProgramId" && value) {
              const prog = data.programs?.find(p => p.id === value);
              displayValue = prog ? `${prog.name} (${value})` : value;
            }
            if (typeof value === "boolean") displayValue = value ? "✓ Yes" : "✗ No";
            return (
              <div key={key} style={S.fieldRow}>
                <div style={S.fieldLabel}>{fieldLabels[key] || key}</div>
                <div style={S.fieldValue}>{displayValue}</div>
              </div>
            );
          })}
        </div>

        {/* Files */}
        {submission.files && Object.keys(submission.files).length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#334155", marginBottom: 8 }}>📎 ไฟล์แนบ</div>
            {Object.entries(submission.files).map(([key, file]) => (
              <div key={key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: "#F0F9FF", borderRadius: 6, marginBottom: 4, fontSize: 12 }}>
                <span style={{ color: "#3B82F6", fontWeight: 500 }}>{fieldLabels[key] || key}:</span>
                <span>{file.name}</span>
                <span style={{ color: "#94A3B8" }}>({(file.size / 1024).toFixed(0)} KB)</span>
                {file.data && (
                  <a
                    href={file.data}
                    download={file.name}
                    style={{ marginLeft: "auto", color: "#3B82F6", textDecoration: "none", fontWeight: 500 }}
                  >↓ Download</a>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Admin notes */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: "#64748B", marginBottom: 4, display: "block" }}>หมายเหตุ Admin</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={2}
            placeholder="บันทึกหมายเหตุ..."
            style={{ width: "100%", padding: "8px 12px", fontSize: 13, border: "1px solid #E2E8F0", borderRadius: 8, resize: "vertical", fontFamily: "inherit", boxSizing: "border-box" }}
          />
        </div>

        {/* Review info */}
        {submission.reviewedBy && (
          <div style={{ fontSize: 11, color: "#94A3B8", marginBottom: 12 }}>
            พิจารณาโดย: {submission.reviewedBy} • {submission.reviewedAt ? new Date(submission.reviewedAt).toLocaleString("th-TH") : ""}
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {submission.status === "new" && (
            <>
              <button onClick={() => updateStatus("reviewing")} style={{ ...S.actionBtn, borderColor: "#F59E0B", color: "#F59E0B" }}>📋 กำลังพิจารณา</button>
              <button onClick={() => updateStatus("approved")} style={{ ...S.actionBtn, borderColor: "#10B981", color: "#10B981" }}>✓ อนุมัติ</button>
              <button onClick={() => updateStatus("rejected")} style={{ ...S.actionBtn, borderColor: "#EF4444", color: "#EF4444" }}>✕ ไม่อนุมัติ</button>
            </>
          )}
          {submission.status === "reviewing" && (
            <>
              <button onClick={() => updateStatus("approved")} style={{ ...S.actionBtn, borderColor: "#10B981", color: "#10B981" }}>✓ อนุมัติ</button>
              <button onClick={() => updateStatus("rejected")} style={{ ...S.actionBtn, borderColor: "#EF4444", color: "#EF4444" }}>✕ ไม่อนุมัติ</button>
            </>
          )}
          {submission.status === "approved" && config?.convertTo === "student" && (
            <button onClick={convertToStudent} style={{ ...S.actionBtn, borderColor: "#8B5CF6", color: "#8B5CF6", fontWeight: 600 }}>🎓 → แปลงเป็นนักศึกษา</button>
          )}
          {["new", "reviewing", "approved"].includes(submission.status) && (
            <button onClick={() => updateStatus("completed")} style={{ ...S.actionBtn, borderColor: "#6B7280", color: "#6B7280" }}>✓ เสร็จสิ้น</button>
          )}
          {!["cancelled", "converted"].includes(submission.status) && (
            <button onClick={() => updateStatus("cancelled")} style={{ ...S.actionBtn, borderColor: "#9CA3AF", color: "#9CA3AF", marginLeft: "auto" }}>ยกเลิก</button>
          )}
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════
// MAIN MODULE
// ════════════════════════════════════════════════════════════════
const FormsModule = ({ data, setData, user, saveData, logoSrc }) => {
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterForm, setFilterForm] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newFormId, setNewFormId] = useState(null);

  const submissions = data?.formSubmissions || [];

  // Filtered submissions
  const filtered = useMemo(() => {
    return submissions.filter(s => {
      if (filterStatus !== "all" && s.status !== filterStatus) return false;
      if (filterForm !== "all" && s.formId !== filterForm) return false;
      if (filterCategory !== "all" && s.category !== filterCategory) return false;
      if (search) {
        const q = search.toLowerCase();
        const matchFields = Object.values(s.data || {}).some(v => String(v).toLowerCase().includes(q));
        const matchId = s.id?.toLowerCase().includes(q);
        const matchName = s.submittedBy?.name?.toLowerCase().includes(q);
        const matchEmail = s.submittedBy?.email?.toLowerCase().includes(q);
        if (!matchFields && !matchId && !matchName && !matchEmail) return false;
      }
      return true;
    });
  }, [submissions, filterStatus, filterForm, filterCategory, search]);

  // Stats
  const stats = useMemo(() => {
    const s = { total: submissions.length, new: 0, reviewing: 0, approved: 0, rejected: 0, completed: 0 };
    submissions.forEach(sub => { if (s[sub.status] !== undefined) s[sub.status]++; });
    return s;
  }, [submissions]);

  // Unique form types in submissions
  const usedFormTypes = useMemo(() => {
    const types = new Set(submissions.map(s => s.formId));
    return FORM_CONFIGS.filter(f => types.has(f.id));
  }, [submissions]);

  // If creating new form
  if (newFormId) {
    return (
      <DynamicForm
        formId={newFormId}
        data={data}
        setData={setData}
        user={user}
        saveData={saveData}
        onClose={() => setNewFormId(null)}
        logoSrc={logoSrc}
      />
    );
  }

  // Form selector overlay
  if (showNewForm) {
    const availableForms = FORM_CONFIGS.filter(f => {
      if (!f.requiresAuth) return true;
      if (!f.allowedRoles) return true;
      if (user?.role === "admin") return true;
      return f.allowedRoles.includes(user?.role);
    });
    const byCategory = {};
    availableForms.forEach(f => {
      if (!byCategory[f.category]) byCategory[f.category] = [];
      byCategory[f.category].push(f);
    });

    return (
      <div style={{ padding: 4 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#1E293B", margin: 0 }}>เลือกแบบฟอร์ม</h2>
          <button onClick={() => setShowNewForm(false)} style={S.actionBtn}>← กลับ</button>
        </div>
        {Object.entries(byCategory).map(([cat, forms]) => {
          const catInfo = FORM_CATEGORIES[cat];
          return (
            <div key={cat} style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: catInfo?.color || "#334155", marginBottom: 8 }}>
                {catInfo?.icon} {catInfo?.labelTh || cat}
              </div>
              <div style={S.formSelector}>
                {forms.map(f => (
                  <div
                    key={f.id}
                    style={S.formCard}
                    onClick={() => { setNewFormId(f.id); setShowNewForm(false); }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = "#3B82F6"; e.currentTarget.style.transform = "translateY(-1px)"; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = "#E2E8F0"; e.currentTarget.style.transform = "none"; }}
                  >
                    <div style={{ fontSize: 20, marginBottom: 4 }}>{f.icon}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#1E293B" }}>{f.titleTh || f.title}</div>
                    <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>{f.title}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={S.container}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#1E293B", margin: 0 }}>📋 Forms & Requests</h2>
          <div style={{ fontSize: 12, color: "#64748B", marginTop: 2 }}>
            {stats.total} total • <span style={{ color: "#3B82F6" }}>{stats.new} new</span> • <span style={{ color: "#F59E0B" }}>{stats.reviewing} reviewing</span>
          </div>
        </div>
        <button
          onClick={() => setShowNewForm(true)}
          style={{ ...S.actionBtn, background: "#3B82F6", color: "#fff", borderColor: "#3B82F6", padding: "8px 20px", fontSize: 13 }}
        >
          + สร้างคำร้องใหม่
        </button>
      </div>

      {/* Filters */}
      <div style={S.toolbar}>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="🔍 ค้นหา..."
          style={S.searchBox}
        />
        {/* Status filters */}
        <button onClick={() => setFilterStatus("all")} style={S.filterBtn(filterStatus === "all")}>All</button>
        <button onClick={() => setFilterStatus("new")} style={S.filterBtn(filterStatus === "new")}>🔵 New ({stats.new})</button>
        <button onClick={() => setFilterStatus("reviewing")} style={S.filterBtn(filterStatus === "reviewing")}>🟡 Reviewing ({stats.reviewing})</button>
        <button onClick={() => setFilterStatus("approved")} style={S.filterBtn(filterStatus === "approved")}>🟢 Approved ({stats.approved})</button>

        {/* Form type filter */}
        <select
          value={filterForm}
          onChange={e => setFilterForm(e.target.value)}
          style={{ ...S.searchBox, minWidth: 140 }}
        >
          <option value="all">ทุกฟอร์ม</option>
          {usedFormTypes.map(f => (
            <option key={f.id} value={f.id}>{f.icon} {f.titleTh || f.title}</option>
          ))}
        </select>

        {/* Category filter */}
        <select
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value)}
          style={{ ...S.searchBox, minWidth: 120 }}
        >
          <option value="all">ทุกหมวด</option>
          {Object.entries(FORM_CATEGORIES).map(([id, cat]) => (
            <option key={id} value={id}>{cat.icon} {cat.labelTh}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div style={S.emptyState}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>📭</div>
          <div style={{ fontSize: 15, fontWeight: 500 }}>ไม่มีคำร้อง</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>
            {search ? "ไม่พบผลลัพธ์ที่ตรงกับการค้นหา" : "ยังไม่มีคำร้องที่ส่งเข้ามา"}
          </div>
        </div>
      ) : (
        <div style={{ overflowX: "auto", borderRadius: 12, border: "1px solid #E2E8F0" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={{ ...S.th, borderTopLeftRadius: 12 }}>ID</th>
                <th style={S.th}>ฟอร์ม</th>
                <th style={S.th}>ชื่อผู้ส่ง</th>
                <th style={S.th}>วันที่</th>
                <th style={S.th}>สถานะ</th>
                <th style={{ ...S.th, borderTopRightRadius: 12 }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(sub => {
                const cfg = getFormConfig(sub.formId);
                return (
                  <tr key={sub.id} style={{ cursor: "pointer" }} onClick={() => setSelectedSubmission(sub)}
                    onMouseEnter={e => e.currentTarget.style.background = "#F8FAFC"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <td style={S.td}><span style={{ fontSize: 11, color: "#94A3B8", fontFamily: "monospace" }}>{sub.id}</span></td>
                    <td style={S.td}>
                      <span style={{ marginRight: 4 }}>{cfg?.icon || "📋"}</span>
                      <span style={{ fontSize: 12, fontWeight: 500 }}>{cfg?.titleTh || sub.formTitle || sub.formId}</span>
                    </td>
                    <td style={S.td}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{sub.submittedBy?.name || "—"}</div>
                      <div style={{ fontSize: 11, color: "#94A3B8" }}>{sub.submittedBy?.email || ""}</div>
                    </td>
                    <td style={S.td}>
                      <span style={{ fontSize: 12 }}>{new Date(sub.submittedAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })}</span>
                      <span style={{ fontSize: 11, color: "#94A3B8", marginLeft: 4 }}>{new Date(sub.submittedAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</span>
                    </td>
                    <td style={S.td}><span style={S.statusBadge(sub.status)}>{FORM_STATUSES[sub.status]?.labelTh || sub.status}</span></td>
                    <td style={S.td}><button style={S.actionBtn} onClick={e => { e.stopPropagation(); setSelectedSubmission(sub); }}>ดูรายละเอียด</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail modal */}
      {selectedSubmission && (
        <SubmissionDetail
          submission={selectedSubmission}
          data={data}
          setData={setData}
          saveData={saveData}
          user={user}
          onClose={() => setSelectedSubmission(null)}
        />
      )}
    </div>
  );
};

export default FormsModule;

/** Badge count for sidebar navigation — count of 'new' submissions */
export const getFormsBadgeCount = (data) => {
  return (data?.formSubmissions || []).filter(s => s.status === "new").length;
};
