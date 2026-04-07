import crypto from "crypto";

const CHANNEL_SECRET = process.env.ADVEXLINE_CHANNEL_SECRET;
const CHANNEL_TOKEN  = process.env.ADVEXLINE_CHANNEL_ACCESS_TOKEN;
const SITE_ID        = process.env.NETLIFY_SITE_ID;
const NETLIFY_TOKEN  = process.env.NETLIFY_TOKEN;
const DATA_STORE     = "advex-sms";
const DATA_KEY       = "data.json";
const LINE_API       = "https://api.line.me/v2/bot";

const blobURL = (store, key) => `https://api.netlify.com/api/v1/blobs/${SITE_ID}/${store}/${key}`;
async function readData() {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), { headers: { Authorization: `Bearer ${NETLIFY_TOKEN}` } });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`readData: ${res.status}`);
  return res.json();
}
async function writeData(data) {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), {
    method: "PUT", headers: { Authorization: `Bearer ${NETLIFY_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`writeData: ${res.status}`);
}
async function replyMessage(replyToken, messages) {
  await fetch(`${LINE_API}/message/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${CHANNEL_TOKEN}` },
    body: JSON.stringify({ replyToken, messages }),
  });
}
export async function pushMessage(userId, messages) {
  const res = await fetch(`${LINE_API}/message/push`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${CHANNEL_TOKEN}` },
    body: JSON.stringify({ to: userId, messages }),
  });
  return res.ok;
}
function textMsg(text) { return { type: "text", text }; }
function verifySignature(body, signature) {
  if (!CHANNEL_SECRET || !signature) return false;
  const hash = crypto.createHmac("SHA256", CHANNEL_SECRET).update(body).digest("base64");
  return hash === signature;
}

async function handleEvent(event, data) {
  const userId = event.source?.userId;
  if (!userId) return;

  if (event.type === "follow") {
    const student = (data.students || []).find(s => s.lineUserId === userId);
    if (student) {
      await replyMessage(event.replyToken, [textMsg(`🎓 Welcome back, ${student.firstName}!

Your account is already linked.
Type "help" to see what I can do for you.`)]);
    } else {
      await replyMessage(event.replyToken, [textMsg(`Welcome to ADVEX Management School!\n\nTo receive personalized notifications (fee reminders, schedules, receipts), please link your account:\n\nType "link" to get started\n\nOr visit: https://sms.advex.ac.th/?line-link=${userId}`)]);
    }
    return;
  }
  if (event.type === "unfollow") {
    const student = (data.students || []).find(s => s.lineUserId === userId);
    if (student) {
      const updated = { ...data, students: data.students.map(s => s.lineUserId === userId ? { ...s, lineUserId: null, lineDisplayName: null } : s) };
      await writeData(updated);
    }
    return;
  }
  if (event.type === "message" && event.message?.type === "text") {
    const text = event.message.text.trim().toLowerCase();
    if (text === "link") {
      const student = (data.students || []).find(s => s.lineUserId === userId);
      if (student) {
        await replyMessage(event.replyToken, [textMsg(`Your account is already linked to ${student.firstName} ${student.lastName} (${student.id}).\n\nType "unlink" to disconnect.`)]);
      } else {
        await replyMessage(event.replyToken, [textMsg(`To link your LINE account, please visit:\n\nhttps://sms.advex.ac.th/?line-link=${userId}\n\nYou will need to verify your email address with a one-time code.`)]);
      }
      return;
    }
    if (text === "unlink") {
      const student = (data.students || []).find(s => s.lineUserId === userId);
      if (!student) { await replyMessage(event.replyToken, [textMsg("❌ Your LINE account is not linked.

Type \"link\" to connect.")]); return; }
      const updated = { ...data, students: data.students.map(s => s.lineUserId === userId ? { ...s, lineUserId: null, lineDisplayName: null } : s) };
      await writeData(updated);
      await replyMessage(event.replyToken, [textMsg(`Your LINE account has been unlinked from ${student.firstName} ${student.lastName}.\n\nType "link" to reconnect anytime.`)]);
      return;
    }
    if (text === "status" || text === "fees") {
      const student = (data.students || []).find(s => s.lineUserId === userId);
      if (!student) { await replyMessage(event.replyToken, [textMsg('🔒 Please link your account first.

Type "link" to get started.')]); return; }
      const fees = (data.fees || []).filter(f => f.studentId === student.id && f.status !== "Cancelled" && f.status !== "Written Off");
      const unpaid = fees.filter(f => f.status !== "Paid");
      if (unpaid.length === 0) {
        await replyMessage(event.replyToken, [textMsg(`✅ All Clear!

Hi ${student.firstName}, all your fees are paid.
No outstanding balance. 🎉`)]);
      } else {
        const total = unpaid.reduce((s, f) => s + (f.amount - (f.paid || 0)), 0);
        const lines = unpaid.map(f => `- ${f.description}: ${(f.amount - (f.paid || 0)).toLocaleString()} (due ${f.dueDate || "TBD"})`).join("\n");
        await replyMessage(event.replyToken, [textMsg(`Hi ${student.firstName}, your outstanding fees:\n\n${lines}\n\nTotal: ${total.toLocaleString()}\n\nPay online: https://sms.advex.ac.th/?pay=1`)]);
      }
      return;
    }
    if (text === "help") {
      await replyMessage(event.replyToken, [textMsg(`ADVEX LINE Commands:\n\nlink - Link your student account\nunlink - Disconnect your account\nstatus - Check your fee balance\nhelp - Show this menu\n\nPay tuition: https://sms.advex.ac.th/?pay=1\nSupport: admission@advex.ac.th`)]);
      return;
    }
    await replyMessage(event.replyToken, [textMsg('Thank you for your message. Type "help" to see available commands.\n\nFor urgent inquiries, contact admission@advex.ac.th')]);
  }
}

export const handler = async (event) => {
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  const signature = event.headers["x-line-signature"] || event.headers["X-Line-Signature"];
  if (!verifySignature(event.body, signature)) {
    console.error("[LINE] Invalid signature");
    return { statusCode: 401, headers, body: JSON.stringify({ error: "Invalid signature" }) };
  }
  try {
    const body = JSON.parse(event.body);
    const events = body.events || [];
    if (events.length === 0) return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    const data = await readData();
    for (const evt of events) { try { await handleEvent(evt, data); } catch (e) { console.error("[LINE] Error:", e.message); } }
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  } catch (e) {
    console.error("[LINE] Webhook error:", e.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};
