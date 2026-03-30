// Netlify Blobs service — replaces Google Drive

/* ── Data (data.json) ── */
export const readData = async () => {
  try {
    const res = await fetch("/api/data");
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error("readData error:", e);
    return null;
  }
};

export const writeData = async (data) => {
  try {
    const res = await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`Save failed: ${res.status}`);
    return { ok: true };
  } catch (e) {
    console.error("writeData error:", e);
    throw e;
  }
};

/* ── File uploads ── */
// key format: "STU-001/passport.pdf" or "APP-ABC/passport.pdf"
export const uploadFile = async (file, key) => {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("key", key);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Upload failed");
  }
  return await res.json();
};

/* ── File URL ── */
export const getFileUrl = (key) =>
  key ? `/api/download?key=${encodeURIComponent(key)}` : null;

/* ── Backup download ── */
export const downloadBackup = () => {
  const date = new Date().toISOString().slice(0, 10);
  const a = document.createElement("a");
  a.href = "/api/backup";
  a.download = `ADVEX-SMS-Backup-${date}.json`;
  a.click();
};
