/**
 * ADVEX SMS — Payment Portal Backend
 * ───────────────────────────────────
 * Public endpoint for students to view fees & pay tuition without login.
 * OTP verification handled by /api/form-email (purpose: "payment")
 * returns a session token that must be passed on every subsequent call.
 *
 * Actions:
 *   lookup              → validate session + name, return student fees + entity
 *   submit-bank-transfer → add pending payment (awaiting staff approval)
 *   confirm-checkout    → verify Stripe checkout session, mark fees paid, send receipt
 *
 * Env vars: NETLIFY_TOKEN, NETLIFY_SITE_ID, STRIPE_TH_SECRET, SMSStripe, RESEND_API_KEY
 */

const DATA_STORE    = "advex-sms";
const DATA_KEY      = "data.json";
const SESSION_STORE = "sms-otp"; // reuse OTP store for payment sessions
const SESSION_TTL   = 30 * 60 * 1000; // 30 min
const STRIPE_TH_SECRET = process.env.STRIPE_TH_SECRET;
const STRIPE_HK_SECRET = process.env.SMSStripe;
const RESEND_API_KEY   = process.env.RESEND_API_KEY;
const FROM_EMAIL       = "ADVEX SMS <noreply@updates.advex.com.hk>";
const FINANCE_EMAIL    = "finance@advex.ac.th";
const ADMISSION_EMAIL  = "admission@advex.ac.th";
const PAYMENT_CC       = [FINANCE_EMAIL, ADMISSION_EMAIL];

const SITE_ID = process.env.NETLIFY_SITE_ID;
const TOKEN   = process.env.NETLIFY_TOKEN;

// ── Blobs helpers — uses same URL pattern as data.mjs (api.netlify.com/api/v1/blobs/{site}/{store}/{key}) ──
function blobURL(store, key) {
  return `https://api.netlify.com/api/v1/blobs/${SITE_ID}/${store}/${key}`;
}

async function readBlob(store, key) {
  try {
    const res = await fetch(blobURL(store, key), { headers: { Authorization: `Bearer ${TOKEN}` } });
    if (res.status === 404) return null;
    if (!res.ok) {
      console.error(`[readBlob] ${store}/${key} → ${res.status}`);
      return null;
    }
    const txt = await res.text();
    try { return JSON.parse(txt); } catch { return txt; }
  } catch (e) {
    console.error(`[readBlob] ${store}/${key}:`, e.message);
    return null;
  }
}

async function writeBlob(store, key, value) {
  const body = typeof value === "string" ? value : JSON.stringify(value);
  const res = await fetch(blobURL(store, key), {
    method: "PUT",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body,
  });
  if (!res.ok) throw new Error(`Blob write failed: ${res.status}`);
}

async function deleteBlob(store, key) {
  try {
    await fetch(blobURL(store, key), { method: "DELETE", headers: { Authorization: `Bearer ${TOKEN}` } });
  } catch (e) {
    console.error(`[deleteBlob] ${store}/${key}:`, e.message);
  }
}

// ── Session token helpers ──
function sessionKey(email) {
  return `paysession-${Buffer.from(email.toLowerCase()).toString("base64url")}`;
}

async function validateSession(email, token) {
  if (!email || !token) {
    console.log("[validateSession] Missing email or token");
    return false;
  }
  const key = sessionKey(email);
  const s = await readBlob(SESSION_STORE, key);
  console.log(`[validateSession] key=${key} found=${!!s} tokenMatch=${s?.token === token} expired=${s ? Date.now() > s.expiresAt : "n/a"}`);
  if (!s || !s.token) return false;
  if (s.token !== token) return false;
  if (Date.now() > s.expiresAt) {
    await deleteBlob(SESSION_STORE, key).catch(() => {});
    return false;
  }
  return true;
}

// ── Data store helpers ──
async function readData() {
  const d = await readBlob(DATA_STORE, DATA_KEY);
  return d || {};
}

async function writeData(data) {
  await writeBlob(DATA_STORE, DATA_KEY, data);
}

// ── Email helper ──
async function sendEmail(to, subject, html, cc) {
  if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
  const payload = { from: FROM_EMAIL, to: Array.isArray(to) ? to : [to], subject, html };
  if (cc) payload.cc = Array.isArray(cc) ? cc : [cc];
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.message || "Resend error");
  return result;
}

// ── Receipt HTML template ──
function receiptHTML({ studentName, studentId, programName, awardBody, feesPaid, totalAmount, currency, method, receiptNo, paidDate, entityName }) {
  const css = `font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#1E293B;`;
  const header = `<div style="background:#1E2D5A;padding:24px 32px;text-align:center"><div style="font-size:18px;font-weight:700;color:#fff">ADVEX Management School</div><div style="font-size:12px;color:#D4B060;margin-top:4px">Official Payment Receipt</div></div>`;
  const footer = `<div style="padding:16px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8;text-align:center">${entityName || "ADVEX Management School"}<br>This is an automated receipt — please retain for your records.<br>Questions? Contact finance@advex.ac.th</div>`;
  const rows = feesPaid.map(f => `
    <tr>
      <td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9">${f.description}</td>
      <td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9;color:#64748B">${f.dueDate || "—"}</td>
      <td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9;text-align:right;font-weight:600;color:#16A34A">${currency} ${Number(f.amount).toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
    </tr>`).join("");
  return `<div style="${css}">
    ${header}
    <div style="padding:32px">
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:16px;margin:0 0 24px;text-align:center">
        <div style="font-size:13px;color:#166534;font-weight:600">✓ Payment Received</div>
        <div style="font-size:28px;font-weight:700;color:#16A34A;margin:6px 0">${currency} ${Number(totalAmount).toLocaleString("en-US", { minimumFractionDigits: 2 })}</div>
        <div style="font-size:11px;color:#64748B">Receipt No: <strong>${receiptNo}</strong> · ${paidDate}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin:0 0 20px">
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B;width:130px">Student Name</td><td style="padding:6px 0;font-size:13px;font-weight:600">${studentName}</td></tr>
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Student ID</td><td style="padding:6px 0;font-size:13px">${studentId}</td></tr>
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Program</td><td style="padding:6px 0;font-size:13px">${programName || "—"}</td></tr>
        ${awardBody ? `<tr><td style="padding:6px 0;font-size:12px;color:#64748B">Award Body</td><td style="padding:6px 0;font-size:13px">${awardBody}</td></tr>` : ""}
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Payment Method</td><td style="padding:6px 0;font-size:13px">${method}</td></tr>
      </table>
      <div style="border-top:2px solid #1E2D5A;padding-top:12px;margin-top:8px">
        <div style="font-size:13px;font-weight:700;color:#1E2D5A;margin-bottom:10px">Items Paid</div>
        <table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden">
          <thead><tr style="background:#F8FAFC"><th style="padding:10px 12px;font-size:11px;text-align:left;color:#64748B;font-weight:600;text-transform:uppercase">Description</th><th style="padding:10px 12px;font-size:11px;text-align:left;color:#64748B;font-weight:600;text-transform:uppercase">Due Date</th><th style="padding:10px 12px;font-size:11px;text-align:right;color:#64748B;font-weight:600;text-transform:uppercase">Amount</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot><tr style="background:#F8FAFC"><td colspan="2" style="padding:12px;font-size:13px;font-weight:700">Total Paid</td><td style="padding:12px;font-size:15px;font-weight:700;text-align:right;color:#16A34A">${currency} ${Number(totalAmount).toLocaleString("en-US", { minimumFractionDigits: 2 })}</td></tr></tfoot>
        </table>
      </div>
      <p style="font-size:12px;color:#64748B;margin:24px 0 0">Thank you for your payment. If you notice any discrepancies, please contact us immediately.</p>
    </div>
    ${footer}
  </div>`;
}

function bankTransferNotifyHTML({ studentName, programName, amount, currency, bankRef, paymentDate, note }) {
  const css = `font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1E293B;`;
  return `<div style="${css}">
    <div style="background:#1E2D5A;padding:20px 28px;text-align:center"><span style="font-size:16px;font-weight:700;color:#fff">ADVEX SMS — Payment Pending Verification</span></div>
    <div style="padding:28px">
      <div style="background:#FEF3C7;border:1px solid #FCD34D;border-radius:10px;padding:16px;margin:0 0 20px">
        <div style="font-size:13px;font-weight:600;color:#92400E">⏳ Awaiting Staff Verification</div>
      </div>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;font-size:12px;color:#64748B;width:140px">Student</td><td style="padding:8px 0;font-size:13px;font-weight:600">${studentName}</td></tr>
        <tr><td style="padding:8px 0;font-size:12px;color:#64748B">Program</td><td style="padding:8px 0;font-size:13px">${programName || "—"}</td></tr>
        <tr><td style="padding:8px 0;font-size:12px;color:#64748B">Amount</td><td style="padding:8px 0;font-size:15px;font-weight:700;color:#1E2D5A">${currency} ${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2 })}</td></tr>
        <tr><td style="padding:8px 0;font-size:12px;color:#64748B">Bank Reference</td><td style="padding:8px 0;font-size:13px;font-family:monospace">${bankRef || "—"}</td></tr>
        <tr><td style="padding:8px 0;font-size:12px;color:#64748B">Payment Date</td><td style="padding:8px 0;font-size:13px">${paymentDate || "—"}</td></tr>
        ${note ? `<tr><td style="padding:8px 0;font-size:12px;color:#64748B">Note</td><td style="padding:8px 0;font-size:13px">${note}</td></tr>` : ""}
      </table>
      <p style="margin:20px 0 0"><a href="https://sms.advex.ac.th" style="display:inline-block;padding:10px 24px;background:#3B82F6;color:#fff;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600">Review in Finance → Payment Approvals →</a></p>
    </div>
  </div>`;
}

// ── Normalize name for matching ──
function normName(s) {
  return String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
}

// ── Stripe Checkout session retrieval ──
async function retrieveCheckoutSession(sessionId, isTH) {
  const secret = isTH ? STRIPE_TH_SECRET : STRIPE_HK_SECRET;
  if (!secret) throw new Error("Stripe secret not configured");
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data;
}

// ═══════════════════════════════════════════
// MAIN HANDLER
// ═══════════════════════════════════════════
export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch { return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON" }) }; }

  const { action } = body;

  try {
    // ═══ 1. LOOKUP — validate session, find student by email only ═══
    if (action === "lookup") {
      const { email, sessionToken, firstName, lastName } = body;
      if (!email || !sessionToken) {
        return { statusCode: 401, body: JSON.stringify({ error: "Session required. Please verify your email again." }) };
      }
      const valid = await validateSession(email, sessionToken);
      if (!valid) {
        return { statusCode: 401, body: JSON.stringify({ error: "Session expired. Please verify your email again." }) };
      }

      const data = await readData();
      const emailLc = String(email).toLowerCase();

      // Match by email only — name is display-only (used on receipt)
      const student = (data.students || []).find(s => {
        const emails = [s.email, s.personalEmail, s.schoolEmail].filter(Boolean).map(e => String(e).toLowerCase());
        return emails.includes(emailLc);
      });

      if (!student) {
        return {
          statusCode: 404,
          body: JSON.stringify({ error: "No student record found for this email. Please contact admission@advex.ac.th" }),
        };
      }

      // Gather fees, program, billing entity
      const fees = (data.fees || [])
        .filter(f => f.studentId === student.id)
        .map(f => {
          const prog = (data.programs || []).find(p => p.id === f.programId);
          const be   = prog ? (data.billingEntities || []).find(e => e.id === prog.billingEntityId) : null;
          return {
            id: f.id,
            description: f.description,
            amount: f.amount,
            paid: f.paid || 0,
            balance: (f.amount || 0) - (f.paid || 0),
            dueDate: f.dueDate,
            paidDate: f.paidDate,
            status: f.status || "Pending",
            programId: f.programId,
            programName: prog?.name || "",
            awardBody: prog?.awardBody || "",
            billingEntityId: prog?.billingEntityId || "",
            billingEntityName: be?.name || "",
            currency: f.currency || "THB",           // ← fee-level currency (what student pays)
            settlementCurrency: be?.currency || "THB", // ← what the school books (Airwallex FX)
            gateway: be?.gateway || "manual",         // ← routing determined by entity
          };
        })
        .sort((a, b) => String(a.dueDate || "").localeCompare(String(b.dueDate || "")));

      // Pending payments submitted but not yet approved
      const pending = (data.pendingPayments || []).filter(p => p.studentId === student.id && p.status === "Pending");

      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ok: true,
          student: {
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            email: student.email,
          },
          fees,
          pending,
        }),
      };
    }

    // ═══ 2. SUBMIT BANK TRANSFER — add pending payment, notify staff ═══
    if (action === "submit-bank-transfer") {
      const { email, sessionToken, studentId, feeIds, amount, currency, bankRef, paymentDate, note, slip } = body;
      if (!email || !sessionToken) return { statusCode: 401, body: JSON.stringify({ error: "Session required" }) };
      if (!(await validateSession(email, sessionToken))) {
        return { statusCode: 401, body: JSON.stringify({ error: "Session expired" }) };
      }
      if (!studentId || !feeIds?.length || !amount) {
        return { statusCode: 400, body: JSON.stringify({ error: "Missing required fields" }) };
      }

      const data = await readData();
      const student = (data.students || []).find(s => s.id === studentId);
      if (!student) return { statusCode: 404, body: JSON.stringify({ error: "Student not found" }) };

      const pending = {
        id: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        studentId,
        studentName: `${student.firstName} ${student.lastName}`,
        studentEmail: email,
        feeIds,
        amount: Number(amount),
        currency: currency || "THB",
        method: "Bank Transfer",
        bankRef: bankRef || "",
        paymentDate: paymentDate || new Date().toISOString().slice(0, 10),
        note: note || "",
        slip: slip || null, // base64 dataURL
        status: "Pending",
        submittedAt: new Date().toISOString(),
        approvedAt: null,
        approvedBy: null,
      };

      const updated = { ...data, pendingPayments: [...(data.pendingPayments || []), pending] };
      await writeData(updated);

      // Notify staff
      const prog = (data.programs || []).find(p => (data.fees || []).find(f => feeIds.includes(f.id) && f.programId === p.id));
      try {
        await sendEmail(
          FINANCE_EMAIL,
          `[ADVEX SMS] Payment Pending Verification — ${student.firstName} ${student.lastName}`,
          bankTransferNotifyHTML({
            studentName: `${student.firstName} ${student.lastName}`,
            programName: prog?.name,
            amount,
            currency: currency || "THB",
            bankRef,
            paymentDate,
            note,
          }),
        );
      } catch (e) {
        console.error("Notify staff email failed:", e.message);
      }

      return {
        statusCode: 200,
        body: JSON.stringify({ ok: true, pendingId: pending.id, message: "Submitted. Staff will verify within 1 business day." }),
      };
    }

    // ═══ 3. CONFIRM CHECKOUT — verify Stripe, mark paid, send receipt ═══
    if (action === "confirm-checkout") {
      const { email, sessionToken, studentId, feeIds, stripeSessionId, isTH } = body;
      if (!email || !sessionToken) return { statusCode: 401, body: JSON.stringify({ error: "Session required" }) };
      if (!(await validateSession(email, sessionToken))) {
        return { statusCode: 401, body: JSON.stringify({ error: "Session expired" }) };
      }
      if (!stripeSessionId || !studentId || !feeIds?.length) {
        return { statusCode: 400, body: JSON.stringify({ error: "Missing fields" }) };
      }

      // Verify with Stripe
      const stripeSession = await retrieveCheckoutSession(stripeSessionId, !!isTH);
      if (stripeSession.payment_status !== "paid") {
        return { statusCode: 400, body: JSON.stringify({ error: `Payment not completed (status: ${stripeSession.payment_status})` }) };
      }

      const data = await readData();
      const student = (data.students || []).find(s => s.id === studentId);
      if (!student) return { statusCode: 404, body: JSON.stringify({ error: "Student not found" }) };

      // Idempotency — if already processed this stripeSessionId, short-circuit
      const already = (data.fees || []).some(f => feeIds.includes(f.id) && f.gatewayRef === stripeSessionId);
      if (already) {
        return { statusCode: 200, body: JSON.stringify({ ok: true, message: "Already processed", duplicate: true }) };
      }

      const today = new Date().toISOString().slice(0, 10);
      const receiptNo = `RCP-${Date.now().toString(36).toUpperCase()}`;
      const paidFees = [];

      const updatedFees = (data.fees || []).map(f => {
        if (!feeIds.includes(f.id)) return f;
        const balance = (f.amount || 0) - (f.paid || 0);
        paidFees.push({ ...f });
        return {
          ...f,
          paid: f.amount,
          status: "Paid",
          paidDate: today,
          method: "Credit Card",
          gatewayRef: stripeSessionId,
          receiptNo,
        };
      });

      // Append journal entry (double-entry: Cash Dr / AR Cr)
      const prog = (data.programs || []).find(p => p.id === paidFees[0]?.programId);
      const be = prog ? (data.billingEntities || []).find(e => e.id === prog.billingEntityId) : null;
      const totalPaidAmount = paidFees.reduce((s, f) => s + ((f.amount || 0) - (f.paid || 0)), 0);

      const je = {
        id: `JE-${Date.now()}`,
        date: today,
        description: `Tuition payment — ${student.firstName} ${student.lastName} (${receiptNo})`,
        reference: stripeSessionId,
        billingEntityId: prog?.billingEntityId || "",
        currency: be?.currency || "THB",
        source: "payment-portal",
        lines: [
          { account: "1000", accountName: "Cash & Bank", debit: totalPaidAmount, credit: 0 },
          { account: "1100", accountName: "Accounts Receivable — Student Fees", debit: 0, credit: totalPaidAmount },
        ],
        createdAt: new Date().toISOString(),
      };

      const updated = {
        ...data,
        fees: updatedFees,
        journalEntries: [...(data.journalEntries || []), je],
      };
      await writeData(updated);

      // Send receipt email
      try {
        await sendEmail(
          email,
          `[ADVEX] Payment Receipt ${receiptNo}`,
          receiptHTML({
            studentName: `${student.firstName} ${student.lastName}`,
            studentId: student.id,
            programName: prog?.name,
            awardBody: prog?.awardBody,
            feesPaid: paidFees.map(f => ({
              description: f.description,
              dueDate: f.dueDate,
              amount: (f.amount || 0) - (f.paid || 0),
            })),
            totalAmount: totalPaidAmount,
            currency: be?.currency || "THB",
            method: "Credit/Debit Card",
            receiptNo,
            paidDate: today,
            entityName: be?.name,
          }),
          PAYMENT_CC,
        );
      } catch (e) {
        console.error("Receipt email failed:", e.message);
      }

      return {
        statusCode: 200,
        body: JSON.stringify({ ok: true, receiptNo, totalPaid: totalPaidAmount, currency: be?.currency || "THB" }),
      };
    }

    return { statusCode: 400, body: JSON.stringify({ error: "Unknown action" }) };

  } catch (err) {
    console.error("[payment-portal]", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
