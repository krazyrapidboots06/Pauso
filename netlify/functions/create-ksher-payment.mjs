import crypto from "crypto";

const KSHER_URL = "https://gateway.ksher.com/api/gateway_pay";
const APP_ID    = process.env.KSHER_APP_ID;
const PRIV_KEY  = process.env.KSHER_PRIVATE_KEY;

function fixPem(raw) {
  const body = raw
    .replace(/-----BEGIN RSA PRIVATE KEY-----/g, "")
    .replace(/-----END RSA PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "")
    .match(/.{1,64}/g)
    .join("\n");
  return `-----BEGIN RSA PRIVATE KEY-----\n${body}\n-----END RSA PRIVATE KEY-----`;
}

// Strip non-ASCII characters to avoid encoding issues in signature
function toAscii(str) {
  return str.replace(/[^\x00-\x7F]/g, "").replace(/\s+/g, " ").trim().slice(0, 64);
}

function buildSign(paramsToSign, rawPem) {
  const pem = fixPem(rawPem);
  const sortedStr = Object.keys(paramsToSign)
    .filter(k => paramsToSign[k] !== "" && paramsToSign[k] !== undefined && paramsToSign[k] !== null)
    .sort()
    .map(k => `${k}=${paramsToSign[k]}`)
    .join("&");
  console.log("[Ksher] Sign string:", sortedStr);
  const signer = crypto.createSign("SHA256");
  signer.update(sortedStr, "utf8");
  signer.end();
  return signer.sign(pem, "hex");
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
    const orderCode    = String(orderNo).replace(/[^a-zA-Z0-9]/g, "").slice(0, 32) || `ORD${Date.now()}`;
    const siteBase     = "https://sms.advex.ac.th";
    const safeProduct  = toAscii(productName) || "Application Fee"; // ASCII only for signature

    const paramsForSign = {
      appid:                 APP_ID,
      channel_list:          "promptpay,card,linepay,truemoney,airpay",
      fee_type:              String(currency).toUpperCase(),
      mch_code:              orderCode,
      mch_order_no:          orderCode,
      mch_redirect_url:      siteBase,
      mch_redirect_url_fail: siteBase,
      nonce_str,
      product_name:          safeProduct,
      total_fee:             String(Math.round(Number(amount) * 100)),
      // refer_url excluded from sign — Ksher does NOT verify it in signature
    };

    const sign = buildSign(paramsForSign, PRIV_KEY);

    // Send all params + refer_url (required by Ksher but not in signature)
    const formBody = Object.entries({ ...paramsForSign, refer_url: siteBase, sign })
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");

    console.log("[Ksher] product_name (ascii):", safeProduct, "| total_fee:", paramsForSign.total_fee);

    const ksherRes = await fetch(KSHER_URL, {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    formBody,
    });

    const raw = await ksherRes.text();
    console.log("[Ksher] Response:", raw);

    let result;
    try { result = JSON.parse(raw); }
    catch { return { statusCode: 502, body: JSON.stringify({ error: `Non-JSON: ${raw}` }) }; }

    if (result.code !== 0) {
      return { statusCode: 400, body: JSON.stringify({ error: `Ksher error ${result.code}: ${result.msg}` }) };
    }

    const pay_url = result.data?.pay_content || result.data?.pay_url || result.data?.redirect_url;
    if (!pay_url) {
      return { statusCode: 502, body: JSON.stringify({ error: "No pay_content in response", raw: result }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pay_url, mch_order_no: orderCode }),
    };

  } catch (err) {
    console.error("[Ksher] Error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
