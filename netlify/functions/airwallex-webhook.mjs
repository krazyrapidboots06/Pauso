// Airwallex Webhook — receives payment notifications
// Listens for: payment_link.paid, payment_intent.succeeded
// Security: verifies HMAC-SHA256 signature from Airwallex using AIRWALLEX_WEBHOOK_SECRET
// Actions on success:
//   1. Update fee.paid + fee.status = "Paid" (via metadata.studentId + metadata.feeIds)
//   2. Create Journal Entry (Cash Dr / AR Cr) in settlement currency (HKD)
//   3. Send receipt email to student + CC finance@ + admission@
//   4. Idempotent — won't double-process the same payment

import crypto from "crypto";

const RESEND_API_KEY         = process.env.RESEND_API_KEY;
const SITE_ID                = process.env.NETLIFY_SITE_ID;
const NETLIFY_TOKEN          = process.env.NETLIFY_TOKEN;
const AIRWALLEX_WEBHOOK_SECRET = process.env.AIRWALLEX_WEBHOOK_SECRET;

// Max age of webhook signature to prevent replay attacks (5 minutes)
const MAX_SIGNATURE_AGE_MS = 5 * 60 * 1000;

const FINANCE_EMAIL  = "finance@advex.ac.th";
const ADMISSION_EMAIL = "admission@advex.ac.th";
const PAYMENT_CC     = [FINANCE_EMAIL, ADMISSION_EMAIL];
const FROM_EMAIL     = "ADVEX SMS <noreply@updates.advex.com.hk>";

const DATA_STORE = "advex-sms";
const DATA_KEY   = "data.json";

// ── Blobs helpers (same URL pattern as data.mjs) ──
const blobURL = (store, key) => `https://api.netlify.com/api/v1/blobs/${SITE_ID}/${store}/${key}`;

async function readData() {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), {
    headers: { Authorization: `Bearer ${NETLIFY_TOKEN}` },
  });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`readData: ${res.status}`);
  return await res.json();
}

async function writeData(data) {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), {
    method: "PUT",
    headers: { Authorization: `Bearer ${NETLIFY_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`writeData: ${res.status}`);
}

// ── Receipt HTML ──
function receiptHTML({ studentName, studentId, programName, awardBody, feesPaid, totalAmount, currency, receiptNo, paidDate, entityName, paymentId }) {
  const css = `font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#1E293B;`;
  const fmt = (n) => `${currency} ${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const rows = feesPaid.map(f => `
    <tr>
      <td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9">${f.description}</td>
      <td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9;color:#64748B">${f.dueDate || "—"}</td>
      <td style="padding:10px 12px;font-size:12px;border-bottom:1px solid #F1F5F9;text-align:right;font-weight:600;color:#16A34A">${fmt(f.amount)}</td>
    </tr>`).join("");
  return `<div style="${css}">
    <div style="background:#1E2D5A;padding:24px 32px;text-align:center">
      <div style="font-size:18px;font-weight:700;color:#fff">ADVEX Management School</div>
      <div style="font-size:12px;color:#D4B060;margin-top:4px">Official Payment Receipt</div>
    </div>
    <div style="padding:32px">
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:16px;margin:0 0 24px;text-align:center">
        <div style="font-size:13px;color:#166534;font-weight:600">✓ Payment Received</div>
        <div style="font-size:28px;font-weight:700;color:#16A34A;margin:6px 0">${fmt(totalAmount)}</div>
        <div style="font-size:11px;color:#64748B">Receipt No: <strong>${receiptNo}</strong> · ${paidDate}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin:0 0 20px">
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B;width:130px">Student Name</td><td style="padding:6px 0;font-size:13px;font-weight:600">${studentName}</td></tr>
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Student ID</td><td style="padding:6px 0;font-size:13px">${studentId}</td></tr>
        ${programName ? `<tr><td style="padding:6px 0;font-size:12px;color:#64748B">Program</td><td style="padding:6px 0;font-size:13px">${programName}</td></tr>` : ""}
        ${awardBody ? `<tr><td style="padding:6px 0;font-size:12px;color:#64748B">Award Body</td><td style="padding:6px 0;font-size:13px">${awardBody}</td></tr>` : ""}
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Payment Method</td><td style="padding:6px 0;font-size:13px">Airwallex Online Payment</td></tr>
        <tr><td style="padding:6px 0;font-size:12px;color:#64748B">Payment ID</td><td style="padding:6px 0;font-size:12px;font-family:monospace">${paymentId || "—"}</td></tr>
      </table>
      <div style="border-top:2px solid #1E2D5A;padding-top:12px">
        <div style="font-size:13px;font-weight:700;color:#1E2D5A;margin-bottom:10px">Items Paid</div>
        <table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden">
          <thead><tr style="background:#F8FAFC"><th style="padding:10px 12px;font-size:11px;text-align:left;color:#64748B;font-weight:600;text-transform:uppercase">Description</th><th style="padding:10px 12px;font-size:11px;text-align:left;color:#64748B;font-weight:600;text-transform:uppercase">Due Date</th><th style="padding:10px 12px;font-size:11px;text-align:right;color:#64748B;font-weight:600;text-transform:uppercase">Amount</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot><tr style="background:#F8FAFC"><td colspan="2" style="padding:12px;font-size:13px;font-weight:700">Total Paid</td><td style="padding:12px;font-size:15px;font-weight:700;text-align:right;color:#16A34A">${fmt(totalAmount)}</td></tr></tfoot>
        </table>
      </div>
      <p style="font-size:12px;color:#64748B;margin:24px 0 0">Thank you for your payment. Please retain this receipt for your records.</p>
    </div>
    <div style="padding:16px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8;text-align:center">
      ${entityName || "ADVEX Management School"}<br>
      Questions? Contact <a href="mailto:finance@advex.ac.th" style="color:#3B82F6">finance@advex.ac.th</a>
    </div>
  </div>`;
}

async function sendReceiptEmail({ to, subject, html }) {
  if (!RESEND_API_KEY) {
    console.warn("[Webhook] RESEND_API_KEY not set, skipping email");
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${RESEND_API_KEY}` },
    body: JSON.stringify({ from: FROM_EMAIL, to: [to], cc: PAYMENT_CC, subject, html }),
  });
  const result = await res.json();
  if (!res.ok) {
    console.error("[Webhook] Email failed:", JSON.stringify(result));
  } else {
    console.log(`[Webhook] Receipt sent to ${to} (cc: ${PAYMENT_CC.join(", ")}), id: ${result.id}`);
  }
  return result;
}

// ═══════════════════════════════════════════
// CORE: process a successful payment
// ═══════════════════════════════════════════
async function processSuccessfulPayment({ metadata, amount, currency, paymentId, paidAt, payerEmail, eventName }) {
  const studentId = metadata.studentId || metadata.student_id;
  const feeIdsRaw = metadata.feeIds || metadata.fee_ids || "";
  const feeIds    = feeIdsRaw ? String(feeIdsRaw).split(",").map(s => s.trim()).filter(Boolean) : [];

  if (!studentId || feeIds.length === 0) {
    console.log(`[Webhook] No studentId/feeIds in metadata — payment ${paymentId} logged only, no fee update`);
    return { updated: false, reason: "missing metadata" };
  }

  const data = await readData();

  // ── Idempotency: skip if already processed ──
  const alreadyProcessed = (data.fees || []).some(f => feeIds.includes(f.id) && f.gatewayRef === paymentId);
  if (alreadyProcessed) {
    console.log(`[Webhook] Payment ${paymentId} already processed — skipping`);
    return { updated: false, reason: "already processed", duplicate: true };
  }

  const student = (data.students || []).find(s => s.id === studentId);
  if (!student) {
    console.error(`[Webhook] Student ${studentId} not found`);
    return { updated: false, reason: "student not found" };
  }

  const today = new Date().toISOString().slice(0, 10);
  const receiptNo = `RCP-${Date.now().toString(36).toUpperCase()}`;
  const paidFees = [];

  const updatedFees = (data.fees || []).map(f => {
    if (!feeIds.includes(f.id)) return f;
    const remaining = (f.amount || 0) - (f.paid || 0);
    paidFees.push({ ...f, amountJustPaid: remaining });
    return {
      ...f,
      paid: f.amount,
      status: "Paid",
      paidDate: today,
      method: "Airwallex",
      gatewayRef: paymentId,
      receiptNo,
    };
  });

  // Gather program + entity for JE
  const firstFee = paidFees[0];
  const prog = (data.programs || []).find(p => p.id === firstFee?.programId);
  const be = prog ? (data.billingEntities || []).find(e => e.id === prog.billingEntityId) : null;

  // Journal Entry — uses the SETTLEMENT currency (entity currency),
  // not the transaction currency. Airwallex settles in HKD for ADVEX HK.
  // Since we don't know the FX-converted amount from the webhook payload directly
  // (Airwallex does this in the background), we use the transaction amount as the
  // booked amount. If FX conversion is needed, finance can adjust manually.
  const settlementAmount = Number(amount);
  const settlementCurrency = currency;

  // Resolve entity code ("TH"|"HK") from billing entity for AccountingModule compatibility
  const entityCode = be?.country || null;

  // Look up COA accounts dynamically instead of hardcoding 1000/1100
  // (production COA may use different codes). Fall back to 1000/1100 if not found.
  const coa = data.chartOfAccounts || [];
  const cashAcct = coa.find(a =>
    a.type === "Asset" && /cash|bank/i.test(a.name || "")
  ) || coa.find(a => a.code === "1000") || { code: "1000", name: "Cash & Bank" };
  const arAcct = coa.find(a =>
    a.type === "Asset" && /receivable/i.test(a.name || "")
  ) || coa.find(a => a.code === "1100") || { code: "1100", name: "Accounts Receivable — Student Fees" };

  const je = {
    id: `JE-${Date.now()}`,
    date: today,
    description: `Airwallex payment — ${student.firstName} ${student.lastName} (${receiptNo})`,
    reference: paymentId,
    // Entity fields: new `entity` code for AccountingModule filter + old `billingEntityId` for backward compat
    entity: entityCode,
    billingEntityId: prog?.billingEntityId || "",
    currency: settlementCurrency,
    status: "Posted", // critical: AccountingModule filters by this
    source: "airwallex-webhook",
    // Pending FX reconciliation flags — Reconcile button will use these
    pendingReconciliation: true,
    fxPending: {
      originalCurrency: settlementCurrency,
      originalAmount: settlementAmount,
      settledAt: null, // populated by reconcile function when Airwallex settlement data available
    },
    // Double-write line fields: both new `accountCode` and old `account` for backward compat
    lines: [
      { accountCode: cashAcct.code, account: cashAcct.code, accountName: cashAcct.name, debit: settlementAmount, credit: 0 },
      { accountCode: arAcct.code,   account: arAcct.code,   accountName: arAcct.name,   debit: 0, credit: settlementAmount },
    ],
    createdAt: new Date().toISOString(),
  };

  const updated = {
    ...data,
    fees: updatedFees,
    journalEntries: [...(data.journalEntries || []), je],
  };

  await writeData(updated);
  console.log(`[Webhook] ✓ Fees ${feeIds.join(",")} marked paid, JE ${je.id} created`);

  // ── Send receipt email ──
  const toEmail = payerEmail || student.email || student.personalEmail;
  if (toEmail) {
    try {
      await sendReceiptEmail({
        to: toEmail,
        subject: `[ADVEX] Payment Receipt ${receiptNo}`,
        html: receiptHTML({
          studentName: `${student.firstName} ${student.lastName}`,
          studentId: student.id,
          programName: prog?.name || "",
          awardBody: prog?.awardBody || "",
          feesPaid: paidFees.map(f => ({
            description: f.description,
            dueDate: f.dueDate,
            amount: f.amountJustPaid,
          })),
          totalAmount: settlementAmount,
          currency: settlementCurrency,
          receiptNo,
          paidDate: today,
          entityName: be?.name || "ADVEX Management School",
          paymentId,
        }),
      });
    } catch (e) {
      console.error("[Webhook] Receipt email error:", e.message);
    }
  } else {
    console.warn(`[Webhook] No email for student ${studentId} — receipt not sent`);
  }

  return { updated: true, receiptNo, feeIds };
}

// ═══════════════════════════════════════════
// SIGNATURE VERIFICATION
// Airwallex webhook signature: HMAC-SHA256 of (timestamp + rawBody) using webhook secret
// Headers: x-timestamp, x-signature
// Spec: https://www.airwallex.com/docs/api#/Webhooks
// ═══════════════════════════════════════════
function verifyAirwallexSignature(rawBody, headers) {
  if (!AIRWALLEX_WEBHOOK_SECRET) {
    console.error("[Webhook] AIRWALLEX_WEBHOOK_SECRET not configured — rejecting");
    return { valid: false, reason: "secret not configured" };
  }

  // Netlify normalizes headers to lowercase
  const h = Object.fromEntries(
    Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])
  );
  const timestamp = h["x-timestamp"];
  const signature = h["x-signature"];

  if (!timestamp || !signature) {
    return { valid: false, reason: "missing x-timestamp or x-signature header" };
  }

  // Replay protection: reject signatures older than MAX_SIGNATURE_AGE_MS
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, reason: "invalid timestamp format" };
  }
  const ageMs = Math.abs(Date.now() - tsNum);
  if (ageMs > MAX_SIGNATURE_AGE_MS) {
    return { valid: false, reason: `timestamp too old (${Math.round(ageMs / 1000)}s)` };
  }

  // Compute HMAC-SHA256(timestamp + rawBody, secret) in hex
  const valueToDigest = `${timestamp}${rawBody}`;
  const expected = crypto
    .createHmac("sha256", AIRWALLEX_WEBHOOK_SECRET)
    .update(valueToDigest, "utf8")
    .digest("hex");

  // Constant-time comparison to prevent timing attacks
  const expectedBuf = Buffer.from(expected, "hex");
  let signatureBuf;
  try {
    signatureBuf = Buffer.from(signature, "hex");
  } catch {
    return { valid: false, reason: "signature not hex-encoded" };
  }
  if (expectedBuf.length !== signatureBuf.length) {
    return { valid: false, reason: "signature length mismatch" };
  }
  if (!crypto.timingSafeEqual(expectedBuf, signatureBuf)) {
    return { valid: false, reason: "signature mismatch" };
  }

  return { valid: true };
}

// ═══════════════════════════════════════════
// HANDLER
// ═══════════════════════════════════════════
export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  // ── Verify Airwallex signature BEFORE any processing ──
  const rawBody = event.body || "";
  const verification = verifyAirwallexSignature(rawBody, event.headers);
  if (!verification.valid) {
    console.error(`[Webhook] Signature verification failed: ${verification.reason}`);
    return {
      statusCode: 401,
      body: JSON.stringify({ error: "signature verification failed", reason: verification.reason }),
    };
  }

  try {
    const payload = JSON.parse(rawBody || "{}");
    const eventName = payload.name;
    console.log(`[Webhook] ✓ Verified, received: ${eventName}`);

    // ── payment_link.paid ──
    if (eventName === "payment_link.paid") {
      const link = payload.data?.object || {};
      const metadata = link.metadata || {};
      const result = await processSuccessfulPayment({
        metadata,
        amount: link.amount,
        currency: link.currency,
        paymentId: link.latest_successful_payment_intent_id || link.id,
        paidAt: link.updated_at,
        payerEmail: metadata.student_email,
        eventName,
      });
      return { statusCode: 200, body: JSON.stringify({ received: true, ...result }) };
    }

    // ── payment_intent.succeeded ──
    if (eventName === "payment_intent.succeeded") {
      const intent = payload.data?.object || {};
      const metadata = intent.metadata || {};
      // Only process if we have our own metadata (else it's a different flow)
      if (metadata.studentId || metadata.student_id) {
        const result = await processSuccessfulPayment({
          metadata,
          amount: intent.amount,
          currency: intent.currency,
          paymentId: intent.id,
          paidAt: intent.updated_at,
          payerEmail: metadata.student_email,
          eventName,
        });
        return { statusCode: 200, body: JSON.stringify({ received: true, ...result }) };
      }
      console.log(`[Webhook] PaymentIntent ${intent.id} has no SMS metadata — logged only`);
    }

    return { statusCode: 200, body: JSON.stringify({ received: true }) };

  } catch (err) {
    console.error("[Webhook] Error:", err.message, err.stack);
    // Return 200 to prevent Airwallex from retrying indefinitely
    return { statusCode: 200, body: JSON.stringify({ received: true, error: err.message }) };
  }
};
