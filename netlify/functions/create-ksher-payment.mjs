import crypto from "crypto";

const KSHER_URL = "https://gateway.ksher.com/api/gateway_pay";
const APP_ID    = process.env.KSHER_APP_ID;
const PRIV_KEY  = process.env.KSHER_PRIVATE_KEY;

/* ── Fix PEM format: replace spaces with newlines inside base64 body ── */
function fixPem(raw) {
  if (!raw) return "";
  // Normalize: the key stored in env has spaces instead of \n
  // Extract header, body, footer and reformat properly
  const cleaned = raw
    .replace(/-----BEGIN RSA PRIVATE KEY-----/, "")
    .replace(/-----END RSA PRIVATE KEY-----/, "")
    .replace(/\s+/g, "")   // strip all whitespace from body
    .match(/.{1,64}/g)      // split into 64-char lines
    .join("\n");
  return `-----BEGIN RSA PRIVATE KEY-----\n${cleaned}\n-----END RSA PRIVATE KEY-----`;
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

/* ── Handler ── */
export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, body: "" };
  if (event.httpMethod !== "POST")    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };

  try {
    if (!APP_ID)   throw new Error("KSHER_APP_ID env var not set");
    if (!PRIV_KEY) throw new Error("KSHER_PRIVATE_KEY env var not set");

    const body = JSON.parse(event.body || "{}");
    const { amount, currency = "THB", orderNo, productName = "Application Fee" } = body;

    if (!amount || !orderNo) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing amount or orderNo" }) };
    }

    const nonce_str = crypto.randomBytes(8).toString("hex");
    const mch_code  = String(orderNo).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || `ORD${Date.now()}`;

    const siteBase       = "https://sms.advex.ac.th";
    const redirect_ok   = `${siteBase}/?payment=success&ref=${mch_code}`;
    const redirect_fail = `${siteBase}/?payment=failed&ref=${mch_code}`;

    // Ksher fee is in satang (1 THB = 100 satang)
    const fee = String(Math.round(Number(amount) * 100));

    const params = {
      appid:                 APP_ID,
      nonce_str,
      channel_list:          "promptpay,card,linepay,truemoney,airpay",
      mch_code,
      mch_redirect_url:      redirect_ok,
      mch_redirect_url_fail: redirect_fail,
      fee,
      note:                  String(productName).slice(0, 64),
    };

    params.sign = buildSign(params, PRIV_KEY);

    const formBody = Object.entries(params)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");

    console.log("Calling Ksher:", KSHER_URL, "appid:", APP_ID, "mch_code:", mch_code, "fee:", fee);

    const ksherRes = await fetch(KSHER_URL, {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    formBody,
    });

    const responseText = await ksherRes.text();
    console.log("Ksher raw response:", responseText);

    let result;
    try { result = JSON.parse(responseText); }
    catch { return { statusCode: 502, body: JSON.stringify({ error: `Ksher non-JSON: ${responseText}` }) }; }

    if (result.code !== 0) {
      return { statusCode: 400, body: JSON.stringify({ error: `Ksher error ${result.code}: ${result.msg || "Unknown"}`, raw: result }) };
    }

    const pay_url = result.data?.pay_url || result.data?.redirect_url;
    if (!pay_url) {
      return { statusCode: 502, body: JSON.stringify({ error: "No pay_url in response", raw: result }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pay_url, mch_code, ksher_order_no: result.data?.ksher_order_no }),
    };

  } catch (err) {
    console.error("create-ksher-payment error:", err.message, err.stack);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
