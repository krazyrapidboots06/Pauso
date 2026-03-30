import { getStore } from "@netlify/blobs";

const STORE = "advex-sms-files";
const HEADERS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEADERS });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: HEADERS });

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const key = formData.get("key");

    if (!file || !key) return new Response(JSON.stringify({ error: "Missing file or key" }), { status: 400, headers: HEADERS });
    if (file.size > 10 * 1024 * 1024) return new Response(JSON.stringify({ error: "File exceeds 10MB" }), { status: 400, headers: HEADERS });

    const store = getStore(STORE);
    const safeKey = key.replace(/[^a-zA-Z0-9/_\-\.]/g, "_");
    const arrayBuffer = await file.arrayBuffer();

    await store.set(safeKey, arrayBuffer, {
      metadata: { name: file.name, type: file.type, size: file.size, uploadedAt: new Date().toISOString() },
    });

    return new Response(JSON.stringify({ ok: true, key: safeKey, name: file.name, type: file.type, size: file.size, uploadedAt: new Date().toISOString() }), { headers: HEADERS });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: HEADERS });
  }
};
