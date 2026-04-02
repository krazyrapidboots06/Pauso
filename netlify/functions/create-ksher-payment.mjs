import crypto from "crypto";

const KSHER_URL = "https://gateway.ksher.com/api/gateway_pay";
const APP_ID    = process.env.KSHER_APP_ID;
const PRIV_KEY  = process.env.KSHER_PRIVATE_KEY;

/* ── Fix PEM: spaces → proper newlines ── */
function fixPem(raw) {
  const body = raw
    .replace(/-----BEGIN RSA PRIVATE KEY-----/g, "")
    .replace(/-----END RSA PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "")
    .match(/.{1,64}/g)
    .join("\n");
  return `-----BEGIN RSA PRIVATE KEY-----\n${body}\n-----END RSA PRIVATE KEY-----`;
}

/* ── RSA-SHA256 signature ── */
function buildSign(params, rawPem) {
  const pem = fixPem(rawPem);
  const sortedStr = Object.keys(params)
    .filter(k => k !== "sign" && params[k] !== "" && params[k] !== undefined)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join("&");

  const sign = crypto.createSign("SHA256");
  sign.update(sortedStr);
  sign.end();
  return sign.sign(pem, "hex");
}

export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, body: "" };
  if (event.httpMethod !== "POST")    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };

  try {
    if (!APP_ID)   throw new Error("KSHER_APP_ID not set");
    if (!PRIV_KEY) throw new Error("KSHER_PRIVATE_KEY not set");

    const body = JSON.parse(event.body || "{}");
    const { amount, currency = "THB", orderNo, productName = "Application Fee" } = body;

    if (!amount || !orderNo) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing amount or orderNo" }) };
    }

    const nonce_str    = crypto.randomBytes(8).toString("hex");
    // mch_order_no must be alphanumeric, max 32 chars
    const mch_order_no = String(orderNo).replace(/[^a-zA-Z0-9]/g, "").slice(0, 32) || `ORD${Date.now()}`;

    const siteBase           = "https://sms.advex.ac.th";
    const mch_redirect_url      = `${siteBase}/?payment=success&ref=${mch_order_no}`;
    const mch_redirect_url_fail = `${siteBase}/?payment=failed&ref=${mch_order_no}`;

    // Ksher fee = satang (THB × 100)
    const fee = String(Math.round(Number(amount) * 100));

    const params = {
      appid:                  APP_ID,
      nonce_str,
      channel_list:           "promptpay,card,linepay,truemoney,airpay",
      mch_order_no,           // ← correct param name
      mch_redirect_url,
      mch_redirect_url_fail,
      fee,
      note:                   String(productName).slice(0, 64),
    };

    params.sign = buildSign(params, PRIV_KEY);

    const formBody = Object.entries(params)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");

    console.log("→ Ksher params (excl sign):", Object.fromEntries(Object.entries(params).filter(([k]) => k !== "sign")));

    const ksherRes = await fetch(KSHER_URL, {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    formBody,
    });

    const raw = await ksherRes.text();
    console.log("← Ksher response:", raw);

    let result;
    try { result = JSON.parse(raw); }
    catch { return { statusCode: 502, body: JSON.stringify({ error: `Non-JSON from Ksher: ${raw}` }) }; }

    if (result.code !== 0) {
      return { statusCode: 400, body: JSON.stringify({ error: `Ksher error ${result.code}: ${result.msg}`, raw: result }) };
    }

    const pay_url = result.data?.pay_url || result.data?.redirect_url;
    if (!pay_url) {
      return { statusCode: 502, body: JSON.stringify({ error: "No pay_url in Ksher response", raw: result }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pay_url, mch_order_no, ksher_order_no: result.data?.ksher_order_no }),
    };

  } catch (err) {
    console.error("create-ksher-payment error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
