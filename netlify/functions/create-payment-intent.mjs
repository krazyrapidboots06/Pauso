// netlify/functions/create-payment-intent.mjs
// Uses Stripe REST API directly via fetch — no npm package needed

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

    // Fetch THB exchange rate for accounting records
    let thbAmount = null;
    try {
      const rateRes = await fetch(`https://open.er-api.com/v6/latest/${currency.toUpperCase()}`);
      const rateData = await rateRes.json();
      const thbRate = rateData?.rates?.THB;
      if (thbRate) thbAmount = Math.round(amount * thbRate);
    } catch (e) {
      console.warn("Exchange rate fetch failed:", e.message);
    }

    // Stripe amount in smallest unit
    const zeroDecimalCurrencies = ["bif","clp","gnf","jpy","kmf","krw","mga","pyg","rwf","ugx","vnd","vuv","xaf","xof","xpf"];
    const isZeroDecimal = zeroDecimalCurrencies.includes(currency.toLowerCase());
    const stripeAmount = isZeroDecimal ? Math.round(amount) : Math.round(amount * 100);

    const params = new URLSearchParams({
      amount: String(stripeAmount),
      currency: currency.toLowerCase(),
      description: description || "Application Fee",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "advex-sms",
      "metadata[original_currency]": currency.toUpperCase(),
      "metadata[original_amount]": String(amount),
    });
    if (thbAmount) params.append("metadata[thb_equivalent]", String(thbAmount));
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
        currency: currency.toUpperCase(),
      }),
    };
  } catch (err) {
    console.error("Function error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
