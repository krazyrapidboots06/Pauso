// netlify/functions/create-ksher-payment.mjs
// Creates a Ksher Gateway payment order and returns the redirect pay URL.
//
// POST /.netlify/functions/create-ksher-payment
// Body: { studentId, amount, currency, orderNo, productName }
// Response: { pay_url } or { error }
//
// Required env vars in Netlify Dashboard:
//   KSHER_APP_ID   — your Ksher merchant app ID
//   KSHER_API_KEY  — your Ksher API secret key (used for SHA256 signing)
//
// Ksher docs: https://api.ksher.net/KsherAPI/dev/apis/gateway_pay.html

import crypto from "crypto";

// Build a HMAC-SHA256 signature per Ksher signing spec:
// 1. Sort params alphabetically by key
// 2. Concat as key=value&key=value
// 3. Append &key=<API_SECRET>
// 4. SHA256 hex digest (uppercase)
function buildSign(params, apiKey) {
  const sortedKeys = Object.keys(params).filter(k => k !== "sign" && params[k] !== "" && params[k] !== undefined).sort();
  const stringA = sortedKeys.map(k => `${k}=${params[k]}`).join("&");
  const stringToSign = stringA + "&key=" + apiKey;
  return crypto.createHash("sha256").update(stringToSign, "utf8").digest("hex").toUpperCase();
}

// Generate a nonce string (16 random hex bytes)
function nonce() {
  return crypto.randomBytes(16).toString("hex");
}

// Ksher timestamp format: YYYYMMDDHHmmss00S  (14 digits + "00S")
function ksherTimestamp() {
  const now = new Date();
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return (
    now.getUTCFullYear() +
    pad(now.getUTCMonth() + 1) +
    pad(now.getUTCDate()) +
    pad(now.getUTCHours()) +
    pad(now.getUTCMinutes()) +
    pad(now.getUTCSeconds()) +
    "00S"
  );
}

export const handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  // Handle CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const appId  = process.env.KSHER_APP_ID;
  const apiKey = process.env.KSHER_PRIVATE_KEY;

  if (!appId || !apiKey) {
    console.error("Missing KSHER_APP_ID or KSHER_API_KEY env vars");
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Ksher credentials not configured. Set KSHER_APP_ID and KSHER_API_KEY in Netlify environment variables." }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON body" }) };
  }

  const { studentId, amount, currency = "THB", orderNo, productName } = body;

  if (!amount || !orderNo || !productName) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing required fields: amount, orderNo, productName" }) };
  }

  // Ksher fee_type must be THB for Thai baht gateway
  const feeType = currency === "THB" ? "THB" : currency;

  // Ksher amount is in satang (1 THB = 100 satang)
  const totalFeeInt = Math.round(Number(amount) * 100);

  const baseUrl = "https://sms.advex.ac.th";

  const params = {
    appid:                process.env.KSHER_APP_ID,
    channel_list:         "promptpay,linepay,airpay,truemoney,card,kplusshop,bbl,ktb,scb,bay",
    fee_type:             feeType,
    mch_order_no:         orderNo,                        // unique fee ID e.g. "FEE-001"
    mch_code:             orderNo,
    product_name:         productName.slice(0, 100),      // max 100 chars
    refer_url:            baseUrl,
    mch_redirect_url:     `${baseUrl}/?payment=success&order=${orderNo}`,
    mch_redirect_url_fail:`${baseUrl}/?payment=fail&order=${orderNo}`,
    mch_notify_url:       `${baseUrl}/.netlify/functions/ksher-notify`,
    total_fee:            totalFeeInt,
    nonce_str:            nonce(),
    time_stamp:           ksherTimestamp(),
    lang:                 "th",
    // Optional: attach student reference in custom field
    ...(studentId ? { attach: studentId } : {}),
  };

  params.sign = buildSign(params, apiKey);

  try {
    const ksherRes = await fetch("https://api.ksher.net/api/gateway/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json", "appid": appId },
      body: JSON.stringify(params),
    });

    const ksherData = await ksherRes.json();
    console.log("Ksher response:", JSON.stringify(ksherData));

    // Ksher returns code 200 (or "200") for success
    if (String(ksherData.code) === "200" && ksherData.data?.pay_content) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          pay_url:   ksherData.data.pay_content,  // redirect the student here
          order_no:  orderNo,
          amount:    amount,
          currency:  currency,
        }),
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: ksherData.message || "Ksher returned an error", ksher_code: ksherData.code, raw: ksherData }),
    };

  } catch (err) {
    console.error("Ksher API error:", err.message);
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: "Failed to reach Ksher API", detail: err.message }),
    };
  }
};
