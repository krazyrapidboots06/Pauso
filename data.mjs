const SITE_ID = process.env.NETLIFY_SITE_ID;
const TOKEN   = process.env.NETLIFY_TOKEN;
const STORE   = "advex-sms";
const KEY     = "data.json";
const BASE    = `https://api.netlify.com/api/v1/blobs/${SITE_ID}/${STORE}`;
const H       = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: H, body: "" };

  if (event.httpMethod === "GET") {
    const res = await fetch(`${BASE}/${KEY}`, { headers: { Authorization: `Bearer ${TOKEN}` } });
    if (res.status === 404) return { statusCode: 200, headers: H, body: "null" };
    if (!res.ok) return { statusCode: 500, headers: H, body: JSON.stringify({ error: `${res.status}` }) };
    return { statusCode: 200, headers: H, body: await res.text() };
  }

  if (event.httpMethod === "POST") {
    const body = event.body || "";
    try { JSON.parse(body); } catch { return { statusCode: 400, headers: H, body: JSON.stringify({ error: "Invalid JSON" }) }; }
    const res = await fetch(`${BASE}/${KEY}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) return { statusCode: 500, headers: H, body: JSON.stringify({ error: `PUT ${res.status}` }) };
    return { statusCode: 200, headers: H, body: JSON.stringify({ ok: true }) };
  }

  return { statusCode: 405, headers: H, body: "Method not allowed" };
};
