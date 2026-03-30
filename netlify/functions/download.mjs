import { getStore } from "@netlify/blobs";

const STORE = "advex-sms-files";

export default async (req) => {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  if (!key) return new Response("Missing key", { status: 400 });

  try {
    const store = getStore(STORE);
    const { data, metadata } = await store.getWithMetadata(key);
    if (!data) return new Response("File not found", { status: 404 });

    return new Response(data, {
      headers: {
        "Content-Type": metadata?.type || "application/octet-stream",
        "Content-Disposition": `inline; filename="${metadata?.name || key.split("/").pop()}"`,
        "Cache-Control": "private, max-age=3600",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (e) {
    return new Response("File not found", { status: 404 });
  }
};
