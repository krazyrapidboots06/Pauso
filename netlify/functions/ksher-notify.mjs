// netlify/functions/ksher-notify.mjs
// Receives Ksher payment webhook → marks fee as Paid via our own data.mjs API.
// No @netlify/blobs import needed — calls our existing /api/data endpoint instead.
//
// Required env var: KSHER_PRIVATE_KEY (set in Netlify Dashboard)

import crypto from "crypto";

function verifySign(params, apiKey) {
  const sortedKeys = Object.keys(params)
    .filter(k => k !== "sign" && params[k] !== "" && params[k] !== undefined)
    .sort();
  const stringA = sortedKeys.map(k => `${k}=${params[k]}`).join("&");
  const stringToSign = stringA + "&key=" + apiKey;
  const expected = crypto.createHash("sha256").update(stringToSign, "utf8").digest("hex").toUpperCase();
  return expected === String(params.sign || "").toUpperCase();
}

export const handler = async (event) => {
  const OK = { statusCode: 200, headers: { "Content-Type": "text/plain" }, body: "success" };

  if (event.httpMethod === "OPTIONS") return { statusCode: 204, body: "" };

  let params;
  try { params = JSON.parse(event.body || "{}"); }
  catch { console.error("ksher-notify: invalid JSON"); return OK; }

  const apiKey = process.env.KSHER_PRIVATE_KEY;
  if (!apiKey) { console.error("ksher-notify: KSHER_PRIVATE_KEY not set"); return OK; }

  if (!verifySign(params, apiKey)) {
    console.error("ksher-notify: signature mismatch");
    return OK;
  }

  const status = String(params.status || params.trade_state || "").toUpperCase();
  if (status !== "SUCCESS" && status !== "PAID") {
    console.log("ksher-notify: non-success status:", status);
    return OK;
  }

  const orderNo    = params.mch_order_no;
  const paidAmount = Math.round(Number(params.total_fee || 0)) / 100;
  const transId    = params.ksher_order_no || params.transaction_id || "";

  if (!orderNo) { console.error("ksher-notify: no mch_order_no"); return OK; }
  console.log(`ksher-notify: ${orderNo} PAID THB ${paidAmount} (${transId})`);

  try {
    const host   = event.headers?.host || "sms.advex.ac.th";
    const proto  = host.includes("localhost") ? "http" : "https";
    const dataUrl = `${proto}://${host}/.netlify/functions/data`;

    const getRes = await fetch(dataUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get" }),
    });
    if (!getRes.ok) throw new Error(`data GET failed: ${getRes.status}`);
    const smsData = await getRes.json();

    const today = new Date().toISOString().slice(0, 10);
    let feeUpdated = false;
    smsData.fees = (smsData.fees || []).map(fee => {
      if (fee.id === orderNo && fee.status !== "Paid") {
        feeUpdated = true;
        return { ...fee, paid: paidAmount, status: "Paid", paidDate: today, method: "PromptPay (Ksher)", ksherTransId: transId };
      }
      return fee;
    });

    if (feeUpdated) {
      const fee = smsData.fees.find(f => f.id === orderNo);
      smsData.transactions = [...(smsData.transactions || []), {
        id: `TXN-KS-${Date.now()}`,
        date: today, type: "Income", category: "Tuition",
        description: `${fee?.studentId || orderNo} — ${fee?.description || orderNo} [Ksher ${transId}]`,
        amount: paidAmount, account: "Main Account",
      }];
      const saveRes = await fetch(dataUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set", data: smsData }),
      });
      if (!saveRes.ok) throw new Error(`data SET failed: ${saveRes.status}`);
      console.log(`ksher-notify: fee ${orderNo} marked Paid ✅`);
    } else {
      console.log(`ksher-notify: fee ${orderNo} not found or already Paid`);
    }
  } catch (err) {
    console.error("ksher-notify error:", err.message);
  }

  return OK;
};
