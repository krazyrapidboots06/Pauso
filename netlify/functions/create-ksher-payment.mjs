import crypto from "crypto";

const KSHER_URL = "https://gateway.ksher.com/api/gateway_pay";
const APP_ID    = process.env.KSHER_APP_ID;       // e.g. "mch42311"
const PRIV_KEY  = process.env.KSHER_PRIVATE_KEY;  // PEM string

/* ── Build RSA signature (SHA256withRSA) ──────────────────── */
function buildSign(params, privateKeyPem) {
  // 1. Sort keys alphabetically, exclude "sign" itself
  const sorted = Object.keys(params)
    .filter(k => k !== "sign" && params[k] !== "" && params[k] !== undefined)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join("&");

  // 2. Sign with RSA-SHA256
  const pem = privateKeyPem.includes("-----") ? privateKeyPem : `-----BEGIN RSA PRIVATE KEY-----\n${privateKeyPem}\n-----END RSA PRIVATE KEY-----`;
  const sign = crypto.createSign("SHA256");
  sign.update(sorted);
  sign.end();
  return sign.sign(pem, "hex");
}

/* ── Netlify Function handler ─────────────────────────────── */
export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    if (!APP_ID)   throw new Error("KSHER_APP_ID env var not set");
    if (!PRIV_KEY) throw new Error("KSHER_PRIVATE_KEY env var not set");

    const body = JSON.parse(event.body || "{}");
    const { amount, currency = "THB", orderNo, productName = "Application Fee", studentId = "" } = body;

    if (!amount || !orderNo) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing amount or orderNo" }) };
    }

    const nonce_str = crypto.randomBytes(8).toString("hex");
    const mch_code  = orderNo.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || `ORD${Date.now()}`;

    // redirect URLs — send user back to the site after payment
    const siteBase = "https://sms.advex.ac.th";
    const redirect_ok   = `${siteBase}/?payment=success&ref=${mch_code}`;
    const redirect_fail = `${siteBase}/?payment=failed&ref=${mch_code}`;

    // fee is in Satang (smallest unit) for THB → multiply by 100
    // For other currencies keep as is but Ksher TH mainly uses THB
    const fee = currency === "THB" ? Math.round(Number(amount) * 100) : Math.round(Number(amount) * 100);

    const params = {
      appid:                  APP_ID,
      nonce_str:              nonce_str,
      channel_list:           "promptpay,card,linepay,truemoney,airpay",
      mch_code:               mch_code,
      mch_redirect_url:       redirect_ok,
      mch_redirect_url_fail:  redirect_fail,
      fee:                    String(fee),
      note:                   productName.slice(0, 64),
    };

    // Build signature
    params.sign = buildSign(params, PRIV_KEY);

    // POST to Ksher as form-urlencoded
    const formBody = Object.entries(params)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");

    const ksherRes = await fetch(KSHER_URL, {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    formBody,
    });

    if (!ksherRes.ok) {
      const txt = await ksherRes.text();
      console.error("Ksher HTTP error:", ksherRes.status, txt);
      return { statusCode: 502, body: JSON.stringify({ error: `Ksher HTTP ${ksherRes.status}: ${txt}` }) };
    }

    const result = await ksherRes.json();
    console.log("Ksher response:", JSON.stringify(result));

    // Ksher returns { code: 0, data: { pay_url: "...", ... } }
    if (result.code !== 0) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: `Ksher error ${result.code}: ${result.msg || "Unknown"}` }),
      };
    }

    const pay_url = result.data?.pay_url || result.data?.redirect_url;
    if (!pay_url) {
      return { statusCode: 502, body: JSON.stringify({ error: "No pay_url in Ksher response", raw: result }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pay_url,
        mch_code,
        ksher_order_no: result.data?.ksher_order_no,
      }),
    };

  } catch (err) {
    console.error("create-ksher-payment error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
