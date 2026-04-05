/**
 * ADVEX SMS — Stripe Checkout Session
 * ────────────────────────────────────
 * Creates a Stripe Checkout session for tuition payment (hosted redirect flow).
 * Returns a URL the client redirects to. Stripe handles card entry + 3DS.
 *
 * Env vars:
 *   STRIPE_TH_SECRET — ADVEX Thailand (stripe_th gateway, THB)
 *   SMSStripe        — ADVEX Hong Kong (stripe gateway, HKD)
 */

const STRIPE_TH_SECRET = process.env.STRIPE_TH_SECRET;
const STRIPE_HK_SECRET = process.env.SMSStripe;

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const {
      amount,
      currency = "thb",
      description,
      email,
      billingEntityId,
      gateway,
      studentId,
      feeIds,
      successUrl,
      cancelUrl,
    } = body;

    if (!amount || !studentId || !feeIds?.length) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing amount/studentId/feeIds" }) };
    }

    // Route to correct Stripe account based on gateway or currency
    const isTH = gateway === "stripe_th"
      || billingEntityId === "BE-001"
      || String(currency).toUpperCase() === "THB";

    const secretKey = isTH ? STRIPE_TH_SECRET : STRIPE_HK_SECRET;
    if (!secretKey) {
      const missing = isTH ? "STRIPE_TH_SECRET" : "SMSStripe";
      return { statusCode: 500, body: JSON.stringify({ error: `${missing} env var not set` }) };
    }

    console.log(`[Checkout] entity: ${billingEntityId}, currency: ${currency} → ${isTH ? "TH" : "HK"}`);

    const amountInt = Math.round(Number(amount) * 100);

    // Build URLSearchParams (Stripe uses form-encoded bodies)
    const params = new URLSearchParams();
    params.append("mode", "payment");
    params.append("payment_method_types[]", "card");
    if (isTH) params.append("payment_method_types[]", "promptpay");

    params.append("line_items[0][price_data][currency]", String(currency).toLowerCase());
    params.append("line_items[0][price_data][product_data][name]", description || "Tuition Fee");
    params.append("line_items[0][price_data][unit_amount]", String(amountInt));
    params.append("line_items[0][quantity]", "1");

    if (email) params.append("customer_email", email);

    // metadata
    params.append("metadata[studentId]", studentId);
    params.append("metadata[feeIds]", feeIds.join(","));
    params.append("metadata[billingEntityId]", billingEntityId || "");
    params.append("metadata[source]", "payment-portal");

    // payment_intent_data metadata (also on the PI)
    params.append("payment_intent_data[metadata][studentId]", studentId);
    params.append("payment_intent_data[metadata][feeIds]", feeIds.join(","));

    // URLs — success URL must include {CHECKOUT_SESSION_ID} placeholder (Stripe fills it)
    const sUrl = successUrl || "https://sms.advex.ac.th/?pay=1";
    const cUrl = cancelUrl  || "https://sms.advex.ac.th/?pay=1";
    const joinChar = sUrl.includes("?") ? "&" : "?";
    params.append("success_url", `${sUrl}${joinChar}success=1&session_id={CHECKOUT_SESSION_ID}`);
    params.append("cancel_url",  `${cUrl}${cUrl.includes("?") ? "&" : "?"}cancelled=1`);

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const session = await res.json();

    if (session.error) {
      console.error("[Checkout] Stripe error:", session.error);
      return { statusCode: 400, body: JSON.stringify({ error: session.error.message }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: session.url,
        sessionId: session.id,
        account: isTH ? "TH" : "HK",
        isTH,
      }),
    };

  } catch (err) {
    console.error("[Checkout] Error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
