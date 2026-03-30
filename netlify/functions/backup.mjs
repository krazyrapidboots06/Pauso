const SITE_ID = process.env.NETLIFY_SITE_ID;
const TOKEN   = process.env.NETLIFY_TOKEN;
const BASE    = `https://api.netlify.com/api/v1/blobs/${SITE_ID}/advex-sms`;

export const handler = async () => {
  const res = await fetch(`${BASE}/data.json`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  const rawData = res.ok ? await res.json() : {};
  const date = new Date().toISOString().slice(0, 10);
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="ADVEX-SMS-Backup-${date}.json"`,
      "Access-Control-Allow-Origin": "*",
    },
    body: JSON.stringify({ exportedAt: new Date().toISOString(), version: "2.0", data: rawData }, null, 2),
  };
};
