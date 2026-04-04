// Airwallex Webhook — receives payment notifications and sends receipt email
// Listens for: payment_link.paid, payment_intent.succeeded
// Sends receipt via Resend to payer + CC finance@advex.ac.th

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FINANCE_CC = "finance@advex.ac.th";
const FROM_EMAIL = "ADVEX Management School <noreply@lms.advex.ac.th>";

const sendReceiptEmail = async ({ to, studentName, amount, currency, paymentId, programTitle, paidAt }) => {
  if (!RESEND_API_KEY) {
    console.warn("[Webhook] RESEND_API_KEY not set, skipping email");
    return;
  }

  const formattedAmount = `${currency} ${Number(amount).toLocaleString("en", { minimumFractionDigits: 2 })}`;
  const formattedDate = paidAt ? new Date(paidAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px">
      <div style="text-align:center;padding:20px 0;border-bottom:2px solid #3B82F6">
        <h1 style="color:#1E293B;margin:0;font-size:22px">ADVEX Management School</h1>
        <p style="color:#64748B;margin:4px 0 0;font-size:13px">Payment Receipt</p>
      </div>

      <div style="padding:24px 0">
        <p style="color:#1E293B;font-size:15px;margin:0 0 20px">Dear <strong>${studentName || "Student"}</strong>,</p>
        <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 24px">
          Thank you for your payment. This email confirms that we have received your payment successfully.
        </p>

        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:20px;margin:0 0 24px">
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr>
              <td style="padding:8px 0;color:#64748B">Amount Paid</td>
              <td style="padding:8px 0;text-align:right;font-weight:700;color:#1E293B;font-size:16px">${formattedAmount}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#64748B;border-top:1px solid #E2E8F0">Payment Date</td>
              <td style="padding:8px 0;text-align:right;color:#1E293B;border-top:1px solid #E2E8F0">${formattedDate}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#64748B;border-top:1px solid #E2E8F0">Payment ID</td>
              <td style="padding:8px 0;text-align:right;color:#1E293B;font-family:monospace;font-size:12px;border-top:1px solid #E2E8F0">${paymentId || "—"}</td>
            </tr>
            ${programTitle ? `<tr>
              <td style="padding:8px 0;color:#64748B;border-top:1px solid #E2E8F0">Program</td>
              <td style="padding:8px 0;text-align:right;color:#1E293B;border-top:1px solid #E2E8F0">${programTitle}</td>
            </tr>` : ""}
            <tr>
              <td style="padding:8px 0;color:#64748B;border-top:1px solid #E2E8F0">Payment Method</td>
              <td style="padding:8px 0;text-align:right;color:#1E293B;border-top:1px solid #E2E8F0">Airwallex Online Payment</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#64748B;border-top:1px solid #E2E8F0">Status</td>
              <td style="padding:8px 0;text-align:right;border-top:1px solid #E2E8F0"><span style="background:#DCFCE7;color:#166534;padding:2px 10px;border-radius:12px;font-weight:600;font-size:12px">✓ Paid</span></td>
            </tr>
          </table>
        </div>

        <p style="color:#64748B;font-size:13px;line-height:1.6;margin:0">
          If you have any questions about this payment, please contact us at
          <a href="mailto:finance@advex.ac.th" style="color:#3B82F6">finance@advex.ac.th</a>.
        </p>
      </div>

      <div style="border-top:1px solid #E2E8F0;padding:16px 0;text-align:center">
        <p style="color:#94A3B8;font-size:11px;margin:0">
          ADVEX Management School · Advanced Executive Management School<br>
          This is an automated payment receipt.
        </p>
      </div>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: [to],
      cc: [FINANCE_CC],
      subject: `Payment Receipt — ${formattedAmount} — ADVEX Management School`,
      html,
    }),
  });

  const result = await res.json();
  if (!res.ok) {
    console.error("[Webhook] Email send failed:", JSON.stringify(result));
  } else {
    console.log(`[Webhook] Receipt sent to ${to} (cc: ${FINANCE_CC}), id: ${result.id}`);
  }
  return result;
};

export const handler = async (event) => {
  // Only accept POST
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  try {
    const payload = JSON.parse(event.body || "{}");
    const eventName = payload.name;

    console.log(`[Webhook] Received: ${eventName}`);

    // Handle payment_link.paid
    if (eventName === "payment_link.paid") {
      const link = payload.data?.object || {};
      const amount = link.amount;
      const currency = link.currency;
      const title = link.title || "";
      const metadata = link.metadata || {};
      const studentEmail = metadata.student_email;
      const paymentIntentId = link.latest_successful_payment_intent_id;

      // Extract student name from title (format: "ADVEX Application Fee — FirstName LastName")
      const nameMatch = title.match(/—\s*(.+)$/);
      const studentName = nameMatch ? nameMatch[1].trim() : "";

      // Extract program from description
      const programTitle = link.description?.replace("Program: ", "") || "";

      if (studentEmail) {
        await sendReceiptEmail({
          to: studentEmail,
          studentName,
          amount,
          currency,
          paymentId: paymentIntentId || link.id,
          programTitle,
          paidAt: link.updated_at,
        });
      } else {
        console.log("[Webhook] No student_email in metadata, sending to finance only");
        await sendReceiptEmail({
          to: FINANCE_CC,
          studentName: studentName || "Unknown",
          amount,
          currency,
          paymentId: paymentIntentId || link.id,
          programTitle,
          paidAt: link.updated_at,
        });
      }
    }

    // Handle payment_intent.succeeded (optional, for non-link payments)
    if (eventName === "payment_intent.succeeded") {
      const intent = payload.data?.object || {};
      console.log(`[Webhook] PaymentIntent succeeded: ${intent.id}, amount: ${intent.amount} ${intent.currency}`);
    }

    return { statusCode: 200, body: JSON.stringify({ received: true }) };
  } catch (err) {
    console.error("[Webhook] Error:", err.message);
    return { statusCode: 200, body: JSON.stringify({ received: true, error: err.message }) };
  }
};
