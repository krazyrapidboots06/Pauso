// ApplicationsModule.jsx — Admin application review & management
// Extracted from App.jsx — self-contained module
import { useState } from "react";
import { genId, downloadDataUrl, openDataUrlInNewTab, findStudentByEmail } from "./utils.js";
import { Icon } from "./components.jsx";

// Forms sync goes through server-side Netlify Function

export default function ApplicationsModule({ data, setData, onEmail, onLog, embedded }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [step, setStep] = useState(1); // 1=review, 2=payment, 3=evidence
  const [fetching, setFetching] = useState(false);
  const [lastFetched, setLastFetched] = useState(null);

  // Step 1 state
  const [docChecklist, setDocChecklist] = useState({});
  const [reviewDecision, setReviewDecision] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  // Step 2 state
  const [feePlan, setFeePlan] = useState({ applicationFee: "", installments: [{ id: genId("INS"), amount: "", dueDate: "", note: "" }] });
  const addInstallment = () => setFeePlan(f => ({ ...f, installments: [...f.installments, { id: genId("INS"), amount: "", dueDate: "", note: "" }] }));
  const removeInstallment = (i) => setFeePlan(f => ({ ...f, installments: f.installments.filter((_,j) => j !== i) }));
  const updateInstallment = (i, field, val) => setFeePlan(f => ({ ...f, installments: f.installments.map((ins,j) => j===i ? {...ins,[field]:val} : ins) }));

  const apps = (data.applications || []);
  const filtered = apps.filter(a => {
    const q = search.toLowerCase();
    const mQ = !q || `${a.firstName} ${a.lastName} ${a.email} ${a.programName}`.toLowerCase().includes(q);
    const mS = filter === "all" || a.status === filter;
    return mQ && mS;
  });

  // Status config
  const STATUS_CONFIG = {
    new:               { label: "New",               badge: "pending",  color: "#F59E0B" },
    reviewing:         { label: "Reviewing",          badge: "partial",  color: "#8B5CF6" },
    accepted:          { label: "Accepted",           badge: "active",   color: "#10B981" },
    accepted_condition:{ label: "Accepted (Cond.)",   badge: "partial",  color: "#3B82F6" },
    under_review:      { label: "Under Review",       badge: "pending",  color: "#F59E0B" },
    rejected:          { label: "Rejected",           badge: "inactive", color: "#EF4444" },
    payment_scheduled: { label: "Payment Scheduled",  badge: "partial",  color: "#06B6D4" },
    converted:         { label: "Converted",          badge: "active",   color: "#10B981" },
  };

  const counts = {
    total: apps.length,
    new: apps.filter(a => a.status === "new").length,
    pending_review: apps.filter(a => ["reviewing","under_review"].includes(a.status)).length,
    accepted: apps.filter(a => ["accepted","accepted_condition","payment_scheduled"].includes(a.status)).length,
    converted: apps.filter(a => a.status === "converted").length,
  };

  // Open modal helpers
  const openApp = (app) => {
    setSelected(app);
    setStep(1);
    setDocChecklist(app.docChecklist || {});
    setReviewDecision(app.reviewDecision || "");
    setReviewComment(app.reviewComment || "");
    setFeePlan(app.feePlan || { applicationFee: "", installments: [{ id: genId("INS"), amount: "", dueDate: "", note: "" }] });
    setModal("app");
    if (app.status === "new") {
      setData(d => ({ ...d, applications: (d.applications||[]).map(a => a.id === app.id ? { ...a, status: "reviewing" } : a) }));
    }
  };

  const saveStep1 = () => {
    if (!reviewDecision) { alert("Please select a decision before saving."); return; }
    const statusMap = { accepted: "accepted", accepted_condition: "accepted_condition", under_review: "under_review", rejected: "rejected" };
    const newStatus = statusMap[reviewDecision] || "reviewing";
    setData(d => ({ ...d, applications: (d.applications||[]).map(a =>
      a.id === selected.id ? { ...a, status: newStatus, reviewDecision, reviewComment, docChecklist, reviewedAt: new Date().toISOString().slice(0,10) } : a
    )}));
    setSelected(s => ({ ...s, status: newStatus, reviewDecision, reviewComment, docChecklist }));
    if (onEmail && (reviewDecision === "rejected" || reviewDecision === "accepted" || reviewDecision === "accepted_condition")) {
      onEmail("status_changed", { ...selected, status: newStatus }, { reviewComment });
    }
    if (reviewDecision !== "rejected") setStep(2);
  };

  const saveStep2 = () => {
    const hasInstallments = feePlan.installments.some(i => Number(i.amount) > 0);
    const hasFees = Number(feePlan.applicationFee) > 0 || hasInstallments;
    if (!hasFees) { alert("Please enter at least one fee amount."); return; }
    setData(d => ({ ...d, applications: (d.applications||[]).map(a =>
      a.id === selected.id ? { ...a, feePlan, status: "payment_scheduled" } : a
    )}));
    setSelected(s => ({ ...s, feePlan, status: "payment_scheduled" }));
    setStep(3);
  };

  const uploadEvidence = (instId, file) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const updatedFeePlan = {
        ...selected.feePlan,
        installments: (selected.feePlan?.installments||[]).map(i =>
          i.id === instId ? { ...i, evidenceFile: file.name, evidenceData: ev.target.result, evidenceUploadedAt: new Date().toISOString() } : i
        ),
      };
      setData(d => ({ ...d, applications: (d.applications||[]).map(a =>
        a.id === selected.id ? { ...a, feePlan: updatedFeePlan } : a
      )}));
      setSelected(s => ({ ...s, feePlan: updatedFeePlan }));
      setFeePlan(updatedFeePlan);
    };
    reader.readAsDataURL(file);
  };

  const convertToStudent = () => {
    const app = selected;
    const prog = data.programs.find(p => p.id === app.programId || p.name === app.programName) || data.programs[0];
    const agency = app.agencyName ? data.agencies.find(a => a.name.toLowerCase().includes(app.agencyName.toLowerCase())) : null;
    const enrollId = genId("ENR");
    const now = new Date().toISOString().slice(0,10);
    const fp = app.feePlan || feePlan;
    const progName = prog?.name || "Program";

    // Check if email already belongs to an existing student
    const existing = app.email ? findStudentByEmail(data.students, app.email) : null;

    if (existing) {
      const addEnrollment = confirm(
        `This email (${app.email}) already belongs to ${existing.firstName} ${existing.lastName} (${existing.id}).\n\n` +
        `Would you like to add a new enrollment (${progName}) to this existing student instead of creating a new one?\n\n` +
        `Click OK to add enrollment, or Cancel to abort.`
      );
      if (!addEnrollment) return;

      const existingId = existing.id;
      const newEnrollment = { id: enrollId, programId: prog?.id || "", intake: app.intake || "", status: "Active", enrollDate: now };
      const newFees = [];
      if (Number(fp.applicationFee) > 0) {
        newFees.push({ id: genId("FEE"), studentId: existingId, enrollmentId: enrollId, programId: prog?.id||"", description: `Application Fee — ${progName}`, amount: Number(fp.applicationFee), paid: 0, dueDate: now, paidDate: null, status: "Pending", method: null, receipt: null });
      }
      (fp.installments||[]).forEach((inst,i) => {
        if (!Number(inst.amount)) return;
        const hasPaid = !!inst.evidenceFile;
        newFees.push({ id: genId("FEE"), studentId: existingId, enrollmentId: enrollId, programId: prog?.id||"", description: `Installment ${i+1} — ${progName}`, amount: Number(inst.amount), paid: hasPaid ? Number(inst.amount) : 0, dueDate: inst.dueDate||"", paidDate: hasPaid ? now : null, status: hasPaid ? "Paid" : "Pending", method: hasPaid ? "Evidence" : null, receipt: inst.evidenceFile || null });
      });

      setData(d => ({
        ...d,
        students: d.students.map(s => s.id === existingId
          ? { ...s, enrollments: [...(s.enrollments || []), newEnrollment] }
          : s
        ),
        fees: [...(d.fees||[]), ...newFees],
        applications: (d.applications||[]).map(a => a.id === app.id ? { ...a, status: "converted", convertedStudentId: existingId } : a),
      }));
      setModal(null);
      alert(`\u2713 New enrollment (${progName}) added to existing student: ${existing.firstName} ${existing.lastName} (${existingId}) \u00b7 ${newFees.length} fee record(s) added`);
      if (onEmail) onEmail("status_changed", { ...app, status: "converted" }, {});
      return;
    }

    // New student — no email conflict
    const studentId = genId("STU");

    const newStudent = {
      id: studentId,
      firstName: app.firstName, lastName: app.lastName,
      email: app.email, phone: app.phone || "",
      dob: app.dob || "", gender: app.gender || "",
      nationality: app.nationality || "", passportNumber: app.passport || "",
      address: app.address || "",
      enrollments: [{ id: enrollId, programId: prog?.id || "", intake: app.intake || "", status: "Active", enrollDate: now }],
      programId: prog?.id || "", intake: app.intake || "",
      status: "Active", agencyId: agency?.id || "",
      enrollDate: now, photo: null, documents: [],
      // Inherit any documents uploaded with the application so admins can
      // still view/download them from the student profile after conversion
      docs: app.docs ? { ...app.docs } : {},
      applicationRef: app.ref || app.id,
    };

    const newFees = [];
    if (Number(fp.applicationFee) > 0) {
      newFees.push({ id: genId("FEE"), studentId, enrollmentId: enrollId, programId: prog?.id||"", description: `Application Fee — ${progName}`, amount: Number(fp.applicationFee), paid: 0, dueDate: now, paidDate: null, status: "Pending", method: null, receipt: null });
    }
    (fp.installments||[]).forEach((inst,i) => {
      if (!Number(inst.amount)) return;
      const hasPaid = !!inst.evidenceFile;
      newFees.push({ id: genId("FEE"), studentId, enrollmentId: enrollId, programId: prog?.id||"", description: `Installment ${i+1} — ${progName}`, amount: Number(inst.amount), paid: hasPaid ? Number(inst.amount) : 0, dueDate: inst.dueDate||"", paidDate: hasPaid ? now : null, status: hasPaid ? "Paid" : "Pending", method: hasPaid ? "Evidence" : null, receipt: inst.evidenceFile || null });
    });

    setData(d => ({
      ...d,
      students: [...(d.students||[]), newStudent],
      fees: [...(d.fees||[]), ...newFees],
      applications: (d.applications||[]).map(a => a.id === app.id ? { ...a, status: "converted", convertedStudentId: newStudent.id } : a),
    }));
    setModal(null);
    alert(`✓ Student created: ${newStudent.firstName} ${newStudent.lastName} (${newStudent.id}) · ${newFees.length} fee record(s) added`);
    if (onEmail) onEmail("status_changed", { ...app, status: "converted" }, {});
  };

  const deleteApp = (id) => {
    const target = (data.applications||[]).find(a => a.id === id);
    const appName = target ? `${target.firstName||""} ${target.lastName||""} (${target.email||"—"})` : id;
    if (confirm("Delete this application permanently?\n\nNote: This will also prevent it from being re-imported from Netlify Forms on next sync.")) {
      setData(d => {
        const refToDismiss = target?.ref || target?.id || id;
        const dismissed = new Set(d.dismissedApplicationRefs || []);
        if (refToDismiss) dismissed.add(refToDismiss);
        return {
          ...d,
          applications: (d.applications||[]).filter(a => a.id !== id),
          dismissedApplicationRefs: Array.from(dismissed),
        };
      });
      if (onLog) onLog("Deleted application", `${appName} \u00b7 ${id}`);
      setModal(null);
    }
  };

  // Fetch from Netlify Forms (via server-side proxy)
  const fetchFromNetlify = async () => {
    setFetching(true);
    try {
      const res = await fetch("/.netlify/functions/forms");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Sync failed: ${res.status}`);
      }
      const { submissions = [], message } = await res.json();
      if (!submissions.length) {
        alert(message || "No form submissions found yet.");
        setFetching(false);
        return;
      }

      // Use functional setData to access FRESH state (avoid stale closure clobbering blob)
      let importedApps = [];
      let skippedDismissed = 0;
      setData(d => {
        const existingRefs = new Set((d.applications || []).map(a => a.ref));
        const dismissedRefs = new Set(d.dismissedApplicationRefs || []);
        const newApps = [];
        for (const sub of submissions) {
          const fd = sub.data || {};
          const ref = fd.ref || sub.id;
          if (existingRefs.has(ref)) continue;
          if (dismissedRefs.has(ref)) { skippedDismissed++; continue; }
          newApps.push({ id: ref, ref, status: "new", submittedAt: sub.created_at || new Date().toISOString(), firstName: fd.firstName||"", lastName: fd.lastName||"", email: fd.email||"", phone: fd.phone||"", dob: fd.dob||"", gender: fd.gender||"", nationality: fd.nationality||"", passport: fd.passport||"", address: fd.address||"", programId: fd.programId||"", programName: fd.programName||"", awardBodyId: fd.awardBodyId||"", awardBodyName: fd.awardBodyName||"", intake: fd.intake||"", agencyName: fd.agencyName||"", howHeard: fd.howHeard||"", docCount: fd.docCount||"0", docs: {} });
        }
        importedApps = newApps;
        if (newApps.length === 0) return d;
        return { ...d, applications: [...newApps, ...(d.applications || [])] };
      });

      setLastFetched(new Date());
      if (importedApps.length > 0) {
        const skipMsg = skippedDismissed > 0 ? `\n(Skipped ${skippedDismissed} previously dismissed)` : "";
        alert(`✓ Imported ${importedApps.length} new application(s)${skipMsg}`);
        if (onEmail) importedApps.forEach(app => onEmail("new_application", app));
      } else {
        const skipMsg = skippedDismissed > 0 ? ` (${skippedDismissed} dismissed, skipped)` : "";
        alert(`No new applications. All synced.${skipMsg}`);
      }
    } catch (e) { alert("Error: " + e.message); }
    setFetching(false);
  };

  // Delete ALL current applications + add their refs to dismissed list (prevents re-import)
  const deleteAllAndDismiss = () => {
    const count = (data.applications || []).length;
    if (count === 0) { alert("No applications to delete."); return; }
    if (!confirm(`Delete ALL ${count} application(s) and mark them as dismissed?\n\nThis cannot be undone. Dismissed refs will NOT be re-imported on next Sync from Netlify Forms.`)) return;
    setData(d => {
      const refsToDismiss = (d.applications || []).map(a => a.ref || a.id).filter(Boolean);
      const dismissed = new Set([...(d.dismissedApplicationRefs || []), ...refsToDismiss]);
      return {
        ...d,
        applications: [],
        dismissedApplicationRefs: Array.from(dismissed),
      };
    });
    setModal(null);
    alert(`✓ Deleted ${count} application(s) and added to dismissed list`);
  };

  // Clear dismissed refs — allows re-importing previously deleted applications
  const clearDismissedRefs = () => {
    const count = (data.dismissedApplicationRefs || []).length;
    if (count === 0) { alert("No dismissed applications to clear."); return; }
    if (confirm(`Clear ${count} dismissed application ref(s)?\n\nOn next Sync, previously-deleted applications may be re-imported from Netlify Forms.`)) {
      setData(d => ({ ...d, dismissedApplicationRefs: [] }));
      alert(`✓ Cleared ${count} dismissed ref(s)`);
    }
  };

  // Bulk-dismiss ALL current Netlify Forms submissions (useful after a reset to prevent test data re-import)
  const dismissAllFormSubmissions = async () => {
    if (!confirm("This will fetch all current Netlify Forms submissions and mark them as dismissed, so they will NEVER be imported on Sync.\n\nUse this after a data reset to prevent test submissions from coming back.\n\nContinue?")) return;
    setFetching(true);
    try {
      const res = await fetch("/.netlify/functions/forms");
      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      const { submissions = [] } = await res.json();
      const refs = submissions.map(sub => (sub.data?.ref) || sub.id).filter(Boolean);
      if (refs.length === 0) { alert("No submissions found in Netlify Forms."); setFetching(false); return; }
      setData(d => {
        const dismissed = new Set([...(d.dismissedApplicationRefs || []), ...refs]);
        return { ...d, dismissedApplicationRefs: Array.from(dismissed) };
      });
      alert(`✓ Dismissed ${refs.length} form submission(s). They will no longer appear on Sync.`);
    } catch (e) { alert("Error: " + e.message); }
    setFetching(false);
  };

  // PDF helpers
  const printAcceptanceLetter = (app) => {
    const ab = data.awardBodies?.find(a => a.id === app.awardBodyId);
    const unticked = Object.entries(app.docChecklist||{}).filter(([,v])=>!v).map(([k])=>k);
    const reqDocs = ab?.requiredDocs || [];
    const missingDocs = reqDocs.filter(d => unticked.includes(d.id) || !app.docChecklist?.[d.id]);
    const decisionText = { accepted: "Unconditionally Accepted", accepted_condition: "Accepted with Conditions", under_review: "Under Review — Conditional Offer" }[app.reviewDecision] || "Decision Pending";
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Acceptance Letter</title><style>
      body{font-family:Arial,sans-serif;margin:40px;color:#1E293B;font-size:13px}
      h1{color:#1E3A5F;font-size:20px;margin-bottom:4px}
      .logo{font-weight:900;font-size:22px;color:#1E3A5F;margin-bottom:20px}
      .section{margin:18px 0}
      .label{font-weight:700;font-size:11px;text-transform:uppercase;color:#64748B;letter-spacing:0.5px}
      .decision{padding:10px 16px;border-radius:6px;background:#EFF6FF;border:1px solid #BFDBFE;font-weight:700;font-size:15px;color:#1E40AF;margin:12px 0}
      .doc-missing{padding:6px 10px;margin:4px 0;background:#FEF9C3;border-left:3px solid #F59E0B;font-size:12px}
      .comment{background:#F8FAFC;border:1px solid #E2E8F0;padding:10px;border-radius:6px;font-size:12px;color:#475569}
      .footer{margin-top:40px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8}
      @media print{button{display:none}}
    </style></head><body>
      <div class="logo">ADVEX Management School</div>
      <h1>Application Decision Letter</h1>
      <p>Date: ${new Date().toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric"})}</p>
      <div class="section">
        <div class="label">Applicant</div>
        <p style="font-size:15px;font-weight:600;margin:4px 0">${app.firstName} ${app.lastName}</p>
        <p style="margin:2px 0">${app.email} ${app.phone ? "· " + app.phone : ""}</p>
      </div>
      <div class="section">
        <div class="label">Program Applied</div>
        <p style="font-weight:600;margin:4px 0">${app.programName || "—"}</p>
        <p style="margin:2px 0">Award Body: ${app.awardBodyName || "—"} · Intake: ${app.intake || "—"}</p>
      </div>
      <div class="section">
        <div class="label">Admission Decision</div>
        <div class="decision">${decisionText}</div>
        ${app.reviewComment ? `<div class="comment"><strong>Notes / Conditions:</strong><br>${app.reviewComment}</div>` : ""}
      </div>
      ${missingDocs.length > 0 ? `
      <div class="section">
        <div class="label">Required Documents (Outstanding)</div>
        <p style="font-size:12px;color:#64748B;margin-bottom:8px">Please send the following documents to <strong>admission@advex.ac.th</strong>:</p>
        ${missingDocs.map(d=>`<div class="doc-missing">⚠ ${d.label}${d.hint?" — "+d.hint:""}</div>`).join("")}
      </div>` : `<div class="section"><p style="color:#10B981;font-weight:600">✓ All required documents received.</p></div>`}
      <div class="footer">
        <p>Ref: ${app.ref||app.id} · ADVEX Management School · www.advex.ac.th · admission@advex.ac.th</p>
        <p>This letter is computer-generated and does not require a signature.</p>
      </div>
      <br><button onclick="window.print()">🖨 Print / Save PDF</button>
    </body></html>`;
    const w = window.open("","_blank"); w.document.write(html); w.document.close();
  };

  const printPaymentSchedule = (app) => {
    const fp = app.feePlan || feePlan;
    const total = Number(fp.applicationFee||0) + (fp.installments||[]).reduce((s,i)=>s+Number(i.amount||0),0);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payment Schedule</title><style>
      body{font-family:Arial,sans-serif;margin:40px;color:#1E293B;font-size:13px}
      h1{color:#1E3A5F;font-size:20px;margin-bottom:4px}
      .logo{font-weight:900;font-size:22px;color:#1E3A5F;margin-bottom:20px}
      table{width:100%;border-collapse:collapse;margin:16px 0}
      th{background:#F1F5F9;padding:8px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#64748B;border-bottom:2px solid #E2E8F0}
      td{padding:10px 12px;border-bottom:1px solid #F1F5F9;font-size:13px}
      .total-row td{font-weight:700;font-size:14px;border-top:2px solid #E2E8F0;background:#F8FAFC}
      .footer{margin-top:40px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8}
      @media print{button{display:none}}
    </style></head><body>
      <div class="logo">ADVEX Management School</div>
      <h1>Payment Schedule</h1>
      <p>Date: ${new Date().toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric"})}</p>
      <p><strong>${app.firstName} ${app.lastName}</strong> · ${app.programName||"—"} · Intake: ${app.intake||"—"}</p>
      <table>
        <thead><tr><th>#</th><th>Description</th><th>Due Date</th><th>Note</th><th style="text-align:right">Amount (THB)</th></tr></thead>
        <tbody>
          ${Number(fp.applicationFee||0) > 0 ? `<tr><td>—</td><td>Application Fee</td><td>Due immediately</td><td></td><td style="text-align:right;font-weight:600">฿${Number(fp.applicationFee).toLocaleString()}</td></tr>` : ""}
          ${(fp.installments||[]).filter(i=>Number(i.amount)).map((i,idx)=>`<tr><td>${idx+1}</td><td>Installment ${idx+1}</td><td>${i.dueDate||"—"}</td><td>${i.note||""}</td><td style="text-align:right;font-weight:600">฿${Number(i.amount).toLocaleString()}</td></tr>`).join("")}
          <tr class="total-row"><td colspan="4">Total</td><td style="text-align:right">฿${total.toLocaleString()}</td></tr>
        </tbody>
      </table>
      <p style="font-size:11px;color:#64748B">Please make payment by the due dates above. Upload payment evidence via your admission portal or send to <strong>admission@advex.ac.th</strong>.</p>
      <div class="footer"><p>Ref: ${app.ref||app.id} · ADVEX Management School · admission@advex.ac.th</p></div>
      <br><button onclick="window.print()">🖨 Print / Save PDF</button>
    </body></html>`;
    const w = window.open("","_blank"); w.document.write(html); w.document.close();
  };

  // Step badge colors
  const stepDone = (s) => ({ background:"#10B981",color:"#fff",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0 });
  const stepActive = (s) => ({ background:"#3B82F6",color:"#fff",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0 });
  const stepIdle = (s) => ({ background:"#E2E8F0",color:"#94A3B8",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0 });

  return (
    <div>
      <div className="page-header">
        <div style={{ display:"flex",alignItems:"flex-start",justifyContent:"space-between",flexWrap:"wrap",gap:12 }}>
          <div><h1>Student Applications</h1><p>Review applications via 3-step workflow</p></div>
          <div style={{ display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
            <div style={{ fontSize:12,color:"var(--text-muted)",background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:8,padding:"8px 12px" }}>
              Form URL: <strong style={{ color:"var(--accent-blue)" }}>sms.advex.ac.th</strong> → Apply for Admission
            </div>
            <button className="btn btn-primary" onClick={fetchFromNetlify} disabled={fetching} style={{ display:"flex",alignItems:"center",gap:6 }}>
              <Icon name="sync" size={15}/>{fetching ? "Syncing..." : "Sync from Netlify"}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={dismissAllFormSubmissions} disabled={fetching} title="Mark all Netlify Forms submissions as dismissed (use after reset)" style={{ fontSize:11 }}>
              🚫 Dismiss All
            </button>
            {apps.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={deleteAllAndDismiss} title="Delete all visible applications AND dismiss their refs (prevents re-import)" style={{ fontSize:11, color:"var(--accent-rose)" }}>
                🗑️ Delete All ({apps.length})
              </button>
            )}
            {(data.dismissedApplicationRefs || []).length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={clearDismissedRefs} title={`${(data.dismissedApplicationRefs||[]).length} refs currently dismissed — click to clear`} style={{ fontSize:11 }}>
                ♻️ Clear Dismissed ({(data.dismissedApplicationRefs||[]).length})
              </button>
            )}
          </div>
        </div>
        {lastFetched && <div style={{ fontSize:11,color:"var(--text-muted)",marginTop:6 }}>Last synced: {lastFetched.toLocaleTimeString()}</div>}
      </div>

      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total</div><div className="value">{counts.total}</div></div>
        <div className="stat-card stat-amber"><div className="label">New</div><div className="value">{counts.new}</div></div>
        <div className="stat-card stat-violet"><div className="label">Reviewing</div><div className="value">{counts.pending_review}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Converted</div><div className="value">{counts.converted}</div></div>
      </div>

      {apps.length === 0 && (
        <div style={{ background:"var(--bg-card)",border:"1px solid var(--border)",borderRadius:12,padding:"48px 32px",textAlign:"center" }}>
          <div style={{ fontSize:40,marginBottom:12 }}>📋</div>
          <div style={{ fontSize:16,fontWeight:600,color:"var(--text-primary)",marginBottom:8 }}>No applications yet</div>
          <button className="btn btn-primary" onClick={fetchFromNetlify} disabled={fetching}><Icon name="sync" size={15}/> Sync from Netlify Forms</button>
        </div>
      )}

      {apps.length > 0 && (
        <div className="card">
          <div className="card-header"><h3>Applications</h3></div>
          <div className="card-body" style={{ paddingBottom:0 }}>
            <div className="toolbar">
              <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search name or email…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
              <select className="filter-select" value={filter} onChange={e=>setFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="reviewing">Reviewing</option>
                <option value="under_review">Under Review</option>
                <option value="accepted">Accepted</option>
                <option value="accepted_condition">Accepted (Condition)</option>
                <option value="payment_scheduled">Payment Scheduled</option>
                <option value="rejected">Rejected</option>
                <option value="converted">Converted</option>
              </select>
            </div>
          </div>
          {!modal && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Applicant</th><th>Program</th><th>Intake</th><th>Submitted</th><th>Step</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="empty-state">No applications match your filter</td></tr>
                ) : filtered.map(app => {
                  const sc = STATUS_CONFIG[app.status] || STATUS_CONFIG.new;
                  const appStep = ["new","reviewing","under_review"].includes(app.status) ? 1 : ["accepted","accepted_condition","rejected"].includes(app.status) ? 2 : app.status === "payment_scheduled" ? 3 : app.status === "converted" ? "✓" : 1;
                  const hasEvidence = (app.feePlan?.installments||[]).some(i=>i.evidenceFile);
                  const appAB = data.awardBodies?.find(a => a.id === app.awardBodyId);
                  const appProg = data.programs?.find(p => p.id === app.programId);
                  const appReqDocs = (appProg?.requiredDocs?.length > 0 ? appProg.requiredDocs : appAB?.requiredDocs) || [];
                  const appUploadedIds = new Set(Object.keys(app.docs || {}));
                  const appMissingCount = appReqDocs.filter(d => !appUploadedIds.has(d.id)).length;
                  return (
                    <tr key={app.id}>
                      <td>
                        <div style={{ fontWeight:600,color:"var(--text-primary)" }}>{app.firstName} {app.lastName}</div>
                        <div style={{ fontSize:11,color:"var(--text-muted)" }}>{app.email}</div>
                        {appMissingCount > 0 && <div style={{ fontSize:10,fontWeight:600,color:"#F59E0B",marginTop:2 }}>⚠ {appMissingCount} doc{appMissingCount!==1?"s":""} missing</div>}
                      </td>
                      <td style={{ fontSize:12 }}>{app.programName||"—"}</td>
                      <td><span style={{ background:"var(--accent-blue-soft)",color:"var(--accent-blue)",fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:10 }}>{app.intake||"—"}</span></td>
                      <td style={{ fontSize:11,color:"var(--text-muted)" }}>{app.submittedAt ? new Date(app.submittedAt).toLocaleDateString() : "—"}</td>
                      <td>
                        <div style={{ display:"flex",alignItems:"center",gap:4 }}>
                          {app.status === "converted" ? <span style={{ fontSize:12,color:"#10B981",fontWeight:700 }}>✓ Done</span> : (
                            <>
                              <span style={{ fontSize:11,fontWeight:600,color:appStep===1?"#3B82F6":"#10B981" }}>Step {appStep}</span>
                              {hasEvidence && <span style={{ fontSize:10,background:"#ECFDF5",color:"#10B981",padding:"1px 6px",borderRadius:8,fontWeight:600 }}>Evidence ✓</span>}
                            </>
                          )}
                        </div>
                      </td>
                      <td><span style={{ background:`${sc.color}18`,color:sc.color,borderRadius:10,padding:"2px 10px",fontSize:11,fontWeight:600 }}>{sc.label}</span></td>
                      <td>
                        <div style={{ display:"flex",gap:4 }}>
                          <button className="btn btn-sm btn-primary" onClick={() => openApp(app)}>Open</button>
                          <button className="btn-icon" onClick={() => deleteApp(app.id)} style={{ color:"var(--accent-rose)" }} title="Delete"><Icon name="trash" size={14}/></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}


      {/* ── Application Panel (full page) ── */}
      {modal === "app" && selected && (() => {
        const app = selected;
        const ab = data.awardBodies?.find(a => a.id === app.awardBodyId);
        const appProgram = data.programs?.find(p => p.id === app.programId);
        const requiredDocs = (appProgram?.requiredDocs?.length > 0 ? appProgram.requiredDocs : ab?.requiredDocs) || [];
        const fp = app.feePlan || feePlan;
        const feeTotal = Number(fp.applicationFee||0) + (fp.installments||[]).reduce((s,i)=>s+Number(i.amount||0),0);
        const allEvidenceUploaded = (fp.installments||[]).filter(i=>Number(i.amount)>0).every(i=>i.evidenceFile);
        const hasAnyEvidence = (fp.installments||[]).some(i=>i.evidenceFile);
        const canConvert = app.status === "payment_scheduled" && hasAnyEvidence;

        const stepLabels = ["1. Document Review", "2. Payment Schedule", "3. Evidence & Enrol"];

        return (
          <div className="page-panel" style={{ display:"flex", flexDirection:"column" }}>
              {/* Header */}
              <div className="page-panel-header" style={{ flexShrink:0 }}>
                <button className="back-btn" onClick={() => setModal(null)}><Icon name="arrow-left" size={15}/>Back</button>
                <div style={{flex:1}}>
                  <h3 style={{ margin:0, fontSize:16 }}>{app.firstName} {app.lastName}</h3>
                </div>
                </div>

              {/* Step indicator */}
              <div style={{ display:"flex",alignItems:"center",gap:0,padding:"12px 20px",background:"var(--bg-surface)",borderBottom:"1px solid var(--border)",flexShrink:0 }}>
                {stepLabels.map((label,i) => {
                  const sn = i+1;
                  const isDone = step > sn || (sn===1 && ["accepted","accepted_condition","under_review","rejected","payment_scheduled","converted"].includes(app.status)) || (sn===2 && ["payment_scheduled","converted"].includes(app.status)) || app.status==="converted";
                  const isActive = step === sn;
                  return (
                    <div key={sn} style={{display:"contents"}}>
                      <div
                        style={{ display:"flex",alignItems:"center",gap:8,cursor:(isDone||isActive)?"pointer":"default",opacity:(!isDone&&!isActive)?0.4:1,padding:"4px 8px",borderRadius:8,background:isActive?"var(--accent-blue-soft)":"transparent" }}
                        onClick={() => { if (isDone || isActive) setStep(sn); }}
                      >
                        <div style={isDone ? stepDone(sn) : isActive ? stepActive(sn) : stepIdle(sn)}>{isDone ? "✓" : sn}</div>
                        <span style={{ fontSize:12,fontWeight:600,color:isActive?"var(--accent-blue)":isDone?"#10B981":"var(--text-muted)",whiteSpace:"nowrap" }}>{label}</span>
                      </div>
                      {i < 2 && <div style={{ flex:1,height:2,background:isDone?"#10B981":"var(--border)",margin:"0 4px",borderRadius:2 }}/>}
                    </div>
                  );
                })}
              </div>

              {/* Body */}
              <div className="modal-body" style={{ overflowY:"auto",flex:1 }}>

                {/* ── STEP 1: Document Review + Decision ── */}
                {step === 1 && (
                  <div>
                    {/* Personal Info */}
                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20 }}>
                      <div>
                        <div style={{ fontSize:11,fontWeight:700,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:8 }}>Personal Info</div>
                        {[["Name",`${app.firstName} ${app.lastName}`],["Email",app.email],["Phone",app.phone],["DOB",app.dob],["Gender",app.gender],["Nationality",app.nationality],["Passport",app.passport]].filter(([,v])=>v).map(([l,v])=>(
                          <div key={l} style={{ display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid var(--border)",fontSize:12 }}>
                            <span style={{ color:"var(--text-muted)" }}>{l}</span><span style={{ color:"var(--text-primary)",fontWeight:500 }}>{v}</span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <div style={{ fontSize:11,fontWeight:700,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:8 }}>Application Info</div>
                        {[["Agency",app.agencyName],["How Heard",app.howHeard],["Submitted",app.submittedAt?new Date(app.submittedAt).toLocaleDateString():"—"],["Ref",app.ref||app.id]].filter(([,v])=>v).map(([l,v])=>(
                          <div key={l} style={{ display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid var(--border)",fontSize:12 }}>
                            <span style={{ color:"var(--text-muted)" }}>{l}</span><span style={{ color:"var(--text-primary)",fontWeight:500 }}>{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Uploaded Documents (from applicant) */}
                    {(() => {
                      const docEntries = Object.entries(app.docs || {}).filter(([, f]) => f && (f.data || f.name));
                      if (docEntries.length === 0) return null;
                      const fmtSize = b => b > 1024*1024 ? (b/1024/1024).toFixed(1)+" MB" : Math.round((b||0)/1024)+" KB";
                      const labelFor = (docId) => {
                        const rd = requiredDocs.find(d => d.id === docId);
                        if (rd) return rd.label;
                        // Fallback labels for common non-award-body docs
                        const map = { id_card: "ID Card / Passport", photo: "Photo", transcript: "Transcript", cert: "Certificate" };
                        return map[docId] || docId.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
                      };
                      return (
                        <div style={{ marginBottom:20 }}>
                          <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10,display:"flex",alignItems:"center",gap:6 }}>
                            <Icon name="file" size={14}/> Uploaded Documents ({docEntries.length})
                            <span style={{ fontSize:11,color:"var(--text-muted)",fontWeight:400 }}>— files submitted by applicant</span>
                          </div>
                          {docEntries.map(([docId, f]) => (
                            <div key={docId} style={{
                              display:"flex",alignItems:"center",gap:10,padding:"10px 14px",
                              background:"rgba(16,185,129,0.06)",border:"1px solid rgba(16,185,129,0.25)",
                              borderRadius:8,marginBottom:6
                            }}>
                              <span style={{ fontSize:16,flexShrink:0 }}>📎</span>
                              <div style={{ flex:1,minWidth:0 }}>
                                <div style={{ fontSize:13,fontWeight:600,color:"var(--text-primary)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>
                                  {labelFor(docId)}
                                </div>
                                <div style={{ fontSize:11,color:"var(--text-muted)",marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>
                                  {f.name || "file"}{f.size ? ` · ${fmtSize(f.size)}` : ""}
                                  {f.uploadedAt ? ` · ${new Date(f.uploadedAt).toLocaleDateString("en-GB")}` : ""}
                                </div>
                              </div>
                              {f.data ? (
                                <>
                                  <button className="btn btn-sm btn-ghost" style={{ fontSize:11,flexShrink:0 }}
                                    onClick={() => openDataUrlInNewTab(f.data, f.name)}
                                    title="View in new tab">👁 View</button>
                                  <button className="btn btn-sm btn-primary" style={{ fontSize:11,flexShrink:0 }}
                                    onClick={() => downloadDataUrl(f.data, f.name || `${labelFor(docId)}.file`)}
                                    title="Download file">↓ Download</button>
                                </>
                              ) : (
                                <span style={{ fontSize:11,color:"var(--text-muted)",fontStyle:"italic" }}>No file data</span>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    {/* Not yet uploaded docs */}
                    {(() => {
                      const uploadedIds = new Set(Object.keys(app.docs || {}));
                      const notUploaded = requiredDocs.filter(d => !uploadedIds.has(d.id));
                      if (notUploaded.length === 0) return null;
                      return (
                        <div style={{ marginBottom:20 }}>
                          <div style={{ fontSize:12,fontWeight:700,color:"#F59E0B",marginBottom:10,display:"flex",alignItems:"center",gap:6 }}>
                            <Icon name="file" size={14}/> Not Yet Uploaded ({notUploaded.length})
                            <span style={{ fontSize:11,color:"var(--text-muted)",fontWeight:400 }}>— applicant has not submitted these documents</span>
                          </div>
                          {notUploaded.map(doc => (
                            <div key={doc.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 12px",borderRadius:8,border:"1px solid #FDE68A",background:"#FFFBEB",marginBottom:6 }}>
                              <span style={{ fontSize:14,flexShrink:0 }}>⚠</span>
                              <div style={{ flex:1 }}>
                                <div style={{ fontSize:13,fontWeight:600,color:"#92400E" }}>{doc.label}</div>
                                {doc.hint && <div style={{ fontSize:11,color:"#B45309" }}>{doc.hint}</div>}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    {/* Document Checklist */}
                    <div style={{ marginBottom:20 }}>
                      <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10,display:"flex",alignItems:"center",gap:6 }}>
                        <Icon name="file" size={14}/> Document Checklist
                        <span style={{ fontSize:11,color:"var(--text-muted)",fontWeight:400 }}>— tick each document you have verified ✓</span>
                      </div>
                      {requiredDocs.length === 0 ? (
                        <div style={{ fontSize:12,color:"var(--text-muted)",fontStyle:"italic" }}>No documents configured for this award body.</div>
                      ) : requiredDocs.map(doc => (
                        <div key={doc.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 12px",borderRadius:8,border:`1px solid ${docChecklist[doc.id]?"#10B981":"var(--border)"}`,background:docChecklist[doc.id]?"#ECFDF5":"var(--bg-surface)",marginBottom:6,cursor:"pointer" }}
                          onClick={() => setDocChecklist(c => ({ ...c, [doc.id]: !c[doc.id] }))}>
                          <div style={{ width:24,height:24,borderRadius:6,border:`2px solid ${docChecklist[doc.id]?"#10B981":"var(--border)"}`,background:docChecklist[doc.id]?"#10B981":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                            {docChecklist[doc.id] && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                          </div>
                          <div style={{ flex:1 }}>
                            <div style={{ fontSize:14,fontWeight:600,color:"var(--text-primary)" }}>{doc.label}{doc.required && <span style={{ color:"var(--accent-rose)",marginLeft:4 }}>*</span>}</div>
                            {doc.hint && <div style={{ fontSize:11,color:"var(--text-muted)" }}>{doc.hint}</div>}
                          </div>
                          <span style={{ fontSize:11,fontWeight:600,color:docChecklist[doc.id]?"#10B981":"var(--text-muted)" }}>{docChecklist[doc.id]?"✓ Verified":"Pending"}</span>
                        </div>
                      ))}
                    </div>

                    {/* Decision */}
                    <div style={{ marginBottom:16 }}>
                      <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10 }}>Admission Decision</div>
                      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12 }}>
                        {[
                          { key:"accepted",       label:"✓ Accept",           color:"#10B981", bg:"#ECFDF5", border:"#6EE7B7" },
                          { key:"accepted_condition", label:"◎ Accept with Condition", color:"#3B82F6", bg:"#EFF6FF", border:"#93C5FD" },
                          { key:"under_review",   label:"⏳ Under Review",    color:"#F59E0B", bg:"#FFFBEB", border:"#FCD34D" },
                          { key:"rejected",       label:"✕ Reject",           color:"#EF4444", bg:"#FEF2F2", border:"#FCA5A5" },
                        ].map(opt => (
                          <div key={opt.key} onClick={() => setReviewDecision(opt.key)}
                            style={{ padding:"14px 18px",borderRadius:10,border:`2px solid ${reviewDecision===opt.key?opt.border:"var(--border)"}`,background:reviewDecision===opt.key?opt.bg:"var(--bg-surface)",cursor:"pointer",display:"flex",alignItems:"center",gap:10 }}>
                            <div style={{ width:16,height:16,borderRadius:"50%",border:`2px solid ${reviewDecision===opt.key?opt.color:"var(--border)"}`,background:reviewDecision===opt.key?opt.color:"transparent",flexShrink:0 }}/>
                            <span style={{ fontSize:14,fontWeight:600,color:reviewDecision===opt.key?opt.color:"var(--text-primary)" }}>{opt.label}</span>
                          </div>
                        ))}
                      </div>
                      <label style={{ fontSize:12,fontWeight:600,color:"var(--text-secondary)",display:"block",marginBottom:4 }}>Comment / Conditions</label>
                      <textarea value={reviewComment} onChange={e=>setReviewComment(e.target.value)} placeholder="Notes, conditions, or reason for rejection…"
                        style={{ width:"100%",minHeight:90,padding:"10px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,fontFamily:"var(--font-body)",resize:"vertical",boxSizing:"border-box",color:"var(--text-primary)" }}/>
                    </div>
                  </div>
                )}

                {/* ── STEP 2: Payment Schedule ── */}
                {step === 2 && (
                  <div>
                    <div style={{ padding:"10px 14px",background:"var(--accent-blue-soft)",borderRadius:8,border:"1px solid rgba(59,130,246,0.2)",fontSize:13,color:"var(--accent-blue)",marginBottom:20 }}>
                      Decision: <strong>{{ accepted:"Accepted",accepted_condition:"Accepted with Conditions",under_review:"Under Review" }[app.reviewDecision]||app.reviewDecision}</strong>
                      {app.reviewComment && <span style={{ color:"var(--text-muted)",fontSize:12,marginLeft:8 }}>— {app.reviewComment}</span>}
                    </div>

                    {/* Application Fee */}
                    <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10 }}>Payment Plan</div>
                    <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:14,padding:"12px 16px",background:"var(--bg-surface)",borderRadius:10,border:"1px solid var(--border)" }}>
                      <div style={{ fontSize:12,fontWeight:600,color:"var(--text-secondary)",width:130,flexShrink:0 }}>Application Fee</div>
                      <input type="number" placeholder="0" value={feePlan.applicationFee}
                        onChange={e=>setFeePlan(f=>({...f,applicationFee:e.target.value}))}
                        style={{ width:140,padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                      <span style={{ fontSize:12,color:"var(--text-muted)" }}>THB — due immediately</span>
                    </div>

                    {/* Installments */}
                    <div style={{ fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8 }}>Installments</div>
                    {feePlan.installments.map((inst,i) => (
                      <div key={i} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:10,padding:"12px 14px",background:"var(--bg-surface)",borderRadius:10,border:"1px solid var(--border)" }}>
                        <span style={{ fontSize:12,color:"var(--text-muted)",width:26,textAlign:"center",flexShrink:0,fontWeight:600 }}>#{i+1}</span>
                        <input type="number" placeholder="Amount (THB)" value={inst.amount}
                          onChange={e=>updateInstallment(i,"amount",e.target.value)}
                          style={{ flex:1,padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                        <input type="date" value={inst.dueDate}
                          onChange={e=>updateInstallment(i,"dueDate",e.target.value)}
                          style={{ flex:"0 0 170px",padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                        <input type="text" placeholder="Note (optional)" value={inst.note||""}
                          onChange={e=>updateInstallment(i,"note",e.target.value)}
                          style={{ flex:1,padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                        {feePlan.installments.length > 1 && (
                          <button className="btn-icon" onClick={()=>removeInstallment(i)} style={{ color:"var(--accent-rose)",flexShrink:0 }}><Icon name="trash" size={14}/></button>
                        )}
                      </div>
                    ))}
                    <button className="btn btn-ghost" onClick={addInstallment} style={{ fontSize:12,marginBottom:16 }}>+ Add Installment</button>

                    {/* Total */}
                    {feeTotal > 0 && (
                      <div style={{ padding:"16px 20px",background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:10,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                        <span style={{ fontSize:13,fontWeight:600,color:"var(--accent-amber)" }}>ยอดรวมทั้งหมด</span>
                        <span style={{ fontSize:22,fontWeight:700,color:"var(--accent-amber)" }}>฿{feeTotal.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* ── STEP 3: Payment Evidence + Convert ── */}
                {step === 3 && (
                  <div>
                    <div style={{ padding:"10px 14px",background:"var(--bg-surface)",borderRadius:8,border:"1px solid var(--border)",fontSize:13,marginBottom:20 }}>
                      <strong>{app.programName}</strong> · Total: <strong style={{ color:"var(--accent-amber)" }}>฿{feeTotal.toLocaleString()}</strong>
                    </div>

                    <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:12 }}>Payment Evidence — Upload per Installment</div>

                    {Number(fp.applicationFee||0) > 0 && (
                      <div style={{ padding:"10px 14px",background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:8,marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                        <div>
                          <div style={{ fontSize:13,fontWeight:600 }}>Application Fee</div>
                          <div style={{ fontSize:12,color:"var(--text-muted)" }}>฿{Number(fp.applicationFee).toLocaleString()}</div>
                        </div>
                        <span style={{ fontSize:11,background:"#F1F5F9",color:"#64748B",padding:"2px 8px",borderRadius:8 }}>Paid on enrollment</span>
                      </div>
                    )}

                    {(fp.installments||[]).map((inst,i) => {
                      if (!Number(inst.amount)) return null;
                      const hasEvid = !!inst.evidenceFile;
                      return (
                        <div key={i} style={{ padding:"16px 18px",background:hasEvid?"#ECFDF5":"var(--bg-surface)",border:`2px solid ${hasEvid?"#6EE7B7":"var(--border)"}`,borderRadius:12,marginBottom:10 }}>
                          <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:hasEvid?6:10 }}>
                            <div>
                              <div style={{ fontSize:13,fontWeight:600,color:"var(--text-primary)" }}>Installment #{i+1}</div>
                              <div style={{ fontSize:12,color:"var(--text-muted)" }}>฿{Number(inst.amount).toLocaleString()} — Due: {inst.dueDate||"—"}{inst.note?` · ${inst.note}`:""}</div>
                            </div>
                            <span style={{ fontSize:11,fontWeight:700,padding:"2px 10px",borderRadius:10,background:hasEvid?"#D1FAE5":"#FEF9C3",color:hasEvid?"#065F46":"#92400E" }}>
                              {hasEvid ? "✓ Evidence Received" : "⏳ Awaiting Payment"}
                            </span>
                          </div>
                          {hasEvid ? (
                            <div style={{ display:"flex",alignItems:"center",gap:8,fontSize:12,color:"var(--text-secondary)",flexWrap:"wrap" }}>
                              <Icon name="file" size={12}/>
                              <span style={{ overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:220 }}>
                                📎 {inst.evidenceFile} · {inst.evidenceUploadedAt ? new Date(inst.evidenceUploadedAt).toLocaleDateString() : ""}
                              </span>
                              {inst.evidenceData && (
                                <>
                                  <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }}
                                    onClick={() => openDataUrlInNewTab(inst.evidenceData, inst.evidenceFile)}
                                    title="View in new tab">👁 View</button>
                                  <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }}
                                    onClick={() => downloadDataUrl(inst.evidenceData, inst.evidenceFile || `evidence-inst-${i+1}.file`)}
                                    title="Download file">↓ Download</button>
                                </>
                              )}
                              <button className="btn btn-sm btn-ghost" style={{ fontSize:11,color:"var(--accent-rose)",marginLeft:"auto" }}
                                onClick={() => {
                                  const updFP = { ...fp, installments: (fp.installments||[]).map((ii,j) => j===i ? { ...ii, evidenceFile:null,evidenceData:null,evidenceUploadedAt:null } : ii) };
                                  setData(d => ({ ...d, applications:(d.applications||[]).map(a=>a.id===app.id?{...a,feePlan:updFP}:a) }));
                                  setSelected(s => ({ ...s, feePlan: updFP }));
                                }}>Remove</button>
                            </div>
                          ) : (
                            <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                              <input type="file" accept="image/*,.pdf" id={`evid-${i}`} style={{ display:"none" }}
                                onChange={e => { const f = e.target.files?.[0]; if(f) uploadEvidence(inst.id||`inst-${i}`, f); }}/>
                              <label htmlFor={`evid-${i}`} className="btn btn-ghost" style={{ cursor:"pointer",fontSize:12 }}>📎 Upload Evidence</label>
                              <span style={{ fontSize:11,color:"var(--text-muted)" }}>Image or PDF</span>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {canConvert && (
                      <div style={{ marginTop:20,padding:"14px 16px",background:"#ECFDF5",border:"1px solid #6EE7B7",borderRadius:10,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                        <div>
                          <div style={{ fontSize:13,fontWeight:700,color:"#065F46" }}>Ready to Enrol</div>
                          <div style={{ fontSize:12,color:"#047857",marginTop:2 }}>Payment evidence received — click to create student record</div>
                        </div>
                        <button className="btn btn-primary" style={{ background:"#10B981",borderColor:"#10B981" }} onClick={convertToStudent}>✓ Convert to Student</button>
                      </div>
                    )}

                    {!canConvert && app.status === "payment_scheduled" && (
                      <div style={{ marginTop:16,padding:"12px 14px",background:"#FFFBEB",border:"1px solid #FCD34D",borderRadius:8,fontSize:12,color:"#92400E" }}>
                        ⏳ Upload at least one installment evidence to enable student conversion.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div style={{ display:"flex",gap:8,padding:"14px 20px",borderTop:"1px solid var(--border)",background:"var(--bg-surface)",flexShrink:0,flexWrap:"wrap",alignItems:"center" }}>
                {/* Step 1 footer */}
                {step === 1 && (
                  <>
                    {onEmail && <button className="btn btn-sm btn-ghost" style={{ fontSize:11,color:"var(--accent-amber)" }} onClick={()=>onEmail("docs_missing",app)}>⚠ Docs Reminder</button>}
                    {onEmail && <button className="btn btn-sm btn-ghost" style={{ fontSize:11,color:"var(--accent-emerald)" }} onClick={()=>onEmail("docs_complete",app)}>✓ Docs Complete</button>}
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printAcceptanceLetter({...app,docChecklist,reviewDecision,reviewComment})}>🖨 Acceptance Letter PDF</button>
                    <div style={{ flex:1 }}/>
                    <button className="btn-icon" onClick={() => deleteApp(app.id)} style={{ color:"var(--accent-rose)" }}><Icon name="trash" size={15}/></button>
                    {reviewDecision === "rejected" && <button className="btn" style={{ background:"var(--accent-rose-soft)",color:"var(--accent-rose)" }} onClick={saveStep1}>Save & Reject</button>}
                    {reviewDecision !== "rejected" && reviewDecision && <button className="btn btn-primary" onClick={saveStep1}>Save Decision → Step 2</button>}
                    {!reviewDecision && <button className="btn btn-ghost" onClick={()=>setModal(null)}>Close</button>}
                  </>
                )}
                {/* Step 2 footer */}
                {step === 2 && (
                  <>
                    <button className="btn btn-ghost" style={{ fontSize:12 }} onClick={()=>setStep(1)}>← Back</button>
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printAcceptanceLetter({...app,docChecklist,reviewDecision,reviewComment})}>🖨 Acceptance Letter</button>
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printPaymentSchedule({...app,feePlan})}>🖨 Payment Schedule PDF</button>
                    <div style={{ flex:1 }}/>
                    <button className="btn btn-primary" onClick={saveStep2}>Save Payment Plan → Step 3</button>
                  </>
                )}
                {/* Step 3 footer */}
                {step === 3 && (
                  <>
                    <button className="btn btn-ghost" style={{ fontSize:12 }} onClick={()=>setStep(2)}>← Back</button>
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printPaymentSchedule({...app,feePlan:fp})}>🖨 Payment Schedule</button>
                    <div style={{ flex:1 }}/>
                    <button className="btn btn-ghost" onClick={()=>setModal(null)}>Close</button>
                  </>
                )}
              </div>
            </div>
        );
      })()}
    </div>
  );
}
