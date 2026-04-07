const CHANNEL_TOKEN = process.env.ADVEXLINE_CHANNEL_ACCESS_TOKEN;
const SITE_ID       = process.env.NETLIFY_SITE_ID;
const NETLIFY_TOKEN = process.env.NETLIFY_TOKEN;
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
async function pushMessage(userId, messages) {
  const res = await fetch(`${LINE_API}/message/push`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${CHANNEL_TOKEN}` },
    body: JSON.stringify({ to: userId, messages }),
  });
  if (!res.ok) console.warn(`[LINE] Push failed for ${userId}: ${res.status}`);
  return res.ok;
}
function textMsg(text) { return { type: "text", text }; }
function addDays(dateStr, days) { const d = new Date(dateStr); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); }

export const handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  let body = {}; try { body = JSON.parse(event.body || "{}"); } catch { body = {}; }
  const isScheduled = typeof body.next_run === "string";
  const action = body.action || (isScheduled ? "send-reminder" : null);
  if (!action) return { statusCode: 400, headers, body: JSON.stringify({ error: "Expected action: send-reminder | broadcast | send" }) };

  try {
    const data = await readData();
    const today = new Date().toISOString().slice(0, 10);
    const in7days = addDays(today, 7);
    const students = data.students || [];
    const fees = data.fees || [];

    if (action === "send-reminder") {
      const linked = students.filter(s => s.lineUserId);
      if (linked.length === 0) return { statusCode: 200, headers, body: JSON.stringify({ ok: true, sent: 0, reason: "no linked students" }) };
      let sent = 0;
      for (const stu of linked) {
        const stuFees = fees.filter(f => f.studentId === stu.id && f.status !== "Paid" && f.status !== "Cancelled" && f.status !== "Written Off");
        const dueSoon = stuFees.filter(f => f.dueDate && f.dueDate >= today && f.dueDate <= in7days);
        const overdue = stuFees.filter(f => f.status === "Overdue" || (f.dueDate && f.dueDate < today));
        if (dueSoon.length > 0) {
          const lines = dueSoon.map(f => `- ${f.description}: ${(f.amount - (f.paid || 0)).toLocaleString()} (due ${f.dueDate})`).join("\n");
          const total = dueSoon.reduce((s, f) => s + (f.amount || 0) - (f.paid || 0), 0);
          if (await pushMessage(stu.lineUserId, [textMsg(`Payment Reminder\n\nHi ${stu.firstName}, you have ${dueSoon.length} fee(s) due within 7 days:\n\n${lines}\n\nTotal: ${total.toLocaleString()}\n\nPay now: https://sms.advex.ac.th/?pay=1`)])) sent++;
        }
        if (overdue.length > 0) {
          const lines = overdue.map(f => `- ${f.description}: ${(f.amount - (f.paid || 0)).toLocaleString()} (was due ${f.dueDate || "N/A"})`).join("\n");
          const total = overdue.reduce((s, f) => s + (f.amount || 0) - (f.paid || 0), 0);
          if (await pushMessage(stu.lineUserId, [textMsg(`Overdue Notice\n\nHi ${stu.firstName}, you have ${overdue.length} overdue fee(s):\n\n${lines}\n\nTotal overdue: ${total.toLocaleString()}\n\nPlease pay: https://sms.advex.ac.th/?pay=1\nQuestions? admission@advex.ac.th`)])) sent++;
        }
      }
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, sent, linkedStudents: linked.length }) };
    }
    if (action === "broadcast") {
      const message = body.message;
      if (!message) return { statusCode: 400, headers, body: JSON.stringify({ error: "message required" }) };
      let targets = students.filter(s => s.lineUserId);
      if (body.filter?.studentId) targets = targets.filter(s => s.id === body.filter.studentId);
      if (body.filter?.status) targets = targets.filter(s => s.status === body.filter.status);
      let sent = 0;
      for (const stu of targets) { if (await pushMessage(stu.lineUserId, [textMsg(message)])) sent++; }
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, sent, total: targets.length }) };
    }
    if (action === "send") {
      const { studentId, message } = body;
      if (!studentId || !message) return { statusCode: 400, headers, body: JSON.stringify({ error: "studentId and message required" }) };
      const stu = students.find(s => s.id === studentId);
      if (!stu?.lineUserId) return { statusCode: 404, headers, body: JSON.stringify({ error: "Student not found or LINE not linked" }) };
      const ok = await pushMessage(stu.lineUserId, [textMsg(message)]);
      return { statusCode: 200, headers, body: JSON.stringify({ ok, studentId }) };
    }
    return { statusCode: 400, headers, body: JSON.stringify({ error: `Unknown action: ${action}` }) };
  } catch (e) {
    console.error("[LINE Notify] Error:", e.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};
