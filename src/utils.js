// utils.js — Shared utility functions for ADVEX SMS

// genId lives in lib/id.js (browser+Node safe). Re-exported here for backward compat.
export { genId } from "./lib/id.js";

export const formatCurrency = (n) => "\u0E3F" + Number(n).toLocaleString();

// Check if an email is already used by another student.
// Returns the conflicting student or null if email is available.
// excludeId: skip this student (for edit mode)
export const findStudentByEmail = (students, email, excludeId) => {
  if (!email || !email.trim()) return null;
  const emailLc = email.trim().toLowerCase();
  return (students || []).find(s => {
    if (excludeId && s.id === excludeId) return false;
    const emails = [s.email, s.personalEmail, s.schoolEmail].filter(Boolean).map(e => e.toLowerCase());
    return emails.includes(emailLc);
  }) || null;
};

// Human-readable file size (e.g. "3.2 MB")
export const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
};

/* ───────────── File download helpers ─────────────
   Works with base64 data URLs stored in Netlify Blobs
   (student docs, application docs, payment slips, etc.) */

// Programmatically download a base64 data URL as a file
export const downloadDataUrl = (dataUrl, filename) => {
  if (!dataUrl) { alert("No file data available to download."); return; }
  try {
    // For base64 data URLs, convert to Blob first — more reliable across browsers
    // (esp. Safari iOS which sometimes ignores the download attribute on data: URIs)
    if (dataUrl.startsWith("data:")) {
      const [meta, b64] = dataUrl.split(",");
      const mime = (meta.match(/data:([^;]+)/) || [, "application/octet-stream"])[1];
      const bytes = atob(b64);
      const arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "download";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      // Regular URL — just trigger an anchor click
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = filename || "download";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  } catch (e) {
    alert("Download failed: " + e.message);
  }
};

// Open a base64 data URL (PDF or image) in a new browser tab for viewing
export const openDataUrlInNewTab = (dataUrl, filename) => {
  if (!dataUrl) { alert("No file data available to view."); return; }
  try {
    // Convert base64 → blob → object URL so the new tab gets a clean blob: URL
    // (data: URIs in new-tab navigation are blocked by Chrome since 2017)
    if (dataUrl.startsWith("data:")) {
      const [meta, b64] = dataUrl.split(",");
      const mime = (meta.match(/data:([^;]+)/) || [, "application/octet-stream"])[1];
      const bytes = atob(b64);
      const arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (!w) { alert("Please allow pop-ups to view this file."); URL.revokeObjectURL(url); return; }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } else {
      window.open(dataUrl, "_blank", "noopener,noreferrer");
    }
  } catch (e) {
    alert("Could not open file: " + e.message);
  }
};

export const printPaymentSchedulePDF = (rows, data) => {
  const fmtCur = n => `฿${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  const rowsHtml = rows.map(row => {
    const fees = row.upcoming;
    if (fees.length === 0) return `<tr><td colspan="8" style="padding:10px;color:#888;font-style:italic">${row.agency.name} — all fees paid</td></tr>`;
    return fees.map((f,i) => {
      const stu = row.studs.find(s=>s.id===f.studentId);
      const prog = data.programs?.find(p=>p.id===f.programId);
      const bal = f.amount-f.paid;
      const isFirst = i===0;
      return `<tr style="border-bottom:0.5px solid #eee">
        ${isFirst?`<td rowspan="${fees.length}" style="padding:8px 10px;font-weight:600;color:#333;vertical-align:top;border-right:1px solid #eee">${row.agency.name}</td>`:""}
        <td style="padding:6px 10px;color:#333">${stu?`${stu.firstName} ${stu.lastName}`:f.studentId}</td>
        <td style="padding:6px 10px;color:#666;font-size:12px">${prog?.name||"—"}</td>
        <td style="padding:6px 10px">${f.description}</td>
        <td style="padding:6px 10px;text-align:right">${fmtCur(f.amount)}</td>
        <td style="padding:6px 10px;text-align:right;color:#16a34a">${fmtCur(f.paid)}</td>
        <td style="padding:6px 10px;text-align:right;font-weight:600;color:${bal>0?"#d97706":"#16a34a"}">${fmtCur(bal)}</td>
        <td style="padding:6px 10px;font-size:12px;color:${f.status==="Overdue"?"#dc2626":"#666"}">${f.dueDate||"—"} <span style="font-weight:600">${f.status}</span></td>
      </tr>`;
    }).join("");
  }).join("");
  const totalBal = rows.reduce((s,r)=>s+r.balance,0);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Partner Payment Schedule</title>
  <style>body{font-family:Arial,sans-serif;margin:0;padding:24px;color:#333}h1{font-size:20px;margin:0 0 4px}p{font-size:12px;color:#666;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f3f4f6;padding:8px 10px;text-align:left;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #ddd}tr:hover{background:#fafafa}.total{margin-top:16px;text-align:right;font-size:14px;font-weight:600}@media print{body{padding:12px}}</style>
  </head><body>
  <h1>Partner Payment Schedule</h1>
  <p>Generated: ${printDate}</p>
  <table><thead><tr><th>Partner</th><th>Student</th><th>Program</th><th>Description</th><th style="text-align:right">Amount</th><th style="text-align:right">Paid</th><th style="text-align:right">Balance</th><th>Due / Status</th></tr></thead>
  <tbody>${rowsHtml}</tbody></table>
  <div class="total">Total Outstanding: ${fmtCur(totalBal)}</div>
  <script>window.onload=()=>{window.print();}</script></body></html>`;
  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups for this site to print the report."); return; }
  w.document.write(html); w.document.close();
};
