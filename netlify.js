// Netlify Blobs — data storage via /api/data function
const API = "/api/data";

export const readData = async () => {
  const res = await fetch(API);
  if (!res.ok) throw new Error(`Read failed: ${res.status}`);
  const data = await res.json();
  return data; // null if empty
};

export const writeData = async (data) => {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Save failed: ${res.status}`);
  return res.json();
};

export const downloadBackup = async () => {
  const res = await fetch("/api/backup");
  if (!res.ok) throw new Error("Backup failed");
  const blob = await res.blob();
  const date = new Date().toISOString().slice(0, 10);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ADVEX-SMS-Backup-${date}.json`;
  a.click();
};
