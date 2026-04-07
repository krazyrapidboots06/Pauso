// airwallex-signature.test.js — HMAC signature verification + replay protection
import { describe, it, expect } from "vitest";
import { verifyAirwallexSignature, signAirwallexPayload } from "../../../netlify/lib/airwallex-signature.js";

const SECRET = "whsec_test_abc123";
const NOW = 1_700_000_000_000; // fixed timestamp for deterministic tests

function makeHeaders(rawBody, secret = SECRET, ts = String(NOW)) {
  const sig = signAirwallexPayload(rawBody, secret, ts);
  return { "x-timestamp": ts, "x-signature": sig };
}

describe("verifyAirwallexSignature — happy path", () => {
  it("returns valid for correct signature", () => {
    const body = '{"name":"payment_intent.succeeded","data":{}}';
    const headers = makeHeaders(body);
    const result = verifyAirwallexSignature(body, headers, SECRET, NOW);
    expect(result.valid).toBe(true);
  });

  it("accepts uppercase headers (case-insensitive)", () => {
    const body = '{"name":"payment_link.paid"}';
    const headers = makeHeaders(body);
    const upperHeaders = {
      "X-Timestamp": headers["x-timestamp"],
      "X-Signature": headers["x-signature"],
    };
    expect(verifyAirwallexSignature(body, upperHeaders, SECRET, NOW).valid).toBe(true);
  });
});

describe("verifyAirwallexSignature — rejection cases", () => {
  it("rejects when secret not configured", () => {
    const r = verifyAirwallexSignature("{}", {}, "", NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toBe("secret not configured");
  });

  it("rejects when secret is undefined", () => {
    const r = verifyAirwallexSignature("{}", {}, undefined, NOW);
    expect(r.valid).toBe(false);
  });

  it("rejects missing x-timestamp header", () => {
    const r = verifyAirwallexSignature("{}", { "x-signature": "abc" }, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/missing/);
  });

  it("rejects missing x-signature header", () => {
    const r = verifyAirwallexSignature("{}", { "x-timestamp": String(NOW) }, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/missing/);
  });

  it("rejects invalid timestamp format", () => {
    const r = verifyAirwallexSignature("{}", { "x-timestamp": "not-a-number", "x-signature": "abc" }, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/invalid timestamp/);
  });

  it("rejects timestamp older than 5 minutes (replay attack)", () => {
    const body = "{}";
    const oldTs = String(NOW - 6 * 60 * 1000); // 6 min ago
    const sig = signAirwallexPayload(body, SECRET, oldTs);
    const r = verifyAirwallexSignature(body, { "x-timestamp": oldTs, "x-signature": sig }, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/timestamp too old/);
  });

  it("ACCEPTS timestamp within 5 minute window", () => {
    const body = "{}";
    const ts = String(NOW - 4 * 60 * 1000); // 4 min ago
    const sig = signAirwallexPayload(body, SECRET, ts);
    const r = verifyAirwallexSignature(body, { "x-timestamp": ts, "x-signature": sig }, SECRET, NOW);
    expect(r.valid).toBe(true);
  });

  it("rejects future-dated timestamps too (uses absolute age)", () => {
    const body = "{}";
    const futureTs = String(NOW + 6 * 60 * 1000); // 6 min in future
    const sig = signAirwallexPayload(body, SECRET, futureTs);
    const r = verifyAirwallexSignature(body, { "x-timestamp": futureTs, "x-signature": sig }, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/timestamp too old/);
  });

  it("rejects body tampering", () => {
    const originalBody = '{"amount":1000}';
    const headers = makeHeaders(originalBody);
    const tamperedBody = '{"amount":99999}';
    const r = verifyAirwallexSignature(tamperedBody, headers, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/signature/);
  });

  it("rejects wrong secret", () => {
    const body = "{}";
    const headers = makeHeaders(body, "wrong_secret");
    const r = verifyAirwallexSignature(body, headers, SECRET, NOW);
    expect(r.valid).toBe(false);
  });

  it("rejects non-hex signature gracefully", () => {
    const r = verifyAirwallexSignature("{}", { "x-timestamp": String(NOW), "x-signature": "not-hex-!!@#$" }, SECRET, NOW);
    expect(r.valid).toBe(false);
    // Buffer.from(invalid, "hex") returns truncated buffer rather than throwing,
    // so this falls into the length-mismatch or signature-mismatch branch
    expect(r.reason).toMatch(/signature/);
  });

  it("rejects wrong-length signature", () => {
    const r = verifyAirwallexSignature("{}", { "x-timestamp": String(NOW), "x-signature": "abcd" }, SECRET, NOW);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/length mismatch|signature/);
  });
});

describe("verifyAirwallexSignature — security properties", () => {
  it("identical payloads with different secrets produce different signatures", () => {
    const body = "{}";
    const sig1 = signAirwallexPayload(body, "secret1", String(NOW));
    const sig2 = signAirwallexPayload(body, "secret2", String(NOW));
    expect(sig1).not.toBe(sig2);
  });

  it("identical payloads at different timestamps produce different signatures", () => {
    const body = "{}";
    const sig1 = signAirwallexPayload(body, SECRET, "1700000000000");
    const sig2 = signAirwallexPayload(body, SECRET, "1700000001000");
    expect(sig1).not.toBe(sig2);
  });
});
