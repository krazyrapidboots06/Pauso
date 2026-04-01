// netlify/functions/create-payment-intent.mjs
export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY || process.env.SMSStripe;
  if (!stripeKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Stripe not configured" }) };
  }

  try {
    const { amount, currency = "hkd", description, email } = JSON.parse(event.body || "{}");
    if (!amount || amount <= 0) {
      return { statusCode: 400, body: JSON.stringify({ error: "Invalid amount" }) };
    }

    // Charge in HKD directly (default settlement currency for ADVEX HK Stripe account)
    // amount is expected to be in HKD
    const hkdCents = Math.max(400, Math.round(amount * 100)); // min HK$4.00 (Stripe minimum)

    // Also calculate THB equivalent for accounting display
    let thbAmount = null;
    try {
      const rateRes = await fetch(`https://open.er-api.com/v6/latest/HKD`);
      const rateData = await rateRes.json();
      const thbRate = rateData?.rates?.THB;
      if (thbRate) thbAmount = Math.round(amount * thbRate);
    } catch (e) {
      console.warn("Exchange rate fetch failed:", e.message);
    }
    if (!thbAmount) {
      thbAmount = Math.round(amount * 4.6); // fallback: 1 HKD ≈ 4.6 THB
    }

    const params = new URLSearchParams({
      amount: String(hkdCents),
      currency: "hkd",
      description: description || "Application Fee",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "advex-sms",
      "metadata[original_currency]": currency.toUpperCase(),
      "metadata[original_amount]": String(amount),
      "metadata[thb_equivalent]": String(thbAmount),
      "metadata[hkd_charged]": String((hkdCents / 100).toFixed(2)),
    });
    if (email) params.append("receipt_email", email);

    const res = await fetch("https://api.stripe.com/v1/payment_intents", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error("Stripe error:", data.error?.message);
      return { statusCode: 400, body: JSON.stringify({ error: data.error?.message || "Stripe error" }) };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSecret: data.client_secret,
        thbAmount,
        hkdAmount: (hkdCents / 100).toFixed(2),
        currency: "HKD",
      }),
    };
  } catch (err) {
    console.error("Function error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
