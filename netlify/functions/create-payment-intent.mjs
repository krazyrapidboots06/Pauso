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

    // Fetch exchange rates — convert original currency → USD (for Stripe) and THB (for accounting)
    let usdAmount = null;
    let thbAmount = null;
    try {
      const rateRes = await fetch(`https://open.er-api.com/v6/latest/${currency.toUpperCase()}`);
      const rateData = await rateRes.json();
      const usdRate = rateData?.rates?.USD;
      const thbRate = rateData?.rates?.THB;
      if (usdRate) usdAmount = amount * usdRate;
      if (thbRate) thbAmount = Math.round(amount * thbRate);
    } catch (e) {
      console.warn("Exchange rate fetch failed:", e.message);
    }

    // Fallback hardcoded rates if API fails
    if (!usdAmount) {
      const fallback = { HKD: 0.128, THB: 0.028, GBP: 1.27, MYR: 0.215, USD: 1 };
      usdAmount = amount * (fallback[currency.toUpperCase()] || 0.128);
    }
    if (!thbAmount) {
      const fallbackThb = { HKD: 4.6, THB: 1, GBP: 45.5, MYR: 7.7, USD: 35.8 };
      thbAmount = Math.round(amount * (fallbackThb[currency.toUpperCase()] || 4.6));
    }

    // Always charge in USD (most universally supported by Stripe)
    const usdCents = Math.max(50, Math.round(usdAmount * 100)); // min $0.50

    const params = new URLSearchParams({
      amount: String(usdCents),
      currency: "usd",
      description: description || "Application Fee",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "advex-sms",
      "metadata[original_currency]": currency.toUpperCase(),
      "metadata[original_amount]": String(amount),
      "metadata[thb_equivalent]": String(thbAmount),
      "metadata[usd_charged]": String((usdCents / 100).toFixed(2)),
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
        usdAmount: (usdCents / 100).toFixed(2),
        currency: currency.toUpperCase(),
      }),
    };
  } catch (err) {
    console.error("Function error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
