// airwallex-signature.js — extracted from netlify/functions/airwallex-webhook.mjs
// Mirrors verifyAirwallexSignature exactly. Pass secret as a parameter so tests don't need env vars.

import crypto from "node:crypto";

const MAX_SIGNATURE_AGE_MS = 5 * 60 * 1000;

export function verifyAirwallexSignature(rawBody, headers, secret, nowMs = Date.now()) {
  if (!secret) {
    return { valid: false, reason: "secret not configured" };
  }

  const h = Object.fromEntries(
    Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])
  );
  const timestamp = h["x-timestamp"];
  const signature = h["x-signature"];

  if (!timestamp || !signature) {
    return { valid: false, reason: "missing x-timestamp or x-signature header" };
  }

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) {
    return { valid: false, reason: "invalid timestamp format" };
  }
  const ageMs = Math.abs(nowMs - tsNum);
  if (ageMs > MAX_SIGNATURE_AGE_MS) {
    return { valid: false, reason: `timestamp too old (${Math.round(ageMs / 1000)}s)` };
  }

  const valueToDigest = `${timestamp}${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(valueToDigest, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "hex");
  let signatureBuf;
  try {
    signatureBuf = Buffer.from(signature, "hex");
  } catch {
    return { valid: false, reason: "signature not hex-encoded" };
  }
  if (expectedBuf.length !== signatureBuf.length) {
    return { valid: false, reason: "signature length mismatch" };
  }
  if (!crypto.timingSafeEqual(expectedBuf, signatureBuf)) {
    return { valid: false, reason: "signature mismatch" };
  }

  return { valid: true };
}

// Helper for tests: produce a valid signature for given body + secret + timestamp
export function signAirwallexPayload(rawBody, secret, timestamp) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`, "utf8")
    .digest("hex");
}
