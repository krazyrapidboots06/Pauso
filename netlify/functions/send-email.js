/**
 * Netlify Function: send-email
 * Uses Resend API to send transactional emails
 * Env var required: RESEND_API_KEY
 * From address: noreply@updates.advex.com.hk (verified in Resend)
 */

export default async (req, context) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  const RESEND_API_KEY = Netlify.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), { status: 500 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
  }

  const { type, application, recipients, staffEmails, partnerEmails, missingDocs, receivedDocs, reviewNote, agencyInfo } = body;

  if (!type || !application || !recipients || recipients.length === 0) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
  }

  const FROM = "ADVEX Admissions <noreply@updates.advex.com.hk>";
  const fullName = `${application.firstName} ${application.lastName}`;
  const ref = application.ref || application.id || "—";
  const program = application.programName || "—";
  const awardBody = application.awardBodyName || "—";
  const intake = application.intake || "—";

  let subject = "";
  let html = "";

  const baseStyle = `
    font-family: Arial, Helvetica, sans-serif;
    max-width: 600px;
    margin: 0 auto;
    color: #1E293B;
  `;
  const headerBg = `background: #1E2D5A; padding: 28px 32px;`;
  const bodyPad = `padding: 28px 32px;`;
  const badge = (text, color) => `<span style="display:inline-block;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;background:${color}20;color:${color}">${text}</span>`;
  const infoRow = (label, value) => `
    <tr>
      <td style="padding:8px 0;font-size:13px;color:#64748B;width:140px">${label}</td>
      <td style="padding:8px 0;font-size:13px;color:#1E293B;font-weight:500">${value}</td>
    </tr>`;
  const footer = `
    <div style="padding:20px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8;text-align:center">
      ADVEX Management School · Information Management System<br>
      This is an automated message. Do not reply to this email.
    </div>`;

  // ─── EMAIL TYPES ───────────────────────────────────────────────

  if (type === "new_application") {
    // To: admission + partnership staff + partner
    subject = `[New Application] ${fullName} — ${program} (${ref})`;
    const docStatus = Number(application.docCount) > 0
      ? badge(`${application.docCount} document(s) uploaded`, "#10B981")
      : badge("No documents yet", "#F59E0B");

    const missingList = missingDocs && missingDocs.length > 0
      ? `<div style="margin-top:16px;padding:14px 16px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px">
          <div style="font-size:13px;font-weight:600;color:#92400E;margin-bottom:8px">⚠ Missing Documents</div>
          <ul style="margin:0;padding-left:18px;color:#78350F;font-size:13px">
            ${missingDocs.map(d => `<li>${d}</li>`).join("")}
          </ul>
        </div>`
      : "";

    html = `<div style="${baseStyle}">
      <div style="${headerBg}">
        <div style="color:#fff;font-size:20px;font-weight:700">New Application Received</div>
        <div style="color:#93C5FD;font-size:13px;margin-top:4px">${new Date().toLocaleString("en-GB",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"})}</div>
      </div>
      <div style="${bodyPad}">
        <div style="font-size:22px;font-weight:700;margin-bottom:4px">${fullName}</div>
        <div style="margin-bottom:20px">${docStatus}</div>
        <table style="width:100%;border-collapse:collapse">
          ${infoRow("Reference", `<code style="background:#EFF6FF;padding:2px 8px;border-radius:4px;color:#3B82F6">${ref}</code>`)}
          ${infoRow("Program", program)}
          ${infoRow("Award Body", awardBody)}
          ${infoRow("Intake", intake)}
          ${infoRow("Email", application.email || "—")}
          ${infoRow("Phone", application.phone || "—")}
          ${infoRow("Nationality", application.nationality || "—")}
          ${application.agencyName ? infoRow("Partner/Agency", application.agencyName) : ""}
        </table>
        ${missingList}
        <div style="margin-top:24px">
          <a href="https://sms.advex.ac.th" style="display:inline-block;padding:12px 28px;background:#1E2D5A;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600">
            Open in SMS System →
          </a>
        </div>
      </div>
      ${footer}
    </div>`;
  }

  else if (type === "status_changed") {
    const isApproved = application.status === "approved" || application.status === "converted";
    const isRejected = application.status === "rejected";
    const statusLabel = isApproved ? "Approved ✓" : isRejected ? "Rejected" : application.status;
    const statusColor = isApproved ? "#10B981" : isRejected ? "#EF4444" : "#F59E0B";

    subject = `[Application ${statusLabel}] ${fullName} — ${program} (${ref})`;
    html = `<div style="${baseStyle}">
      <div style="background:${statusColor};padding:28px 32px">
        <div style="color:#fff;font-size:20px;font-weight:700">Application ${statusLabel}</div>
        <div style="color:#fff;opacity:0.8;font-size:13px;margin-top:4px">${new Date().toLocaleString("en-GB",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"})}</div>
      </div>
      <div style="${bodyPad}">
        <div style="font-size:22px;font-weight:700;margin-bottom:16px">${fullName}</div>
        <table style="width:100%;border-collapse:collapse">
          ${infoRow("Reference", `<code style="background:#EFF6FF;padding:2px 8px;border-radius:4px;color:#3B82F6">${ref}</code>`)}
          ${infoRow("Program", program)}
          ${infoRow("Intake", intake)}
          ${infoRow("New Status", badge(statusLabel, statusColor))}
        </table>
        ${reviewNote ? `<div style="margin-top:16px;padding:14px 16px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:13px;color:#475569"><strong>Note:</strong> ${reviewNote}</div>` : ""}
        <div style="margin-top:24px">
          <a href="https://sms.advex.ac.th" style="display:inline-block;padding:12px 28px;background:#1E2D5A;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600">
            Open in SMS System →
          </a>
        </div>
      </div>
      ${footer}
    </div>`;
  }

  else if (type === "docs_complete") {
    subject = `[Documents Complete] ${fullName} — ${program} (${ref})`;
    html = `<div style="${baseStyle}">
      <div style="background:#059669;padding:28px 32px">
        <div style="color:#fff;font-size:20px;font-weight:700">All Documents Received ✓</div>
        <div style="color:#A7F3D0;font-size:13px;margin-top:4px">${new Date().toLocaleString("en-GB",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"})}</div>
      </div>
      <div style="${bodyPad}">
        <div style="font-size:22px;font-weight:700;margin-bottom:16px">${fullName}</div>
        <table style="width:100%;border-collapse:collapse">
          ${infoRow("Reference", `<code style="background:#EFF6FF;padding:2px 8px;border-radius:4px;color:#3B82F6">${ref}</code>`)}
          ${infoRow("Program", program)}
          ${infoRow("Intake", intake)}
        </table>
        <div style="margin-top:16px;padding:14px 16px;background:#F0FDF4;border:1px solid #A7F3D0;border-radius:8px;font-size:13px;color:#065F46">
          All required documents have been uploaded and are ready for review.
        </div>
        <div style="margin-top:24px">
          <a href="https://sms.advex.ac.th" style="display:inline-block;padding:12px 28px;background:#1E2D5A;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600">
            Review Application →
          </a>
        </div>
      </div>
      ${footer}
    </div>`;
  }

  else if (type === "docs_missing") {
    subject = `[Action Required] Missing Documents — ${fullName} (${ref})`;
    html = `<div style="${baseStyle}">
      <div style="background:#D97706;padding:28px 32px">
        <div style="color:#fff;font-size:20px;font-weight:700">Documents Still Required</div>
        <div style="color:#FDE68A;font-size:13px;margin-top:4px">${new Date().toLocaleString("en-GB",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"})}</div>
      </div>
      <div style="${bodyPad}">
        <div style="font-size:22px;font-weight:700;margin-bottom:16px">${fullName}</div>
        <table style="width:100%;border-collapse:collapse">
          ${infoRow("Reference", `<code style="background:#EFF6FF;padding:2px 8px;border-radius:4px;color:#3B82F6">${ref}</code>`)}
          ${infoRow("Program", program)}
          ${infoRow("Award Body", awardBody)}
        </table>
        ${missingDocs && missingDocs.length > 0 ? `
        <div style="margin-top:16px;padding:14px 16px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px">
          <div style="font-size:13px;font-weight:600;color:#92400E;margin-bottom:8px">The following documents are still required:</div>
          <ul style="margin:0;padding-left:18px;color:#78350F;font-size:13px;line-height:1.8">
            ${missingDocs.map(d => `<li>${d}</li>`).join("")}
          </ul>
        </div>
        <div style="margin-top:14px;font-size:13px;color:#64748B">
          Please send documents to <a href="mailto:admission@advex.ac.th" style="color:#3B82F6">admission@advex.ac.th</a> with your reference number <strong>${ref}</strong>.
        </div>` : ""}
      </div>
      ${footer}
    </div>`;
  }

  else if (type === "application_confirmation") {
    subject = `Your Application to ADVEX — Reference ${ref}`;

    const receivedList = receivedDocs && receivedDocs.length > 0
      ? receivedDocs.map(d => `<li style="padding:3px 0">✅ ${d}</li>`).join("")
      : `<li style="padding:3px 0;color:#94A3B8">No documents uploaded yet</li>`;

    const missingList = missingDocs && missingDocs.length > 0
      ? missingDocs.map(d => `<li style="padding:3px 0">⬜ ${d}</li>`).join("")
      : "";

    html = `<div style="${baseStyle}">
      <div style="${headerBg}">
        <div style="color:#fff;font-size:20px;font-weight:700">Application Received</div>
        <div style="color:#93C5FD;font-size:13px;margin-top:4px">Thank you for applying to ADVEX Management School</div>
      </div>
      <div style="${bodyPad}">
        <div style="font-size:18px;font-weight:700;margin-bottom:16px">Dear ${application.firstName},</div>
        <p style="font-size:14px;color:#475569;line-height:1.7;margin:0 0 20px">
          Your application for <strong>${program} (${awardBody})</strong> has been received and is now under review.
        </p>

        <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:16px 20px;margin-bottom:20px;text-align:center">
          <div style="font-size:12px;color:#64748B;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Your Reference Number</div>
          <div style="font-size:24px;font-weight:700;color:#1E40AF;font-family:monospace">${ref}</div>
          <div style="font-size:12px;color:#64748B;margin-top:4px">Please keep this number for all correspondence</div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
          ${infoRow("Program", `${program} (${awardBody})`)}
          ${infoRow("Intake", intake)}
          ${infoRow("Reference", ref)}
        </table>

        ${receivedDocs && receivedDocs.length > 0 ? `
        <div style="margin-bottom:12px">
          <div style="font-size:13px;font-weight:600;color:#065F46;margin-bottom:6px">✅ Documents Received</div>
          <ul style="margin:0;padding-left:18px;color:#065F46;font-size:13px;line-height:1.8">${receivedList}</ul>
        </div>` : ""}

        ${missingDocs && missingDocs.length > 0 ? `
        <div style="padding:14px 16px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;margin-bottom:20px">
          <div style="font-size:13px;font-weight:600;color:#92400E;margin-bottom:6px">⚠ Documents Still Required</div>
          <ul style="margin:0;padding-left:18px;color:#78350F;font-size:13px;line-height:1.8">${missingList}</ul>
        </div>` : ""}

        <p style="font-size:14px;color:#475569;line-height:1.7;margin:0 0 12px">
          You can upload additional documents directly through our portal:
        </p>
        <div style="margin-bottom:8px">
          <a href="https://sms.advex.ac.th" style="display:inline-block;padding:12px 28px;background:#1E2D5A;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600">
            Upload Documents →
          </a>
        </div>
        <ol style="font-size:13px;color:#64748B;line-height:2;margin:8px 0 0;padding-left:18px">
          <li>Click <strong>"Upload Documents"</strong></li>
          <li>Enter your Reference Number: <strong>${ref}</strong></li>
          <li>Enter your email address</li>
          <li>Upload your documents</li>
        </ol>

        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:13px;color:#64748B">
          Questions? Contact us at <a href="mailto:admission@advex.ac.th" style="color:#3B82F6">admission@advex.ac.th</a>
        </div>
      </div>
      ${footer}
    </div>`;
  }

  else if (type === "application_confirmation_agent") {
    subject = `Your Application to ADVEX — ${program} (${awardBody})`;
    const partnerName = agencyInfo?.name || application.agencyName || "your collaborative partner";
    const contactPerson = agencyInfo?.contact || "";
    const contactEmail = agencyInfo?.email || (partnerEmails && partnerEmails.length > 0 ? partnerEmails[0] : "");
    const contactPhone = agencyInfo?.phone || "";

    const contactLines = [
      contactPerson ? `<strong>${contactPerson}</strong>` : "",
      contactEmail ? `<a href="mailto:${contactEmail}" style="color:#3B82F6">${contactEmail}</a>` : "",
      contactPhone ? `<a href="tel:${contactPhone.replace(/\s/g,"")}" style="color:#3B82F6">${contactPhone}</a>` : "",
    ].filter(Boolean).join(" · ");

    html = `<div style="${baseStyle}">
      <div style="${headerBg}">
        <div style="color:#fff;font-size:20px;font-weight:700">Application Received</div>
        <div style="color:#93C5FD;font-size:13px;margin-top:4px">Thank you for applying to ADVEX Management School</div>
      </div>
      <div style="${bodyPad}">
        <div style="font-size:18px;font-weight:700;margin-bottom:16px">Dear ${application.firstName},</div>
        <p style="font-size:14px;color:#475569;line-height:1.7;margin:0 0 20px">
          Your application for <strong>${program} (${awardBody})</strong> has been received and is now under review.
        </p>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
          ${infoRow("Program", `${program} (${awardBody})`)}
          ${infoRow("Intake", intake)}
          ${infoRow("Submitted via", `ADVEX Collaborative Partner (${partnerName})`)}
        </table>

        <div style="padding:16px 20px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;margin-bottom:20px">
          <div style="font-size:14px;font-weight:600;color:#1E40AF;margin-bottom:8px">📋 Document submission</div>
          <p style="font-size:13px;color:#475569;line-height:1.7;margin:0 0 10px">
            If any additional documents are required, please submit them through your ADVEX Collaborative Partner <strong>${partnerName}</strong>. Your collaborative partner will upload them to our system on your behalf.
          </p>
          ${contactLines ? `<div style="font-size:13px;color:#1E40AF;margin-top:8px;padding-top:8px;border-top:1px solid #BFDBFE">Contact: ${contactLines}</div>` : ""}
        </div>

        ${missingDocs && missingDocs.length > 0 ? `
        <div style="padding:14px 16px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;margin-bottom:20px">
          <div style="font-size:13px;font-weight:600;color:#92400E;margin-bottom:6px">⚠ Documents still required</div>
          <ul style="margin:0;padding-left:18px;color:#78350F;font-size:13px;line-height:1.8">
            ${missingDocs.map(d => `<li>${d}</li>`).join("")}
          </ul>
        </div>` : ""}

        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:13px;color:#64748B">
          Questions? Contact us at <a href="mailto:admission@advex.ac.th" style="color:#3B82F6">admission@advex.ac.th</a>
        </div>
      </div>
      ${footer}
    </div>`;
  }

  else {
    return new Response(JSON.stringify({ error: "Unknown email type" }), { status: 400 });
  }

  // ─── SEND VIA RESEND ───────────────────────────────────────────
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        reply_to: "admission@advex.ac.th",
        to: recipients,
        subject,
        html,
      }),
    });

    const result = await res.json();
    if (!res.ok) {
      console.error("Resend error:", result);
      return new Response(JSON.stringify({ error: result.message || "Send failed" }), { status: 500 });
    }

    return new Response(JSON.stringify({ success: true, id: result.id, recipients }), { status: 200 });
  } catch (err) {
    console.error("Function error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};

export const config = { path: "/api/send-email" };
