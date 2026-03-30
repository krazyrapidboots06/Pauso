// Google Drive — data storage
const FOLDER_NAME = "SchoolSMS";
const FILE_NAME = "data.json";
let _token = null;
let _folderId = null;

export const setToken = (t) => { _token = t; };

const authHeader = () => ({ Authorization: `Bearer ${_token}` });

const api = async (url, opts = {}) => {
  const res = await fetch(url, {
    ...opts,
    headers: { ...authHeader(), ...opts.headers },
  });
  if (!res.ok) throw new Error(`Drive API ${res.status}: ${await res.text()}`);
  return res.json();
};

export const initDriveStructure = async () => {
  const search = await api(
    `https://www.googleapis.com/drive/v3/files?q=name='${FOLDER_NAME}'+and+mimeType='application/vnd.google-apps.folder'+and+trashed=false&fields=files(id)&corpora=user`
  );
  if (search.files?.length > 0) {
    _folderId = search.files[0].id;
  } else {
    const f = await api("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
    });
    _folderId = f.id;
  }
};

export const readData = async () => {
  if (!_folderId) await initDriveStructure();
  const search = await api(
    `https://www.googleapis.com/drive/v3/files?q=name='${FILE_NAME}'+and+'${_folderId}'+in+parents+and+trashed=false&fields=files(id)`
  );
  if (!search.files?.length) return null;
  const fileId = search.files[0].id;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: authHeader() }
  );
  if (!res.ok) throw new Error("Failed to read data.json");
  const data = await res.json();
  return { data, fileId };
};

export const writeData = async (data, fileId) => {
  if (!_folderId) await initDriveStructure();
  const body = JSON.stringify(data);
  if (fileId) {
    await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
      method: "PATCH",
      headers: { ...authHeader(), "Content-Type": "application/json" },
      body,
    });
    return { id: fileId };
  } else {
    const meta = await api("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: FILE_NAME, parents: [_folderId], mimeType: "application/json" }),
    });
    await fetch(`https://www.googleapis.com/upload/drive/v3/files/${meta.id}?uploadType=media`, {
      method: "PATCH",
      headers: { ...authHeader(), "Content-Type": "application/json" },
      body,
    });
    return { id: meta.id };
  }
};

export const uploadFile = async (file) => {
  if (!_folderId) await initDriveStructure();
  const meta = { name: file.name, parents: [_folderId] };
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" }));
  form.append("file", file);
  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,mimeType",
    { method: "POST", headers: authHeader(), body: form }
  );
  if (!res.ok) throw new Error("Upload failed");
  const d = await res.json();
  return {
    driveFileId: d.id, name: d.name, size: d.size, type: d.mimeType,
    url: `https://drive.google.com/file/d/${d.id}/view`,
    uploadedAt: new Date().toISOString().slice(0, 10),
  };
};

export const deleteFile = async (fileId) => {
  if (!fileId) return;
  await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: "DELETE", headers: authHeader(),
  });
};

export const downloadBackup = async () => {
  const result = await readData();
  if (!result) { alert("No data found to backup"); return; }
  const date = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ADVEX-SMS-Backup-${date}.json`;
  a.click();
};
