// netlify/functions/ksher-notify.mjs
// Receives Ksher payment notification webhooks and marks the fee as paid in Netlify Blobs.
//
// Ksher calls this URL (mch_notify_url) via POST after a successful payment.
// Must respond with plain text "success" within 5 seconds.
//
// Required env vars: KSHER_API_KEY, NETLIFY_SITE_ID, NETLIFY_TOKEN

import crypto from "crypto";
import { getStore } from "@netlify/blobs";

function verifySign(params, apiKey) {
  const sortedKeys = Object.keys(params).filter(k => k !== "sign" && params[k] !== "" && params[k] !== undefined).sort();
  const stringA = sortedKeys.map(k => `${k}=${params[k]}`).join("&");
  const stringToSign = stringA + "&key=" + apiKey;
  const expected = crypto.createHash("sha256").update(stringToSign, "utf8").digest("hex").toUpperCase();
  return expected === params.sign;
}

export const handler = async (event) => {
  console.log("Ksher notify received:", event.body?.slice(0, 500));

  let params;
  try {
    // Ksher sends JSON body
    params = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: "invalid body" };
  }

  const apiKey = process.env.KSHER_API_KEY;
  if (!apiKey) {
    console.error("KSHER_API_KEY not set");
    return { statusCode: 500, body: "config error" };
  }

  // Verify signature
  if (!verifySign(params, apiKey)) {
    console.error("Ksher notify: signature mismatch");
    return { statusCode: 403, body: "signature mismatch" };
  }

  // Only process paid status
  // Ksher sends status "SUCCESS" or "PAID" for completed payments
  const status = String(params.status || params.trade_state || "").toUpperCase();
  if (status !== "SUCCESS" && status !== "PAID") {
    console.log("Ksher notify: non-success status:", status);
    return { statusCode: 200, body: "success" }; // still acknowledge
  }

  const orderNo = params.mch_order_no;    // this is our fee ID (e.g. "FEE-001")
  const paidAmount = Number(params.total_fee || 0) / 100; // convert satang → THB
  const transId = params.ksher_order_no || params.transaction_id || "";

  if (!orderNo) {
    console.error("Ksher notify: no mch_order_no");
    return { statusCode: 200, body: "success" };
  }

  try {
    const store = getStore({
      name: "advex-sms",
      siteID:  process.env.NETLIFY_SITE_ID,
      token:   process.env.NETLIFY_TOKEN,
    });

    // Load current SMS data
    const raw = await store.get("sms-data");
    if (!raw) {
      console.error("Ksher notify: sms-data not found in Blobs");
      return { statusCode: 200, body: "success" };
    }

    const smsData = JSON.parse(raw);
    const today = new Date().toISOString().slice(0, 10);

    // Find and update the fee record
    let feeUpdated = false;
    smsData.fees = (smsData.fees || []).map(fee => {
      if (fee.id === orderNo && fee.status !== "Paid") {
        feeUpdated = true;
        return {
          ...fee,
          paid: paidAmount,
          status: "Paid",
          paidDate: today,
          method: "PromptPay (Ksher)",
          ksherTransId: transId,
        };
      }
      return fee;
    });

    if (feeUpdated) {
      // Add income transaction
      const fee = smsData.fees.find(f => f.id === orderNo);
      const txn = {
        id: `TXN-KS-${Date.now()}`,
        date: today,
        type: "Income",
        category: "Tuition",
        description: `${fee?.studentId || orderNo} — ${fee?.description || orderNo} [Ksher ${transId}]`,
        amount: paidAmount,
        account: "Main Account",
      };
      smsData.transactions = [...(smsData.transactions || []), txn];

      await store.set("sms-data", JSON.stringify(smsData));
      console.log(`Ksher notify: fee ${orderNo} marked Paid — ฿${paidAmount} (Ksher ${transId})`);
    } else {
      console.log(`Ksher notify: fee ${orderNo} not found or already Paid`);
    }

  } catch (err) {
    console.error("Ksher notify Blob error:", err.message);
    // Still return "success" so Ksher doesn't retry forever
  }

  // Ksher requires the response body to be exactly "success"
  return {
    statusCode: 200,
    headers: { "Content-Type": "text/plain" },
    body: "success",
  };
};
