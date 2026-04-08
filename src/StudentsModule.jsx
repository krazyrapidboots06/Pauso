// StudentsModule.jsx — Student management (CRUD, profiles, documents)
import { useState, useMemo } from "react";
import { genId, downloadDataUrl, openDataUrlInNewTab, formatFileSize, findStudentByEmail } from "./utils.js";
import { formatCurrency } from "./utils.js";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";
import { withdrawStudent } from "./lib/student-withdrawal.js";
import { createAutoJE } from "./lib/journal-entry-generators.js";

const PhotoUpload = ({ photo, onChange }) => {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert("Photo must be under 2MB"); e.target.value = ""; return; }
    setUploading(true);
    try {
      // Read as base64 data URL — consistent with the rest of the upload architecture
      const data = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = ev => resolve(ev.target.result);
        r.onerror = () => reject(new Error("Read failed"));
        r.readAsDataURL(file);
      });
      onChange({ name: file.name, size: file.size, type: file.type, data, uploadedAt: new Date().toISOString() });
    } catch (err) {
      alert("Photo upload failed: " + err.message);
    }
    setUploading(false);
    e.target.value = "";
  };

  const removePhoto = () => onChange(null);

  // Support base64 (new), legacy thumbnail, legacy url — NOT legacy f.key (dead)
  const displaySrc = photo?.data || photo?.thumbnail || photo?.url || null;

  return displaySrc && !uploading ? (
    <div style={{ position: "relative", display: "inline-block" }}>
      <img src={displaySrc} className="photo-preview" alt="Student" />
      <button type="button" className="btn-icon"
        onClick={() => downloadDataUrl(displaySrc, (photo?.name) || "student-photo.jpg")}
        title="Download photo"
        style={{ position: "absolute", bottom: -6, right: -6, background: "var(--bg-card)", color: "var(--accent-blue)", borderRadius: "50%", padding: 3 }}>
        <Icon name="download" size={12}/>
      </button>
      <button type="button" className="btn-icon" onClick={removePhoto} style={{ position: "absolute", top: -6, right: -6, background: "var(--bg-card)", color: "var(--accent-rose)", borderRadius: "50%", padding: 3 }}><Icon name="x" size={12} /></button>
    </div>
  ) : (
    <div className="photo-placeholder">
      <input type="file" accept="image/*" onChange={handleFile} disabled={uploading} />
      {uploading ? <span className="spin"><Icon name="sync" size={20} /></span> : <Icon name="image" size={24} />}
    </div>
  );
};

const generateStudentProfilePDF = (student, data) => {
  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"});
  const agency = data.agencies?.find(a => a.id === student.agencyId);
  const enrollments = (student.enrollments && student.enrollments.length > 0
    ? student.enrollments
    : [{programId: student.programId, intake: student.intake, status: "Active"}]).filter(e=>e.programId);

  const stuFees = (data.fees||[]).filter(f => f.studentId === student.id);
  const totalFee  = stuFees.reduce((s,f)=>s+f.amount,0);
  const totalPaid = stuFees.reduce((s,f)=>s+f.paid,0);
  const balance   = totalFee - totalPaid;

  // Document checklist from award bodies
  const abIds = [...new Set(enrollments.map(e => data.programs?.find(p=>p.id===e.programId)?.awardBodyId).filter(Boolean))];
  const requiredDocs = abIds.flatMap(abId => {
    const ab = data.awardBodies?.find(a=>a.id===abId);
    return (ab?.requiredDocs||[]).map(d => ({...d, abName: ab.name}));
  });
  const uploadedDocIds = new Set(Object.keys(student.docs||{}));
  const uploadedNames  = new Set((student.documents||[]).map(d=>(d.name||"").toLowerCase()));

  const enrollRows = enrollments.map(e => {
    const prog = data.programs?.find(p=>p.id===e.programId);
    return `<tr><td style="padding:6px 10px;font-size:12px;font-weight:500">${prog?.name||"—"}</td><td style="padding:6px 10px;font-size:12px">${e.intake||"—"}</td><td style="padding:6px 10px;font-size:12px">${e.status||"Active"}</td></tr>`;
  }).join("");

  // Fee rows grouped by program
  const feeGroups = {};
  stuFees.forEach(f => { const k=f.programId||"__"; if(!feeGroups[k])feeGroups[k]=[]; feeGroups[k].push(f); });
  const feeRows = Object.entries(feeGroups).map(([pid,fees]) => {
    const prog = data.programs?.find(p=>p.id===pid);
    const gPaid = fees.reduce((s,f)=>s+f.paid,0);
    const gTotal = fees.reduce((s,f)=>s+f.amount,0);
    const rows = fees.map((f,i) => `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
      <td style="padding:5px 10px;font-size:11px">${f.description}</td>
      <td style="padding:5px 10px;font-size:11px;text-align:right">${fmtCur(f.amount)}</td>
      <td style="padding:5px 10px;font-size:11px;text-align:right;color:#16a34a">${fmtCur(f.paid)}</td>
      <td style="padding:5px 10px;font-size:11px;text-align:right;font-weight:600;color:${f.amount-f.paid>0?"#d97706":"#16a34a"}">${fmtCur(f.amount-f.paid)}</td>
      <td style="padding:5px 10px;font-size:11px">${f.dueDate||"—"}</td>
      <td style="padding:5px 10px;font-size:11px;font-weight:600;color:${f.status==="Paid"?"#16a34a":f.status==="Overdue"?"#dc2626":"#d97706"}">${f.status}</td>
    </tr>`).join("");
    return `<tr style="background:#eff6ff"><td colspan="6" style="padding:7px 10px;font-size:12px;font-weight:700;color:#1e40af">${prog?.name||"General"} — Paid ${fmtCur(gPaid)} / ${fmtCur(gTotal)}</td></tr>${rows}`;
  }).join("");

  // Document checklist rows
  const docCheckRows = requiredDocs.length > 0
    ? requiredDocs.map(d => {
        const ok = uploadedDocIds.has(d.id) || [...uploadedNames].some(n=>n.includes((d.label||"").toLowerCase().slice(0,8)));
        return `<tr>
          <td style="padding:6px 10px;font-size:12px">${d.label}</td>
          <td style="padding:6px 10px;font-size:11px;color:#64748b">${d.abName||"—"}</td>
          <td style="padding:6px 10px;font-size:11px;font-weight:600;color:${d.required?"#dc2626":"#d97706"}">${d.required?"Required":"Optional"}</td>
          <td style="padding:6px 10px;font-size:12px;font-weight:700;color:${ok?"#16a34a":"#dc2626"}">${ok?"✓ Uploaded":"✗ Missing"}</td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="4" style="padding:10px;color:#94a3b8;font-style:italic;text-align:center">No document requirements configured for this award body.</td></tr>`;

  // Uploaded files rows
  const uploadedRows = (student.documents||[]).length > 0
    ? (student.documents||[]).map((f,i) => `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
        <td style="padding:6px 10px;font-size:12px">${f.name||"—"}</td>
        <td style="padding:6px 10px;font-size:11px;color:#64748b">${f.size?(f.size/1024).toFixed(0)+" KB":"—"}</td>
        <td style="padding:6px 10px;font-size:11px;color:#64748b">${f.uploadedAt?new Date(f.uploadedAt).toLocaleDateString("en-GB"):"—"}</td>
        <td style="padding:6px 10px;font-size:12px;font-weight:600;color:#16a34a">✓ Uploaded</td>
      </tr>`).join("")
    : `<tr><td colspan="4" style="padding:10px;color:#94a3b8;font-style:italic;text-align:center">No documents uploaded yet.</td></tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
  <title>Student Profile — ${student.firstName} ${student.lastName}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1a1a1a;padding:32px 40px;max-width:800px;margin:0 auto}
    h3{font-size:14px;color:#1e2d5a;margin:20px 0 8px;padding-bottom:4px;border-bottom:2px solid #e2e8f0}
    table{width:100%;border-collapse:collapse;margin-bottom:4px}
    th{background:#1e2d5a;color:#fff;padding:7px 10px;font-size:11px;font-weight:600;text-align:left;text-transform:uppercase;letter-spacing:.03em}
    tr:hover{background:#f8fafc}
    .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:0;margin-bottom:4px}
    .info-item{padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:12px}
    .info-label{color:#64748b;font-size:11px}
    .summary-box{display:inline-block;padding:8px 16px;border-radius:8px;margin-right:10px;margin-bottom:10px;font-size:13px}
    @media print{body{padding:16px}@page{size:A4;margin:15mm 12mm}}
  </style></head><body>
  <div style="background:#1e2d5a;padding:20px 24px;border-radius:10px;margin-bottom:20px;color:#fff">
    <div style="font-size:22px;font-weight:700">${student.firstName} ${student.lastName}</div>
    <div style="color:#93c5fd;font-size:13px;margin-top:2px">${student.id} · ${enrollments.map(e=>data.programs?.find(p=>p.id===e.programId)?.name||"").filter(Boolean).join(", ")||"—"}</div>
    <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
      <span style="background:rgba(255,255,255,0.15);padding:3px 10px;border-radius:20px;font-size:12px">${student.status}</span>
      ${agency?`<span style="background:rgba(255,255,255,0.15);padding:3px 10px;border-radius:20px;font-size:12px">Partner: ${agency.name}</span>`:""}
    </div>
  </div>
  <h3>Personal Information</h3>
  <div class="info-grid">
    ${[["Email",student.email],["Phone",student.phone],["Date of Birth",student.dob],["Gender",student.gender],["Nationality",student.nationality],["Passport No.",student.passportNumber||"—"],["Enrolled",student.enrollDate],["Address",student.address||"—"]].map(([l,v])=>`<div class="info-item"><div class="info-label">${l}</div><div>${v||"—"}</div></div>`).join("")}
  </div>
  <h3>Program Enrollments</h3>
  <table><thead><tr><th>Program</th><th>Intake</th><th>Status</th></tr></thead><tbody>${enrollRows||"<tr><td colspan='3' style='padding:10px;color:#94a3b8;text-align:center'>No enrollments</td></tr>"}</tbody></table>
  <h3>Fee Summary</h3>
  <div style="margin-bottom:12px">
    <span class="summary-box" style="background:#f0fdf4;border:1px solid #a7f3d0">Paid: <strong style="color:#16a34a">${fmtCur(totalPaid)}</strong></span>
    <span class="summary-box" style="background:${balance>0?"#fffbeb":"#f0fdf4"};border:1px solid ${balance>0?"#fde68a":"#a7f3d0"}">Balance: <strong style="color:${balance>0?"#d97706":"#16a34a"}">${fmtCur(balance)}</strong></span>
    <span class="summary-box" style="background:#f8fafc;border:1px solid #e2e8f0">Total: <strong>${fmtCur(totalFee)}</strong></span>
  </div>
  ${stuFees.length>0?`<table><thead><tr><th>Description</th><th style="text-align:right">Amount</th><th style="text-align:right">Paid</th><th style="text-align:right">Balance</th><th>Due Date</th><th>Status</th></tr></thead><tbody>${feeRows}</tbody></table>`:`<p style="color:#94a3b8;font-style:italic;font-size:12px;margin-bottom:12px">No fee records.</p>`}
  <h3>Document Checklist</h3>
  <table><thead><tr><th>Document</th><th>Award Body</th><th>Required?</th><th>Status</th></tr></thead><tbody>${docCheckRows}</tbody></table>
  <h3>Uploaded Documents (${(student.documents||[]).length})</h3>
  <table><thead><tr><th>File Name</th><th>Size</th><th>Uploaded</th><th>Status</th></tr></thead><tbody>${uploadedRows}</tbody></table>
  <div style="margin-top:20px;text-align:center;font-size:10px;color:#94a3b8">ADVEX IMS · Student Profile · Printed: ${printDate}</div>
  <script>window.onload=()=>window.print();</script>
  </body></html>`;

  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups to print the report."); return; }
  w.document.write(html); w.document.close();
};

export default function StudentsModule({ data, setData, onLog, embedded }) {
  const [search, setSearch] = useState(""); const [statusFilter, setStatusFilter] = useState("All");
  const [modal, setModal] = useState(null); const [selected, setSelected] = useState(null); const [form, setForm] = useState({});
  const [transcriptEnrollment, setTranscriptEnrollment] = useState(null); // for program picker
  const [sortKey, setSortKey] = useState("id"); const [sortDir, setSortDir] = useState("asc");
  const filtered = useMemo(() => {
    let list = data.students;
    if (statusFilter !== "All") list = list.filter(s => s.status === statusFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(s => { const allP = (s.enrollments||[{programId:s.programId}]).map(e=>data.programs?.find(p=>p.id===e.programId)?.name||"").join(" "); return `${s.firstName} ${s.lastName} ${s.id} ${s.email} ${allP}`.toLowerCase().includes(q); }); }
    return [...list].sort((a, b) => { let va = (a[sortKey]||"").toString().toLowerCase(), vb = (b[sortKey]||"").toString().toLowerCase(); return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va); });
  }, [data.students, statusFilter, search, sortKey, sortDir]);
  const openAdd = () => { setForm({ firstName:"",lastName:"",email:"",schoolEmail:"",phone:"",dob:"",gender:"Male",nationality:"",passportNumber:"",address:"",enrollments:[{id:genId("ENR"),programId:(data.programs||[])[0]?.id||"",intake:"",status:"Active",enrollDate:new Date().toISOString().slice(0,10),applicationFee:"",installments:[{amount:"",dueDate:""}]}],status:"Active",agencyId:"",photo:null,documents:[] }); setModal("add"); };
  const openEdit = (s) => {
    const enrollments = (s.enrollments && s.enrollments.length > 0)
      ? s.enrollments.map(e => ({ ...e, applicationFee: e.applicationFee !== undefined ? e.applicationFee : "", installments: (e.installments && e.installments.length > 0) ? e.installments : [{amount:"",dueDate:""}] }))
      : [{id:genId("ENR"),programId:s.programId||"",intake:s.intake||"",status:"Active",enrollDate:s.enrollDate||"",applicationFee:"",installments:[{amount:"",dueDate:""}]}];
    setForm({...s, enrollments}); setSelected(s); setModal("edit");
  };
  const openView = (s) => { setSelected(s); setModal("view"); };
  const save = () => {
    const { totalFee, applicationFee, installments, ...studentFields } = form;
    const enrollments = (form.enrollments||[]).filter(e => e.programId);
    const primaryEnr = enrollments[0] || {};
    const studentBase = { ...studentFields, enrollments, programId: primaryEnr.programId||"", intake: primaryEnr.intake||"" };

    // Email uniqueness check
    const excludeId = modal === "edit" ? selected?.id : null;
    for (const emailField of [form.email, form.schoolEmail]) {
      if (emailField && emailField.trim()) {
        const conflict = findStudentByEmail(data.students, emailField, excludeId);
        if (conflict) {
          alert(`This email (${emailField}) is already used by ${conflict.firstName} ${conflict.lastName} (${conflict.id}). Each student must have a unique email address.`);
          return;
        }
      }
    }

    if (modal === "add") {
      const studentId = genId("STU");
      const student = { ...studentBase, id: studentId, enrollDate: primaryEnr.enrollDate||new Date().toISOString().slice(0,10) };
      const newFees = [];
      enrollments.forEach(enr => {
        const progName = data.programs?.find(p=>p.id===enr.programId)?.name || enr.programId;
        const prog = data.programs?.find(p=>p.id===enr.programId);
        const be = (data.billingEntities||[]).find(b=>b.id===prog?.billingEntityId);
        const feeCurrency = enr.currency || "THB";
        const feeBillingEntityId = prog?.billingEntityId || "";
        if (Number(enr.applicationFee) > 0) {
          newFees.push({ id:genId("FEE"), studentId, enrollmentId:enr.id, programId:enr.programId, description:`Application Fee — ${progName}`, amount:Number(enr.applicationFee), paid:0, dueDate:enr.enrollDate||new Date().toISOString().slice(0,10), paidDate:null, status:"Pending", method:null, receipt:null, currency:feeCurrency, billingEntityId:feeBillingEntityId });
        }
        (enr.installments||[]).forEach((inst,i) => {
          if (Number(inst.amount) > 0) {
            newFees.push({ id:genId("FEE"), studentId, enrollmentId:enr.id, programId:enr.programId, description:`Installment ${i+1} — ${progName}`, amount:Number(inst.amount), paid:0, dueDate:inst.dueDate||"", paidDate:null, status:"Pending", method:null, receipt:null, currency:feeCurrency, billingEntityId:feeBillingEntityId });
          }
        });
      });
      setData(d => { let updated = { ...d, students: [...d.students, student], fees: [...(d.fees||[]), ...newFees] }; newFees.forEach(fee => { updated = createAutoJE(updated, "fee_assigned", { fee, amount: fee.amount }); }); return updated; });
      if (onLog) {
        const progNames = enrollments.map(e => data.programs?.find(p=>p.id===e.programId)?.name || e.programId).join(", ");
        onLog("Added student", `${studentBase.firstName} ${studentBase.lastName} · ${studentId} · email: ${studentBase.email||"—"} · program: ${progNames} · ${newFees.length} fee(s) created`);
      }
    } else {
      const oldStatus = selected.status;
      const newStatus = studentBase.status;
      const studentId = selected.id;
      const studentName = `${studentBase.firstName} ${studentBase.lastName}`;

      // Auto-cancel unpaid fees when student is Withdrawn
      if (newStatus === "Withdrawn" && oldStatus !== "Withdrawn") {
        const { updatedData, cancelledCount, cancelledTotal } = withdrawStudent(data, studentId);
        // Merge full form fields (studentBase) on top — preserves name edits etc.
        setData({
          ...updatedData,
          students: updatedData.students.map(s => s.id === studentId ? { ...s, ...studentBase } : s),
        });
        if (cancelledCount > 0) {
          if (onLog) onLog("Student withdrawn — fees cancelled", `${studentName} (${studentId}) · ${cancelledCount} fee(s) cancelled · outstanding ฿${cancelledTotal.toLocaleString()} cancelled`);
          alert(`${studentName} marked as Withdrawn.\n\n${cancelledCount} unpaid fee(s) have been automatically cancelled (total outstanding: ${cancelledTotal.toLocaleString()}).\n\nPaid fees are not affected.`);
        } else {
          if (onLog) onLog("Student withdrawn", `${studentName} (no unpaid fees to cancel)`);
        }
      }
      // Notify when reactivating from Withdrawn
      else if (oldStatus === "Withdrawn" && (newStatus === "Active" || newStatus === "On Leave")) {
        setData(d => ({ ...d, students: d.students.map(s => s.id === studentId ? { ...s, ...studentBase } : s) }));
        if (onLog) onLog("Student reactivated", `${studentName}: ${oldStatus} → ${newStatus}`);
        const cancelledFees = (data.fees || []).filter(f => f.studentId === studentId && f.status === "Cancelled");
        if (cancelledFees.length > 0) {
          alert(`${studentName} reactivated to ${newStatus}.\n\n⚠ There are ${cancelledFees.length} previously cancelled fee(s). Please review and create new fees if needed in the student's enrollment section.`);
        }
      }
      // Normal status change (including On Leave, Suspended, etc.)
      else {
        // Sync fee plan changes
        const newEnrollments = enrollments;
        let feeChanges = { added: 0, updated: 0, cancelled: 0, totalDelta: 0 };
        setData(d => {
          let updated = { ...d, students: d.students.map(s => s.id === studentId ? { ...s, ...studentBase } : s) };
          const existingFees = (updated.fees || []).filter(f => f.studentId === studentId);
          newEnrollments.forEach(enr => {
            const progName = data.programs?.find(p => p.id === enr.programId)?.name || enr.programId;
            const enrFees = existingFees.filter(f => f.enrollmentId === enr.id && f.status !== "Cancelled");
            (enr.installments || []).forEach((inst, i) => {
              const amt = Number(inst.amount || 0);
              if (amt <= 0) return;
              const descPattern = `Installment ${i + 1} \u2014 ${progName}`;
              const matchFee = enrFees.find(f => f.description === descPattern);
              if (!matchFee) {
                const newFee = { id: genId("FEE"), studentId, enrollmentId: enr.id, programId: enr.programId, description: descPattern, amount: amt, paid: 0, dueDate: inst.dueDate || "", paidDate: null, status: "Pending", method: null, receipt: null };
                updated = { ...updated, fees: [...(updated.fees || []), newFee] };
                updated = createAutoJE(updated, "fee_assigned", { fee: newFee, amount: amt, description: `Fee assigned \u2014 ${studentName} \u2014 ${descPattern}` });
                feeChanges.added++;
                feeChanges.totalDelta += amt;
              } else if (Math.abs(matchFee.amount - amt) >= 0.01 && matchFee.paid === 0) {
                const diff = amt - matchFee.amount;
                updated = { ...updated, fees: (updated.fees || []).map(f => f.id === matchFee.id ? { ...f, amount: amt, dueDate: inst.dueDate || f.dueDate } : f) };
                if (diff > 0) {
                  updated = createAutoJE(updated, "fee_assigned", { fee: { ...matchFee, amount: diff }, amount: diff, description: `Fee increase \u2014 ${studentName} \u2014 ${descPattern} (+${diff.toLocaleString()})` });
                } else {
                  const absDiff = Math.abs(diff);
                  const coa = updated.chartOfAccounts || [];
                  const entity = matchFee.entity || "TH";
                  const billingEntityId = matchFee.billingEntityId || "";
                  updated = { ...updated, journalEntries: [...(updated.journalEntries || []), { id: genId("JE"), date: new Date().toISOString().slice(0, 10), entity, billingEntityId, description: `Fee decrease \u2014 ${studentName} \u2014 ${descPattern} (-${absDiff.toLocaleString()})`, reference: matchFee.id, status: "Posted", createdAt: new Date().toISOString(), autoGenerated: "fee_adjustment", lines: [{ accountCode: "2100", account: "2100", accountName: (coa.find(a => a.code === "2100")?.name || "2100"), debit: absDiff, credit: 0 }, { accountCode: "1100", account: "1100", accountName: (coa.find(a => a.code === "1100")?.name || "1100"), debit: 0, credit: absDiff }] }] };
                }
                feeChanges.updated++;
                feeChanges.totalDelta += (amt - matchFee.amount);
              } else if (matchFee.paid === 0) {
                updated = { ...updated, fees: (updated.fees || []).map(f => f.id === matchFee.id ? { ...f, dueDate: inst.dueDate || f.dueDate } : f) };
              }
            });
            const newDescriptions = (enr.installments || []).filter(inst => Number(inst.amount) > 0).map((_, i) => `Installment ${i + 1} \u2014 ${progName}`);
            enrFees.filter(f => f.description.startsWith("Installment ") && !newDescriptions.includes(f.description) && f.paid === 0).forEach(orphanFee => {
              updated = { ...updated, fees: (updated.fees || []).map(f => f.id === orphanFee.id ? { ...f, status: "Cancelled", cancelledAt: new Date().toISOString(), cancelReason: "Installment removed during edit" } : f) };
              const coa = updated.chartOfAccounts || [];
              const entity = orphanFee.entity || "TH";
              const billingEntityId = orphanFee.billingEntityId || "";
              updated = { ...updated, journalEntries: [...(updated.journalEntries || []), { id: genId("JE"), date: new Date().toISOString().slice(0, 10), entity, billingEntityId, description: `Fee cancelled \u2014 ${studentName} \u2014 ${orphanFee.description}`, reference: orphanFee.id, status: "Posted", createdAt: new Date().toISOString(), autoGenerated: "fee_cancelled", lines: [{ accountCode: "2100", account: "2100", accountName: (coa.find(a => a.code === "2100")?.name || "2100"), debit: orphanFee.amount, credit: 0 }, { accountCode: "1100", account: "1100", accountName: (coa.find(a => a.code === "1100")?.name || "1100"), debit: 0, credit: orphanFee.amount }] }] };
              feeChanges.cancelled++;
              feeChanges.totalDelta -= orphanFee.amount;
            });
          });
          return updated;
        });
        if (feeChanges.added || feeChanges.updated || feeChanges.cancelled) {
          const parts = [];
          if (feeChanges.added) parts.push(`${feeChanges.added} fee(s) added`);
          if (feeChanges.updated) parts.push(`${feeChanges.updated} fee(s) updated`);
          if (feeChanges.cancelled) parts.push(`${feeChanges.cancelled} fee(s) cancelled`);
          if (onLog) onLog("Fee plan updated + auto JE", `${studentName} (${studentId}) \u00b7 ${parts.join(", ")} \u00b7 AR delta: ${feeChanges.totalDelta >= 0 ? "+" : ""}${feeChanges.totalDelta.toLocaleString()}`);
        } else {
          if (oldStatus !== newStatus && onLog) onLog("Student status changed", `${studentName} (${studentId}) · ${oldStatus} → ${newStatus}`);
          if (oldStatus === newStatus && onLog) onLog("Edited student", `${studentName} (${studentId}) · email: ${studentBase.email||"—"}`);
        }
      }
    }
    setModal(null);
  };
  const remove = (id) => {
    const stu = data.students.find(s => s.id === id);
    const stuName = stu ? `${stu.firstName} ${stu.lastName}` : id;
    const feeCount = (data.fees||[]).filter(f => f.studentId === id).length;
    if (confirm(`Delete student ${stuName}?\n\nThis will also remove ${feeCount} fee record(s).`)) {
      setData(d => ({
        ...d,
        students: d.students.filter(s => s.id !== id),
        fees: (d.fees||[]).filter(f => f.studentId !== id),
        applications: (d.applications||[]).map(a =>
          a.convertedStudentId === id
            ? { ...a, status: "reviewing", convertedStudentId: null }
            : a
        ),
      }));
      if (onLog) onLog("Deleted student", `${stuName} (${id}) · email: ${stu?.email||"—"} · ${feeCount} fee(s) also deleted`);
    }
  };
  const requestGraduation = (id) => {
    if (!confirm("Request graduation for this student?")) return;
    setData(d => ({ ...d, students: d.students.map(s => s.id === id ? { ...s, status: "Graduation Requested", graduationRequestedAt: new Date().toISOString().slice(0,10) } : s) }));
    const stu = data.students.find(s=>s.id===id);
    if (onLog) onLog("Graduation requested", `${stu?.firstName||""} ${stu?.lastName||""} (${id})`);
    setModal(null);
  };
  const toggleSort = (key) => { if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc"); else { setSortKey(key); setSortDir("asc"); } };
  const agency = (id) => data.agencies.find(a => a.id === id);
  const program = (id) => data.programs?.find(p => p.id === id);
  const programName = (id) => program(id)?.name || "—";
  return (
    <div>
      {!embedded&&(<div className="page-header"><h1>Students</h1><p>Manage student information and enrollment</p></div>)}
      {!modal && (<>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16} /><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)} /></div>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>All</option><option>Active</option><option>Pending</option><option>On Leave</option><option>Suspended</option><option>Graduation Requested</option><option>Graduated</option><option>Withdrawn</option></select>
        <div style={{flex:1}} />
        <button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={16} />Add Student</button>
      </div>
      <div className="card"><div className="table-wrap"><table><thead><tr>
        <th className="sortable" onClick={()=>toggleSort("id")}>ID {sortKey==="id"&&<Icon name={sortDir==="asc"?"up":"down"} size={12}/>}</th>
        <th className="sortable" onClick={()=>toggleSort("firstName")}>Name {sortKey==="firstName"&&<Icon name={sortDir==="asc"?"up":"down"} size={12}/>}</th>
        <th>Program</th><th>Intake</th><th>Partner</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody>
        {filtered.length === 0 ? <tr><td colSpan={7} className="empty-state">No students found</td></tr> :
        filtered.map(s => (
          <tr key={s.id}>
            <td style={{fontWeight:600,color:"var(--text-primary)"}}>{s.id}</td>
            <td style={{color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</td>
            <td>
              {(() => { const enrs = s.enrollments && s.enrollments.length > 0 ? s.enrollments : [{programId:s.programId,intake:s.intake}]; const first = data.programs?.find(p=>p.id===enrs[0]?.programId)?.name||"—"; return <>{first}{enrs.length > 1 && <span style={{marginLeft:5,fontSize:11,background:"var(--accent-blue-soft,rgba(37,99,235,0.1))",color:"var(--accent-blue)",padding:"1px 6px",borderRadius:4}}>+{enrs.length-1}</span>}</>; })()}
            </td>
            <td>{(() => { const enrs = s.enrollments && s.enrollments.length > 0 ? s.enrollments : [{intake:s.intake}]; return enrs.map(e=>e.intake).filter(Boolean).join(", ")||"—"; })()}</td>
            <td>{agency(s.agencyId)?.name || "—"}</td>
            <td><Badge type={s.status.toLowerCase()}>{s.status}</Badge></td>
            <td><div style={{display:"flex",gap:4}}>
              <button className="btn-icon" title="View" onClick={()=>openView(s)}><Icon name="eye" size={14}/></button>
              <button className="btn-icon" title="Edit" onClick={()=>openEdit(s)}><Icon name="edit" size={14}/></button>
              <button className="btn-icon" title="Delete" onClick={()=>remove(s.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button>
            </div></td>
          </tr>
        ))}
      </tbody></table></div></div>
      </>)}
      {modal === "view" && selected && (
        <PagePanel title={`${selected.firstName} ${selected.lastName}`} onClose={()=>{ setModal(null); setTranscriptEnrollment(null); }} footer={
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",width:"100%"}}>
            {/* Print Student Profile PDF */}
            <button className="btn btn-sm btn-ghost" style={{fontSize:11,display:"flex",alignItems:"center",gap:5}}
              onClick={()=>generateStudentProfilePDF(selected, data)}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              Student Profile PDF
            </button>
            {/* Download docs (quick-access in footer) — supports base64 AND legacy url files */}
            {(selected.documents||[]).filter(f=>f.data||f.url).length > 0 && (
              <>
                <div style={{width:1,height:20,background:"var(--border)"}}/>
                <span style={{fontSize:11,color:"var(--text-muted)"}}>Documents:</span>
                {(selected.documents||[]).filter(f=>f.data||f.url).map((f,i)=>(
                  <button key={i} type="button"
                    onClick={() => f.data ? downloadDataUrl(f.data, f.name) : window.open(f.url, "_blank", "noopener,noreferrer")}
                    className="btn btn-sm btn-ghost" style={{fontSize:11,display:"flex",alignItems:"center",gap:4,maxWidth:140,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}
                    title={`Download: ${f.name}`}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    {f.name && f.name.length>18?f.name.slice(0,16)+"…":f.name}
                  </button>
                ))}
                {(selected.documents||[]).filter(f=>f.data).length > 1 && (
                  <button type="button" className="btn btn-sm btn-primary" style={{fontSize:11,display:"flex",alignItems:"center",gap:4}}
                    title="Download all base64 files sequentially"
                    onClick={() => {
                      const base64Files = (selected.documents||[]).filter(f=>f.data);
                      // Sequential downloads — browsers will trigger multiple save prompts
                      base64Files.forEach((f, i) => setTimeout(() => downloadDataUrl(f.data, f.name), i * 400));
                    }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Download All
                  </button>
                )}
              </>
            )}
            <div style={{flex:1}}/>
            <button className="btn btn-ghost" onClick={()=>{ setModal(null); setTranscriptEnrollment(null); }}>Close</button>
          </div>
        }>
          <div style={{display:"flex",gap:20,marginBottom:20,alignItems:"flex-start"}}>
            {(selected.photo?.data || selected.photo?.thumbnail || selected.photo?.url) ? <img src={selected.photo.data || selected.photo.thumbnail || selected.photo.url} className="photo-preview" alt="Student" /> : <div className="photo-placeholder" style={{cursor:"default"}}><Icon name="image" size={24}/></div>}
            <div style={{flex:1}}>
              <div style={{fontSize:18,fontWeight:600,color:"var(--text-primary)"}}>{selected.firstName} {selected.lastName}</div>
              <div style={{fontSize:13,color:"var(--text-muted)"}}>{selected.id} &bull; {(() => { const enrs = selected.enrollments && selected.enrollments.length > 0 ? selected.enrollments : [{programId:selected.programId}]; return enrs.map(e=>data.programs?.find(p=>p.id===e.programId)?.name||"").filter(Boolean).join(", ")||"—"; })()}</div>
              <div style={{marginTop:6,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <Badge type={selected.status.toLowerCase()}>{selected.status}</Badge>
                {selected.status === "Active" && <button className="btn btn-sm btn-ghost" onClick={()=>requestGraduation(selected.id)} style={{fontSize:11}}>Request Graduation</button>}
                {selected.status === "Graduation Requested" && <span style={{fontSize:11,color:"var(--accent-amber)"}}>Requested {selected.graduationRequestedAt}</span>}
              </div>
            </div>
          </div>
          <div className="detail-grid">
            {[["Personal Email",selected.email],["School Email",selected.schoolEmail||"—"],["Phone",selected.phone],["Date of Birth",selected.dob],["Gender",selected.gender],["Nationality",selected.nationality],["Passport No.",selected.passportNumber||"—"],["Enrolled",selected.enrollDate],["Partner",agency(selected.agencyId)?.name || "None"]].map(([dt,dd],i)=>(
              <div key={i} className="detail-item"><div className="dt">{dt}</div><div className="dd">{dd}</div></div>
            ))}
            <div className="detail-item" style={{gridColumn:"1/-1"}}><div className="dt">Address</div><div className="dd">{selected.address}</div></div>
          </div>
          <hr className="divider"/>
          <h4 style={{fontSize:14,marginBottom:10}}>Program Enrollments</h4>
          <table style={{width:"100%",marginBottom:8}}>
            <thead><tr><th>Program</th><th>Intake</th><th>Status</th></tr></thead>
            <tbody>
              {(selected.enrollments && selected.enrollments.length > 0 ? selected.enrollments : [{programId:selected.programId,intake:selected.intake,status:"Active"}]).map((e,i)=>(
                <tr key={i}>
                  <td style={{color:"var(--text-primary)",fontWeight:500}}>{data.programs?.find(p=>p.id===e.programId)?.name||"—"}</td>
                  <td>{e.intake||"—"}</td>
                  <td><Badge type={(e.status||"active").toLowerCase()}>{e.status||"Active"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr className="divider" />
          <h4 style={{fontSize:14,marginBottom:12,display:"flex",alignItems:"center",gap:8}}><Icon name="fees" size={16}/>Fee Records by Program</h4>
          {(()=>{
            const stuFees = data.fees.filter(f=>f.studentId===selected.id);
            const totalAmt = stuFees.reduce((s,f)=>s+f.amount,0);
            const totalPaid = stuFees.reduce((s,f)=>s+f.paid,0);
            const outstanding = totalAmt - totalPaid;
            return (
              <>
                {stuFees.length > 0 && (
                  <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap"}}>
                    <div style={{flex:1,minWidth:120,padding:"10px 14px",background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:10}}>
                      <div style={{fontSize:11,color:"var(--accent-amber)",fontWeight:600,marginBottom:2}}>ยอดค้างจ่าย (ลูกหนี้)</div>
                      <div style={{fontSize:20,fontWeight:700,color:outstanding>0?"var(--accent-amber)":"var(--accent-emerald)"}}>{formatCurrency(outstanding)}</div>
                    </div>
                    <div style={{flex:1,minWidth:120,padding:"10px 14px",background:"rgba(16,185,129,0.07)",border:"1px solid rgba(16,185,129,0.2)",borderRadius:10}}>
                      <div style={{fontSize:11,color:"var(--accent-emerald)",fontWeight:600,marginBottom:2}}>ชำระแล้ว</div>
                      <div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(totalPaid)}</div>
                    </div>
                    <div style={{flex:1,minWidth:120,padding:"10px 14px",background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:10}}>
                      <div style={{fontSize:11,color:"var(--text-muted)",fontWeight:600,marginBottom:2}}>ยอดรวมทั้งหมด</div>
                      <div style={{fontSize:20,fontWeight:700,color:"var(--text-primary)"}}>{formatCurrency(totalAmt)}</div>
                    </div>
                  </div>
                )}
                {stuFees.length === 0 && <p className="text-sm" style={{color:"var(--text-muted)"}}>No fee records yet</p>}
                {(()=>{
                  if (stuFees.length === 0) return null;
                  const groups = {};
                  stuFees.forEach(f => { const key = f.programId || "__general__"; if (!groups[key]) groups[key] = []; groups[key].push(f); });
                  return Object.entries(groups).map(([progId, gFees]) => {
                    const prog = data.programs?.find(p=>p.id===progId);
                    const gTotal = gFees.reduce((s,f)=>s+f.amount,0);
                    const gPaid  = gFees.reduce((s,f)=>s+f.paid,0);
                    return (
                      <div key={progId} style={{marginBottom:16}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                          <span style={{fontSize:13,fontWeight:600,color:"var(--text-primary)"}}>{prog?.name||"General"}</span>
                          <span style={{fontSize:12,color:gTotal-gPaid>0?"var(--accent-rose)":"var(--accent-emerald)"}}>Paid {formatCurrency(gPaid)} / {formatCurrency(gTotal)}</span>
                        </div>
                        <table style={{width:"100%"}}><thead><tr><th>Description</th><th>Amount</th><th>Paid</th><th>Due</th><th>Status</th></tr></thead><tbody>
                          {gFees.map(f=>(<tr key={f.id}><td>{f.description}</td><td>{formatCurrency(f.amount)}</td><td>{formatCurrency(f.paid)}</td><td style={{fontSize:12,color:f.status==="Overdue"?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate||"—"}</td><td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td></tr>))}
                        </tbody></table>
                      </div>
                    );
                  });
                })()}
              </>);
          })()}
          <hr className="divider" />
          {/* Application Documents — inherited from applicant upload (base64 in Blobs) */}
          {(() => {
            const docEntries = Object.entries(selected.docs || {}).filter(([, f]) => f && (f.data || f.name));
            if (docEntries.length === 0) return null;
            const fmtSize = b => b > 1024*1024 ? (b/1024/1024).toFixed(1)+" MB" : Math.round((b||0)/1024)+" KB";
            const labelFor = (docId) => {
              const map = { id_card: "ID Card / Passport", photo: "Photo", transcript: "Transcript", cert: "Certificate" };
              return map[docId] || docId.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
            };
            return (
              <>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                  <h4 style={{fontSize:14,display:"flex",alignItems:"center",gap:8}}>
                    <Icon name="file" size={16}/>Application Documents ({docEntries.length})
                    <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>— from applicant submission</span>
                  </h4>
                </div>
                <div className="file-list">
                  {docEntries.map(([docId, f]) => (
                    <div key={docId} className="file-item">
                      <div className="file-icon"><Icon name="file" size={20}/></div>
                      <div className="file-info">
                        <div className="file-name">{labelFor(docId)}</div>
                        <div className="file-size">
                          {f.name || "file"}{f.size ? ` · ${fmtSize(f.size)}` : ""}
                          {f.uploadedAt ? ` · ${new Date(f.uploadedAt).toLocaleDateString("en-GB")}` : ""}
                        </div>
                      </div>
                      <div className="file-actions" style={{display:"flex",gap:4}}>
                        {f.data && (
                          <>
                            <button className="btn-icon" title="View in new tab"
                              onClick={() => openDataUrlInNewTab(f.data, f.name)}>
                              <Icon name="eye" size={14}/>
                            </button>
                            <button className="btn-icon" title="Download" style={{color:"var(--accent-blue)"}}
                              onClick={() => downloadDataUrl(f.data, f.name || `${labelFor(docId)}.file`)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <hr className="divider" />
              </>
            );
          })()}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <h4 style={{fontSize:14,display:"flex",alignItems:"center",gap:8}}><Icon name="file" size={16}/>Documents ({(selected.documents||[]).length})</h4>
            {(selected.documents||[]).filter(f=>f.url||f.data).length > 1 && (
              <button type="button" className="btn btn-sm btn-ghost" style={{fontSize:11,display:"flex",alignItems:"center",gap:5}}
                onClick={()=>{
                  (selected.documents||[]).filter(f=>f.url||f.data).forEach((f,i)=>setTimeout(()=>{
                    if (f.data) openDataUrlInNewTab(f.data, f.name);
                    else if (f.url) window.open(f.url,"_blank","noopener,noreferrer");
                  }, i*300));
                }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Open All Files
              </button>
            )}
          </div>
          {(selected.documents||[]).length === 0 ? <p className="text-sm" style={{color:"var(--text-muted)"}}>No documents uploaded</p> :
          <div className="file-list">
            {selected.documents.map((f, i) => (
              <div key={i} className="file-item">
                {f.thumbnail ? <img src={f.thumbnail} className="file-thumb" alt="" /> : <div className="file-icon"><Icon name="file" size={20} /></div>}
                <div className="file-info">
                  <div className="file-name">{f.name}</div>
                  <div className="file-size">{formatFileSize(f.size)} &bull; {f.uploadedAt ? new Date(f.uploadedAt).toLocaleDateString() : "—"}</div>
                </div>
                <div className="file-actions" style={{display:"flex",gap:4}}>
                  {f.data ? (
                    <>
                      <button className="btn-icon" title="View file"
                        onClick={() => openDataUrlInNewTab(f.data, f.name)}><Icon name="eye" size={14}/></button>
                      <button className="btn-icon" title="Download" style={{color:"var(--accent-blue)"}}
                        onClick={() => downloadDataUrl(f.data, f.name)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      </button>
                    </>
                  ) : (
                    <>
                      {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View file"><Icon name="eye" size={14} /></a>}
                      {f.url && <a href={f.url} download={f.name} className="btn-icon" title="Download" style={{color:"var(--accent-blue)"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></a>}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>}
          <hr className="divider" />
          <h4 style={{fontSize:14,marginBottom:12}}>Results</h4>
          {data.results.filter(r=>r.studentId===selected.id).length === 0 ? <p className="text-sm" style={{color:"var(--text-muted)"}}>No results</p> :
          <table><thead><tr><th>Program</th><th>Unit</th><th>Type</th><th>Score</th><th>Grade</th><th>Date</th></tr></thead><tbody>
            {data.results.filter(r=>r.studentId===selected.id).map(r=>{ const prg=data.programs?.find(p=>p.id===r.programId); const unt=(data.units||[]).find(u=>u.id===r.unitId)||prg?.units?.find(u=>u.id===r.unitId); const role=(prg?.programUnits||[]).find(pu=>pu.unitId===r.unitId)?.role||unt?.type||""; return (<tr key={r.id}><td>{prg?.name||"—"}</td><td>{unt?.name||"—"}</td><td style={{fontSize:11,color:"var(--text-muted)"}}>{role}</td><td style={{fontWeight:600}}>{r.score?`${r.score}%`:"—"}</td><td><Badge type={r.grade.toLowerCase()}>{r.grade}</Badge></td><td>{r.date}</td></tr>); })}
          </tbody></table>}
        </PagePanel>
      )}
      {(modal === "add" || modal === "edit") && (
        <PagePanel title={modal === "add" ? "Add Student" : "Edit Student"} onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
          <div style={{display:"flex",gap:20,marginBottom:20,alignItems:"flex-start"}}>
            <PhotoUpload photo={form.photo||null} onChange={p=>setForm(f=>({...f,photo:p}))} />
            <div style={{flex:1}}>
              <div style={{fontSize:13,color:"var(--text-secondary)",marginBottom:4,fontWeight:500}}>Student Photo</div>
              <div style={{fontSize:12,color:"var(--text-muted)"}}>Upload a passport-style photo. Max 2MB, JPG/PNG.</div>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>First Name</label><input value={form.firstName||""} onChange={e=>setForm(f=>({...f,firstName:e.target.value}))} /></div>
            <div className="form-group"><label>Last Name</label><input value={form.lastName||""} onChange={e=>setForm(f=>({...f,lastName:e.target.value}))} /></div>
            <div className="form-group"><label>Personal Email</label><input value={form.email||""} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="e.g. student@gmail.com" /></div>
            <div className="form-group"><label>School Email <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(for Moodle)</span></label><input value={form.schoolEmail||""} onChange={e=>setForm(f=>({...f,schoolEmail:e.target.value}))} placeholder="e.g. name@campus.advex.ac.th" /></div>
            <div className="form-group"><label>Phone</label><input value={form.phone||""} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} /></div>
            <div className="form-group"><label>Date of Birth</label><input type="date" value={form.dob||""} onChange={e=>setForm(f=>({...f,dob:e.target.value}))} /></div>
            <div className="form-group"><label>Gender</label><select value={form.gender||"Male"} onChange={e=>setForm(f=>({...f,gender:e.target.value}))}><option>Male</option><option>Female</option><option>Other</option></select></div>
            <div className="form-group"><label>Nationality</label><input value={form.nationality||""} onChange={e=>setForm(f=>({...f,nationality:e.target.value}))} /></div>
            <div className="form-group"><label>Passport Number</label><input value={form.passportNumber||""} onChange={e=>setForm(f=>({...f,passportNumber:e.target.value}))} placeholder="e.g. AB1234567" /></div>
            <div className="form-group"><label>Status</label><select value={form.status||"Active"} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Active</option><option>Pending</option><option>On Leave</option><option>Suspended</option><option>Graduation Requested</option><option>Graduated</option><option>Withdrawn</option></select></div>
            <div className="form-group"><label>Partner</label><select value={form.agencyId||""} onChange={e=>setForm(f=>({...f,agencyId:e.target.value}))}><option value="">None</option>{data.agencies.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="form-group full"><label>Address</label><textarea value={form.address||""} onChange={e=>setForm(f=>({...f,address:e.target.value}))} /></div>
          </div>

          <hr className="divider"/>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <h4 style={{fontSize:14,margin:0}}>Program Enrollments & Fees</h4>
            <button className="btn btn-sm btn-ghost" onClick={()=>setForm(f=>({...f,enrollments:[...(f.enrollments||[]),{id:genId("ENR"),programId:"",intake:"",status:"Active",enrollDate:new Date().toISOString().slice(0,10),applicationFee:"",installments:[{amount:"",dueDate:""}]}]}))}><Icon name="plus" size={12}/>Add Program</button>
          </div>
          {(form.enrollments||[]).map((enr,i)=>{
            const progName = data.programs?.find(p=>p.id===enr.programId)?.name||`Program ${i+1}`;
            const updateEnr = (patch) => { const enrs=[...(form.enrollments||[])]; enrs[i]={...enrs[i],...patch}; setForm(f=>({...f,enrollments:enrs})); };
            const instTotal = (enr.installments||[]).reduce((s,ins)=>s+Number(ins.amount||0),0);
            const appFee = Number(enr.applicationFee||0);
            return (
              <div key={enr.id||i} style={{border:"0.5px solid var(--border2)",borderRadius:10,marginBottom:12,overflow:"hidden"}}>
                {/* Enrollment header row */}
                <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:8,padding:"10px 12px",background:"var(--bg-surface)",alignItems:"center"}}>
                  <select value={enr.programId||""} onChange={e=>updateEnr({programId:e.target.value})} style={{padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                    <option value="">Select program...</option>
                    {(data.programs||[]).filter(p => { const ab = (data.awardBodies||[]).find(a=>a.id===p.awardBodyId); return !ab || ab.status !== "Inactive"; }).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  {(()=>{
                    const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                    const curYear=new Date().getFullYear();
                    const years=Array.from({length:10},(_,i)=>(curYear-2+i));
                    const parts=(enr.intake||"").split("-");
                    const selYear=parts[0]||"";
                    const selMonth=parts[1]||"";
                    const selStyle={padding:"8px 6px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)",flex:1};
                    const setIntake=(y,m)=>updateEnr({intake:(y&&m)?`${y}-${m}`:y||m||""});
                    return (
                      <div style={{display:"flex",gap:4}}>
                        <select value={selMonth} onChange={e=>setIntake(selYear,e.target.value)} style={selStyle}>
                          <option value="">Month</option>
                          {months.map(m=><option key={m} value={m}>{m}</option>)}
                        </select>
                        <select value={selYear} onChange={e=>setIntake(e.target.value,selMonth)} style={selStyle}>
                          <option value="">Year</option>
                          {years.map(y=><option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                    );
                  })()}
                  <select value={enr.status||"Active"} onChange={e=>updateEnr({status:e.target.value})} style={{padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                    <option>Active</option><option>Pending</option><option>On Leave</option><option>Completed</option><option>Withdrawn</option>
                  </select>
                  {(form.enrollments||[]).length > 1
                    ? <button className="btn-icon" onClick={()=>setForm(f=>({...f,enrollments:(f.enrollments||[]).filter((_,j)=>j!==i)}))} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button>
                    : <div style={{width:24}}/>}
                </div>
                {/* Per-enrollment fee section */}
                <div style={{padding:"12px 14px",background:"var(--bg-raised,var(--raised))",borderTop:"0.5px solid var(--border)"}}>
                  {(() => {
                    const prog = data.programs?.find(p=>p.id===enr.programId);
                    const be = (data.billingEntities||[]).find(b=>b.id===prog?.billingEntityId);
                    const enrCurrency = enr.currency || "THB";
                    const currSym = {THB:"฿",HKD:"HK$",USD:"$",GBP:"£",EUR:"€",MYR:"RM"}[enrCurrency]||enrCurrency;
                    const setCurrency = (v) => updateEnr({currency:v});
                    return (<>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                    <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.04em"}}>Fee Scheme — {progName}</div>
                    <div style={{display:"flex",alignItems:"center",gap:6}}>
                      <label style={{fontSize:11,color:"var(--text-muted)"}}>Currency</label>
                      <select value={enrCurrency} onChange={e=>setCurrency(e.target.value)} style={{padding:"4px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:12,fontFamily:"var(--font-body)"}}>
                        <option value="THB">THB (฿)</option><option value="HKD">HKD (HK$)</option><option value="USD">USD ($)</option><option value="GBP">GBP (£)</option><option value="MYR">MYR (RM)</option>
                      </select>
                      {be && enrCurrency !== be.currency && <span style={{fontSize:10,color:"var(--accent-amber)",fontWeight:600}}>≠ {be.currency}</span>}
                    </div>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                    <div>
                      <label style={{fontSize:12,color:"var(--text-secondary)",display:"block",marginBottom:4}}>Application Fee ({currSym})</label>
                      <input type="number" value={enr.applicationFee||""} onChange={e=>updateEnr({applicationFee:e.target.value})} placeholder="0" style={{width:"100%",padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
                    </div>
                    <div style={{display:"flex",alignItems:"flex-end",paddingBottom:2}}>
                      <span style={{fontSize:12,color:"var(--text-muted)"}}>
                        {(appFee + instTotal) > 0 ? `Total: ${currSym}${(appFee+instTotal).toLocaleString()}` : "Enter amounts below"}
                      </span>
                    </div>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                    <span style={{fontSize:12,color:"var(--text-secondary)",fontWeight:500}}>Installments</span>
                    <div style={{display:"flex",gap:4,alignItems:"center"}}>
                      {(data.feeSchemeTemplates||[]).length > 0 && (
                        <select onChange={e=>{
                          const tpl = (data.feeSchemeTemplates||[]).find(t=>t.id===e.target.value);
                          if (!tpl) return;
                          updateEnr({applicationFee:tpl.applicationFee||"",installments:tpl.installments.map(inst=>({amount:inst.amount,dueDate:""}))});
                          e.target.value="";
                        }} style={{padding:"4px 8px",background:"var(--accent-blue-soft)",border:"1px solid var(--accent-blue)",borderRadius:6,fontSize:11,color:"var(--accent-blue)",fontWeight:600,cursor:"pointer"}}>
                          <option value="">Apply Template...</option>
                          {(data.feeSchemeTemplates||[]).map(t=><option key={t.id} value={t.id}>{t.name} ({t.installments.length} installments)</option>)}
                        </select>
                      )}
                      <button className="btn btn-sm btn-ghost" onClick={()=>updateEnr({installments:[...(enr.installments||[]),{amount:"",dueDate:""}]})} style={{fontSize:11}}><Icon name="plus" size={11}/>Add</button>
                    </div>
                  </div>
                  {(enr.installments||[]).map((inst,j)=>(
                    <div key={j} style={{display:"flex",gap:8,marginBottom:6,alignItems:"center"}}>
                      <span style={{fontSize:11,color:"var(--text-muted)",minWidth:18,textAlign:"right"}}>{j+1}.</span>
                      <input type="number" placeholder={`Amount ${currSym}`} value={inst.amount||""} onChange={e=>{const ins=[...(enr.installments||[])];ins[j]={...ins[j],amount:e.target.value};updateEnr({installments:ins});}} style={{flex:1,padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
                      <input type="date" value={inst.dueDate||""} onChange={e=>{const ins=[...(enr.installments||[])];ins[j]={...ins[j],dueDate:e.target.value};updateEnr({installments:ins});}} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
                      {(enr.installments||[]).length > 1 && <button className="btn-icon" onClick={()=>updateEnr({installments:(enr.installments||[]).filter((_,k)=>k!==j)})} style={{color:"var(--accent-rose)",flexShrink:0}}><Icon name="trash" size={13}/></button>}
                    </div>
                  ))}
                  {i===0 && <div style={{fontSize:11,color:"var(--text-muted)",marginTop:6}}>★ Primary program — fees above apply to billing reports.</div>}
                  {be && enrCurrency !== be.currency && <div style={{fontSize:11,color:"var(--accent-amber)",marginTop:4}}>⚠ Fees entered in {enrCurrency} — will be converted to {be.currency} for accounting (JE).</div>}
                </>);
                  })()}
                </div>
              </div>
            );
          })}
          {(form.enrollments||[]).length === 0 && <div style={{fontSize:12,color:"var(--accent-rose)",marginBottom:8}}>At least one program enrollment is required.</div>}

          <hr className="divider" />
          {/* Structured Document Checklist */}
          {(() => {
            const primaryEnr = (form.enrollments||[])[0];
            const prog = data.programs?.find(p=>p.id===primaryEnr?.programId);
            const ab = data.awardBodies?.find(a=>a.id===prog?.awardBodyId);
            const reqDocs = (prog?.requiredDocs?.length > 0 ? prog.requiredDocs : ab?.requiredDocs) || [];
            const docs = form.documents || [];
            const getDoc = (docId) => docs.find(d => d.docId === docId);
            const handleDocFile = (docId, label, file) => {
              if (!file) return;
              if (file.size > 5*1024*1024) { alert(file.name+" exceeds 5MB"); return; }
              const reader = new FileReader();
              reader.onload = ev => {
                const newDoc = { docId, label, name: file.name, size: file.size, type: file.type, data: ev.target.result, uploadedAt: new Date().toISOString() };
                setForm(f => ({ ...f, documents: [...(f.documents||[]).filter(d=>d.docId!==docId), newDoc] }));
              };
              reader.readAsDataURL(file);
            };
            const removeDoc = (docId) => setForm(f => ({ ...f, documents: (f.documents||[]).filter(d=>d.docId!==docId) }));
            const uploadedCount = reqDocs.filter(d => getDoc(d.id)).length;
            const missingCount = reqDocs.length - uploadedCount;
            return (
              <div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                  <label style={{fontSize:13,color:"var(--text-secondary)",fontWeight:600}}>Required Documents {prog ? `\u2014 ${prog.name}` : ""}</label>
                  {reqDocs.length > 0 && <span style={{fontSize:11,fontWeight:600,color:missingCount>0?"var(--accent-amber)":"var(--accent-emerald)"}}>{uploadedCount}/{reqDocs.length} uploaded{missingCount>0?` \u00b7 ${missingCount} missing`:""}</span>}
                </div>
                {reqDocs.length > 0 ? reqDocs.map(doc => {
                  const uploaded = getDoc(doc.id);
                  return (
                    <div key={doc.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:8,border:`1.5px solid ${uploaded?"var(--accent-emerald)":"var(--border)"}`,background:uploaded?"rgba(16,185,129,0.04)":"var(--bg-surface)",marginBottom:6}}>
                      <span style={{fontSize:14,flexShrink:0}}>{uploaded?"\u2705":"\ud83d\udcc4"}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:600,color:"var(--text-primary)"}}>{doc.label}</div>
                        {uploaded
                          ? <div style={{fontSize:11,color:"var(--text-muted)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{uploaded.name} \u00b7 {Math.round(uploaded.size/1024)}KB</div>
                          : doc.hint && <div style={{fontSize:11,color:"var(--text-muted)"}}>{doc.hint}</div>
                        }
                      </div>
                      <div style={{display:"flex",gap:6,alignItems:"center",flexShrink:0}}>
                        {uploaded && <>
                          <button className="btn-icon" title="View" onClick={()=>openDataUrlInNewTab(uploaded.data,uploaded.name)} style={{fontSize:11}}>\ud83d\udc41</button>
                          <button className="btn-icon" title="Download" onClick={()=>downloadDataUrl(uploaded.data,uploaded.name)} style={{color:"var(--accent-blue)",fontSize:11}}>\u2193</button>
                        </>}
                        <label style={{padding:"5px 12px",background:uploaded?"var(--bg-surface)":"var(--accent-blue-soft)",border:`1px solid ${uploaded?"var(--border)":"var(--accent-blue)"}`,borderRadius:6,fontSize:11,fontWeight:600,color:uploaded?"var(--text-muted)":"var(--accent-blue)",cursor:"pointer",whiteSpace:"nowrap"}}>
                          {uploaded?"Replace":"Upload"}
                          <input type="file" style={{display:"none"}} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={e=>{handleDocFile(doc.id,doc.label,e.target.files[0]);e.target.value="";}}/>
                        </label>
                        {uploaded && <button className="btn-icon" onClick={()=>removeDoc(doc.id)} style={{color:"var(--accent-rose)",fontSize:11}}>\u2715</button>}
                      </div>
                    </div>
                  );
                }) : <div style={{fontSize:12,color:"var(--text-muted)",fontStyle:"italic",marginBottom:8}}>Select a program above to see required documents.</div>}
                {/* Additional documents */}
                <div style={{marginTop:12}}>
                  <FileUpload
                    files={(form.documents||[]).filter(d=>!d.docId)}
                    onChange={otherDocs=>setForm(f=>({...f,documents:[...(f.documents||[]).filter(d=>d.docId),...otherDocs]}))}
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    label="Other Documents"
                    hint="Any additional supporting documents \u2014 up to 5MB each"
                  />
                </div>
              </div>
            );
          })()}
        </PagePanel>
      )}
    </div>
  );
}
