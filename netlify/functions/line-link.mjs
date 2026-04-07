const SITE_ID       = process.env.NETLIFY_SITE_ID;
const NETLIFY_TOKEN = process.env.NETLIFY_TOKEN;
const CHANNEL_TOKEN = process.env.ADVEXLINE_CHANNEL_ACCESS_TOKEN;
const DATA_STORE    = "advex-sms";
const DATA_KEY      = "data.json";
const LINE_API      = "https://api.line.me/v2/bot";

const blobURL = (store, key) => `https://api.netlify.com/api/v1/blobs/${SITE_ID}/${store}/${key}`;
async function readData() {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), { headers: { Authorization: `Bearer ${NETLIFY_TOKEN}` } });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`readData: ${res.status}`);
  return res.json();
}
async function writeData(data) {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), { method: "PUT", headers: { Authorization: `Bearer ${NETLIFY_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (!res.ok) throw new Error(`writeData: ${res.status}`);
}
async function getLineProfile(userId) {
  try { const res = await fetch(`${LINE_API}/profile/${userId}`, { headers: { Authorization: `Bearer ${CHANNEL_TOKEN}` } }); if (res.ok) return res.json(); } catch {}
  return null;
}
async function pushMessage(userId, text) {
  await fetch(`${LINE_API}/message/push`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${CHANNEL_TOKEN}` }, body: JSON.stringify({ to: userId, messages: [{ type: "text", text }] }) });
}
async function validateSession(email, token) {
  if (!email || !token) return false;
  const key = `paysession-${Buffer.from(email).toString("base64").replace(/[+/=]/g, c => ({ "+": "-", "/": "_", "=": "" })[c])}`;
  try {
    const res = await fetch(blobURL(DATA_STORE, key), { headers: { Authorization: `Bearer ${NETLIFY_TOKEN}` } });
    if (!res.ok) return false;
    const session = await res.json();
    return session.token === token && Date.now() <= session.expiresAt;
  } catch { return false; }
}

export const handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  try {
    const body = JSON.parse(event.body || "{}");
    const { email, sessionToken, lineUserId, studentId } = body;
    if (!email || !sessionToken || !lineUserId || !studentId) return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing required fields" }) };
    const valid = await validateSession(email, sessionToken);
    if (!valid) return { statusCode: 401, headers, body: JSON.stringify({ error: "Session expired. Please verify your email again." }) };
    const data = await readData();
    const student = (data.students || []).find(s => s.id === studentId);
    if (!student) return { statusCode: 404, headers, body: JSON.stringify({ error: "Student not found" }) };
    const existingLink = (data.students || []).find(s => s.lineUserId === lineUserId && s.id !== studentId);
    if (existingLink) return { statusCode: 409, headers, body: JSON.stringify({ error: `This LINE account is already linked to ${existingLink.firstName} ${existingLink.lastName}. Send "unlink" in LINE first.` }) };
    const profile = await getLineProfile(lineUserId);
    const updated = { ...data, students: data.students.map(s => s.id === studentId ? { ...s, lineUserId, lineDisplayName: profile?.displayName || null, lineLinkedAt: new Date().toISOString() } : s) };
    await writeData(updated);
    await pushMessage(lineUserId, `Account linked successfully!\n\nStudent: ${student.firstName} ${student.lastName}\nID: ${student.id}\n\nYou will now receive:\n- Fee payment reminders\n- Payment receipts\n- Important announcements\n\nType "help" for available commands.`);
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, studentId, studentName: `${student.firstName} ${student.lastName}` }) };
  } catch (e) {
    console.error("[LINE Link] Error:", e.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};
