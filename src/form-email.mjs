/**
 * ADVEX SMS — Form Email Function
 * ────────────────────────────────
 * Handles OTP verification and confirmation emails for Dynamic Forms.
 * Uses Resend API. OTP stored in Netlify Blobs (sms-otp store).
 *
 * Actions:
 *   send-otp         → Generate 6-digit code, store in Blobs, email to user
 *   verify-otp       → Check code validity (10 min expiry)
 *   send-confirmation → Send submission receipt to user + CC support
 *
 * Env vars: RESEND_API_KEY
 */

const OTP_STORE = "sms-otp";
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const FROM = "ADVEX SMS <noreply@updates.advex.com.hk>";
const SUPPORT_CC = "support@advex.ac.th";
const PAYMENT_CC = ["finance@advex.ac.th", "admission@advex.ac.th"];

// ── Blobs helper ──
function getBlobsConfig() {
  const ctx = process.env.NETLIFY_BLOBS_CONTEXT;
  if (!ctx) throw new Error("NETLIFY_BLOBS_CONTEXT not available");
  const { token, siteID, edgeURL } = JSON.parse(Buffer.from(ctx, "base64").toString("utf-8"));
  const base = edgeURL ? `${edgeURL}/${siteID}/${OTP_STORE}` : `https://api.netlify.com/api/v1/sites/${siteID}/blobs/${OTP_STORE}`;
  return { base, token };
}

async function storeOTP(email, code) {
  const { base, token } = getBlobsConfig();
  const key = `otp-${Buffer.from(email.toLowerCase()).toString("base64url")}`;
  const data = JSON.stringify({ code, email: email.toLowerCase(), expiresAt: Date.now() + OTP_EXPIRY_MS, attempts: 0 });
  await fetch(`${base}/${key}`, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: data });
}

async function getOTP(email) {
  const { base, token } = getBlobsConfig();
  const key = `otp-${Buffer.from(email.toLowerCase()).toString("base64url")}`;
  const res = await fetch(`${base}/${key}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  return await res.json();
}

async function deleteOTP(email) {
  const { base, token } = getBlobsConfig();
  const key = `otp-${Buffer.from(email.toLowerCase()).toString("base64url")}`;
  await fetch(`${base}/${key}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
}

// ── Resend helper ──
async function sendEmail(apiKey, to, subject, html, cc) {
  const payload = { from: FROM, to: Array.isArray(to) ? to : [to], subject, html };
  if (cc) payload.cc = Array.isArray(cc) ? cc : [cc];
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.message || "Resend error");
  return result;
}

// ── Generate 6-digit code ──
function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// ── HTML templates ──
const baseCSS = `font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1E293B;`;
const headerHTML = `<div style="background:#1E2D5A;padding:24px 32px;text-align:center"><span style="font-size:18px;font-weight:700;color:#fff">ADVEX Management School</span></div>`;
const footerHTML = `<div style="padding:16px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8;text-align:center">ADVEX Management School · School Management System<br>This is an automated message — please do not reply.</div>`;

function otpEmailHTML(code, formTitle) {
  return `<div style="${baseCSS}">
    ${headerHTML}
    <div style="padding:32px">
      <h2 style="font-size:18px;color:#1E293B;margin:0 0 8px">Verification Code</h2>
      <p style="font-size:14px;color:#64748B;margin:0 0 24px">You requested to submit: <strong>${formTitle}</strong></p>
      <div style="text-align:center;padding:24px;background:#F0F9FF;border-radius:12px;margin:0 0 24px">
        <div style="font-size:11px;color:#64748B;margin:0 0 8px">Your verification code</div>
        <div style="font-size:36px;font-weight:700;color:#3B82F6;letter-spacing:8px">${code}</div>
        <div style="font-size:12px;color:#94A3B8;margin:8px 0 0">Valid for 10 minutes</div>
      </div>
      <p style="font-size:13px;color:#64748B">If you did not request this code, please ignore this email.</p>
    </div>
    ${footerHTML}
  </div>`;
}

function confirmationEmailHTML(formTitle, submissionId, submittedData, submittedAt) {
  const rows = Object.entries(submittedData)
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && typeof v !== "object")
    .map(([k, v]) => `<tr><td style="padding:6px 12px;font-size:12px;color:#64748B;border-bottom:1px solid #F1F5F9;width:160px">${k}</td><td style="padding:6px 12px;font-size:13px;color:#1E293B;border-bottom:1px solid #F1F5F9">${typeof v === "boolean" ? (v ? "✓" : "✗") : String(v)}</td></tr>`)
    .join("");
  const date = new Date(submittedAt).toLocaleString("th-TH", { dateStyle: "long", timeStyle: "short" });
  return `<div style="${baseCSS}">
    ${headerHTML}
    <div style="padding:32px">
      <h2 style="font-size:18px;color:#1E293B;margin:0 0 4px">Form Received ✓</h2>
      <p style="font-size:14px;color:#64748B;margin:0 0 24px">We have received your submission. Thank you!</p>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:16px;margin:0 0 20px">
        <div style="font-size:14px;font-weight:600;color:#1E293B;margin:0 0 4px">${formTitle}</div>
        <div style="font-size:12px;color:#94A3B8">Reference: ${submissionId} · ${date}</div>
      </div>
      <table style="width:100%;border-collapse:collapse">${rows}</table>
      <p style="font-size:13px;color:#64748B;margin:20px 0 0">Our team will review your submission and contact you if needed.</p>
      <p style="font-size:12px;color:#94A3B8;margin:8px 0 0">If you have any questions, please contact support@advex.ac.th</p>
    </div>
    ${footerHTML}
  </div>`;
}

function adminNotifyHTML(formTitle, submissionId, submitterName, submitterEmail, submittedAt) {
  const date = new Date(submittedAt).toLocaleString("th-TH", { dateStyle: "long", timeStyle: "short" });
  return `<div style="${baseCSS}">
    ${headerHTML}
    <div style="padding:32px">
      <h2 style="font-size:18px;color:#1E293B;margin:0 0 8px">📋 New Form Submission</h2>
      <div style="background:#F0F9FF;border:1px solid #BFDBFE;border-radius:10px;padding:16px;margin:0 0 16px">
        <div style="font-size:15px;font-weight:600;color:#1E293B">${formTitle}</div>
        <div style="font-size:12px;color:#64748B;margin:4px 0 0">Ref: ${submissionId} · ${date}</div>
      </div>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:6px 0;font-size:13px;color:#64748B;width:100px">From:</td><td style="padding:6px 0;font-size:13px;font-weight:500;color:#1E293B">${submitterName}</td></tr>
        <tr><td style="padding:6px 0;font-size:13px;color:#64748B">Email:</td><td style="padding:6px 0;font-size:13px;color:#1E293B">${submitterEmail}</td></tr>
      </table>
      <p style="margin:16px 0 0"><a href="https://sms.advex.ac.th" style="display:inline-block;padding:10px 24px;background:#3B82F6;color:#fff;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600">View in SMS →</a></p>
    </div>
    ${footerHTML}
  </div>`;
}

// ═══════════════════════════════════════════
// MAIN HANDLER
// ═══════════════════════════════════════════
export default async (req) => {
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });

  const RESEND_API_KEY = Netlify.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), { status: 500 });

  let body;
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 }); }

  const { action } = body;

  try {
    // ── SEND OTP ──
    if (action === "send-otp") {
      const { email, formTitle } = body;
      if (!email) return new Response(JSON.stringify({ error: "Email required" }), { status: 400 });
      const code = generateCode();
      await storeOTP(email, code);
      await sendEmail(RESEND_API_KEY, email, `[ADVEX] Verification Code: ${code}`, otpEmailHTML(code, formTitle || "Form Submission"));
      return Response.json({ ok: true, message: "OTP sent" });
    }

    // ── VERIFY OTP ──
    if (action === "verify-otp") {
      const { email, code, purpose } = body;
      if (!email || !code) return new Response(JSON.stringify({ error: "Email and code required" }), { status: 400 });
      const stored = await getOTP(email);
      if (!stored) return Response.json({ ok: false, error: "No OTP found. Please request a new code." });
      if (Date.now() > stored.expiresAt) {
        await deleteOTP(email);
        return Response.json({ ok: false, error: "Code expired. Please request a new one." });
      }
      if (stored.code !== code.trim()) {
        return Response.json({ ok: false, error: "Invalid code. Please try again." });
      }
      await deleteOTP(email);

      // If purpose is "payment", issue a 30-min session token for payment-portal API
      if (purpose === "payment") {
        const token = `pst-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
        const sessionKeyName = `paysession-${Buffer.from(email.toLowerCase()).toString("base64url")}`;
        const sessionData = JSON.stringify({ token, email: email.toLowerCase(), expiresAt: Date.now() + 30 * 60 * 1000 });
        try {
          // Use same URL pattern as data.mjs (known-working)
          const siteId = Netlify.env.get("NETLIFY_SITE_ID");
          const apiToken = Netlify.env.get("NETLIFY_TOKEN");
          if (!siteId || !apiToken) throw new Error("NETLIFY_SITE_ID or NETLIFY_TOKEN not set");
          const url = `https://api.netlify.com/api/v1/blobs/${siteId}/${OTP_STORE}/${sessionKeyName}`;
          const res = await fetch(url, {
            method: "PUT",
            headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
            body: sessionData,
          });
          if (!res.ok) throw new Error(`Blob PUT ${res.status}`);
          console.log(`[session] written key=${sessionKeyName} token=${token}`);
        } catch (e) {
          console.error("[session write failed]", e.message);
          return new Response(JSON.stringify({ error: "Session creation failed: " + e.message }), { status: 500 });
        }
        return Response.json({ ok: true, verified: true, sessionToken: token, expiresIn: 30 * 60 });
      }

      return Response.json({ ok: true, verified: true });
    }

    // ── SEND RECEIPT ── (called by FinanceModule after staff approves bank transfer)
    if (action === "send-receipt") {
      const { email, receiptHtml, subject } = body;
      if (!email || !receiptHtml) return new Response(JSON.stringify({ error: "email and receiptHtml required" }), { status: 400 });
      await sendEmail(
        RESEND_API_KEY,
        email,
        subject || "[ADVEX] Payment Receipt",
        receiptHtml,
        PAYMENT_CC,
      );
      return Response.json({ ok: true, message: "Receipt sent" });
    }

    // ── SEND CONFIRMATION ──
    if (action === "send-confirmation") {
      const { email, formTitle, submissionId, submittedData, submittedAt, submitterName } = body;
      if (!email) return new Response(JSON.stringify({ error: "Email required" }), { status: 400 });
      // Send to submitter + CC support
      await sendEmail(RESEND_API_KEY, email, `[ADVEX] Form Received: ${formTitle} (${submissionId})`, confirmationEmailHTML(formTitle, submissionId, submittedData || {}, submittedAt || new Date().toISOString()), [SUPPORT_CC]);
      // Send admin notification
      await sendEmail(RESEND_API_KEY, SUPPORT_CC, `[New Submission] ${formTitle} — ${submitterName || email} (${submissionId})`, adminNotifyHTML(formTitle, submissionId, submitterName || "—", email, submittedAt || new Date().toISOString()));
      return Response.json({ ok: true, message: "Confirmation sent" });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400 });
  } catch (err) {
    console.error("form-email error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};

export const config = { path: "/api/form-email" };
