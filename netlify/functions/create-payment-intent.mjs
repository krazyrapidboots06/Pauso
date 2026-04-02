// Stripe Payment Intent — supports multiple billing entities
// STRIPE_TH_SECRET = sk_live_TH...  (ADVEX Thailand - stripe_th gateway)
// SMSStripe        = sk_live_HK...  (ADVEX Hong Kong - stripe gateway)

const STRIPE_TH_SECRET = process.env.STRIPE_TH_SECRET;
const STRIPE_HK_SECRET = process.env.SMSStripe;

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const { amount, currency = "thb", description, email, billingEntityId, gateway } = body;

    if (!amount) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing amount" }) };
    }

    // Route to correct Stripe account based on gateway or entity
    const isTH = gateway === "stripe_th"
      || billingEntityId === "BE-001"
      || String(currency).toUpperCase() === "THB";

    const secretKey = isTH ? STRIPE_TH_SECRET : STRIPE_HK_SECRET;

    if (!secretKey) {
      const missing = isTH ? "STRIPE_TH_SECRET" : "SMSStripe";
      return { statusCode: 500, body: JSON.stringify({ error: `${missing} env var not set` }) };
    }

    console.log(`[Stripe] gateway: ${gateway}, entity: ${billingEntityId}, currency: ${currency} → ${isTH ? "TH" : "HK"} account`);

    const amountInt = Math.round(Number(amount) * 100);

    const params = new URLSearchParams({
      amount:   String(amountInt),
      currency: String(currency).toLowerCase(),
      "automatic_payment_methods[enabled]": "true",
    });
    if (description) params.append("description", description);
    if (email)       params.append("receipt_email", email);

    const res = await fetch("https://api.stripe.com/v1/payment_intents", {
      method:  "POST",
      headers: {
        "Authorization": `Bearer ${secretKey}`,
        "Content-Type":  "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const intent = await res.json();

    if (intent.error) {
      console.error("[Stripe] Error:", intent.error);
      return { statusCode: 400, body: JSON.stringify({ error: intent.error.message }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSecret:    intent.client_secret,
        paymentIntentId: intent.id,
        account:         isTH ? "TH" : "HK",
      }),
    };

  } catch (err) {
    console.error("[Stripe] Error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
