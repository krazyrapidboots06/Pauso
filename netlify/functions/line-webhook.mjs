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
      await replyMessage(event.replyToken, [textMsg("\u{1f393} Welcome back, " + student.firstName + "!\n\nYour account is already linked.\nType \"help\" to see what I can do for you.")]);
    } else {
      await replyMessage(event.replyToken, [textMsg("\u{1f393} Welcome to ADVEX Management School!\n\n\u2728 Link your account to receive:\n\u{1f4b3} Fee payment reminders\n\u{1f4e8} Payment receipts\n\u{1f4c5} Schedule notifications\n\u{1f4e2} Important announcements\n\n\u{1f449} Type \"link\" to get started\n\n\u2753 Type \"help\" anytime for commands")]);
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
        await replyMessage(event.replyToken, [textMsg("\u{1f517} Already Linked\n\n\u{1f464} " + student.firstName + " " + student.lastName + "\n\u{1f194} " + student.id + "\n\nType \"unlink\" to disconnect.")]);
      } else {
        await replyMessage(event.replyToken, [textMsg("\u{1f517} Link Your Account\n\nTap the link below to connect your LINE to your student record:\n\n\u{1f449} https://sms.advex.ac.th/?line-link=" + userId + "\n\n\u{1f4e7} You'll verify with your student email + a one-time code.")]);
      }
      return;
    }
    if (text === "unlink") {
      const student = (data.students || []).find(s => s.lineUserId === userId);
      if (!student) { await replyMessage(event.replyToken, [textMsg("\u274c Not Linked\n\nYour LINE account is not connected to any student record.\n\nType \"link\" to connect.")]); return; }
      const updated = { ...data, students: data.students.map(s => s.lineUserId === userId ? { ...s, lineUserId: null, lineDisplayName: null } : s) };
      await writeData(updated);
      await replyMessage(event.replyToken, [textMsg("\u2705 Unlinked\n\nYour LINE has been disconnected from " + student.firstName + " " + student.lastName + ".\n\nYou will no longer receive notifications.\nType \"link\" to reconnect anytime.")]);
      return;
    }
    if (text === "status" || text === "fees") {
      const student = (data.students || []).find(s => s.lineUserId === userId);
      if (!student) { await replyMessage(event.replyToken, [textMsg("\u{1f512} Not Linked\n\nPlease link your account first.\nType \"link\" to get started.")]); return; }
      const fees = (data.fees || []).filter(f => f.studentId === student.id && f.status !== "Cancelled" && f.status !== "Written Off");
      const unpaid = fees.filter(f => f.status !== "Paid");
      if (unpaid.length === 0) {
        await replyMessage(event.replyToken, [textMsg("\u2705 All Clear!\n\nHi " + student.firstName + ", all your fees are paid.\nNo outstanding balance. \u{1f389}")]);
      } else {
        const today = new Date().toISOString().slice(0,10);
        const total = unpaid.reduce((s, f) => s + (f.amount - (f.paid || 0)), 0);
        const lines = unpaid.map(f => {
          const bal = (f.amount - (f.paid || 0)).toLocaleString();
          const overdue = f.status === "Overdue" || (f.dueDate && f.dueDate < today);
          return (overdue ? "\u{1f534}" : "\u{1f7e1}") + " " + f.description + "\n   \u{1f4b0} " + bal + " THB" + (f.dueDate ? " \u{1f4c5} " + f.dueDate : "");
        }).join("\n\n");
        await replyMessage(event.replyToken, [textMsg("\u{1f4cb} Fee Summary\n\nHi " + student.firstName + ":\n\n" + lines + "\n\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\u{1f4b0} Total: " + total.toLocaleString() + " THB\n\n\u{1f4b3} Pay now:\nhttps://sms.advex.ac.th/?pay=1")]);
      }
      return;
    }
    if (text === "help" || text === "hello") {
      await replyMessage(event.replyToken, [{
        type: "text",
        text: "\u{1f393} ADVEX LINE Bot\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\nTap a button below or type a command:\n\n\u{1f4b3} Pay Tuition:\nhttps://sms.advex.ac.th/?pay=1\n\n\u{1f4de} Support: admission@advex.ac.th",
        quickReply: {
          items: [
            { type: "action", action: { type: "message", label: "\u{1f4cb} Check Fees", text: "status" } },
            { type: "action", action: { type: "uri", label: "\u{1f517} Link Account", uri: "https://sms.advex.ac.th/?line-link=" + userId } },
            { type: "action", action: { type: "message", label: "\u{1f512} Unlink", text: "unlink" } },
            { type: "action", action: { type: "uri", label: "\u{1f4b3} Pay Tuition", uri: "https://sms.advex.ac.th/?pay=1" } },
            { type: "action", action: { type: "message", label: "\u2753 Help", text: "help" } },
          ]
        }
      }]);
      return;
    }
    await replyMessage(event.replyToken, [textMsg("\u{1f914} I didn't understand that.\n\nType \"help\" to see available commands.\n\n\u{1f4de} For urgent inquiries:\nadmission@advex.ac.th")]);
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
