/**
 * Netlify Function: download-docs
 * Fetches files from Netlify Blobs and returns them as a ZIP archive
 * POST /api/download-docs  { keys: string[], filename?: string }
 */

import { getStore } from "@netlify/blobs";

// Minimal ZIP builder (no external deps needed)
function buildZip(files) {
  // files: [{ name: string, data: Uint8Array }]
  const encoder = new TextEncoder();
  const parts = [];
  const centralDir = [];
  let offset = 0;

  const crc32 = (data) => {
    let crc = 0xffffffff;
    const table = new Uint32Array(256).map((_, i) => {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      return c;
    });
    for (const byte of data) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  };

  const u16 = (n) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, n, true); return b; };
  const u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };

  for (const { name, data } of files) {
    const nameBytes = encoder.encode(name);
    const crc = crc32(data);
    const modTime = 0x5400; // 10:00
    const modDate = 0x5650; // 2026-03-12

    // Local file header
    const localHeader = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, // signature
      0x14, 0x00,             // version needed: 2.0
      0x00, 0x00,             // general purpose bit flag
      0x00, 0x00,             // compression: stored
      ...u16(modTime), ...u16(modDate),
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(nameBytes.length),
      0x00, 0x00,             // extra field length
      ...nameBytes,
    ]);

    // Central directory entry
    const cdEntry = new Uint8Array([
      0x50, 0x4b, 0x01, 0x02, // signature
      0x14, 0x00,             // version made by
      0x14, 0x00,             // version needed
      0x00, 0x00,
      0x00, 0x00,
      ...u16(modTime), ...u16(modDate),
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(nameBytes.length),
      0x00, 0x00,             // extra
      0x00, 0x00,             // comment
      0x00, 0x00,             // disk
      0x00, 0x00,             // internal attr
      0x00, 0x00, 0x00, 0x00, // external attr
      ...u32(offset),
      ...nameBytes,
    ]);

    parts.push(localHeader, data);
    centralDir.push(cdEntry);
    offset += localHeader.length + data.length;
  }

  const cdOffset = offset;
  const cdSize = centralDir.reduce((s, e) => s + e.length, 0);

  // End of central directory
  const eocd = new Uint8Array([
    0x50, 0x4b, 0x05, 0x06,
    0x00, 0x00,
    0x00, 0x00,
    ...u16(files.length),
    ...u16(files.length),
    ...u32(cdSize),
    ...u32(cdOffset),
    0x00, 0x00,
  ]);

  // Combine all
  const allParts = [...parts, ...centralDir, eocd];
  const totalLen = allParts.reduce((s, p) => s + p.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of allParts) { result.set(p, pos); pos += p.length; }
  return result;
}

export default async (req, context) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400 });
  }

  const { keys, filename = "documents" } = body;
  if (!keys || !Array.isArray(keys) || keys.length === 0) {
    return new Response(JSON.stringify({ error: "keys array required" }), { status: 400 });
  }

  try {
    const store = getStore("advex-sms");
    const files = [];

    for (const key of keys) {
      try {
        const blob = await store.get(key, { type: "arrayBuffer" });
        if (blob) {
          const name = key.split("/").pop() || key;
          files.push({ name, data: new Uint8Array(blob) });
        }
      } catch (e) {
        console.warn(`Could not fetch key ${key}:`, e.message);
      }
    }

    if (files.length === 0) {
      return new Response(JSON.stringify({ error: "No files found" }), { status: 404 });
    }

    const zipData = buildZip(files);

    return new Response(zipData, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}.zip"`,
        "Content-Length": String(zipData.length),
      },
    });
  } catch (err) {
    console.error("download-docs error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};

export const config = { path: "/api/download-docs" };
