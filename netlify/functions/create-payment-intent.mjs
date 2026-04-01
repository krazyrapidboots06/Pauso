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

    const cur = currency.toLowerCase();

    // THB and HKD both use subunit x100 (satang / cent)
    // Stripe allows THB as presentment currency — settles to HKD automatically
    // Minimum: THB = 10 THB (1000 satang), HKD = 4 HKD (400 cents)
    let chargeAmount, chargeCurrency;

    if (cur === "thb") {
      chargeAmount = Math.max(1000, Math.round(amount * 100)); // min 10 THB
      chargeCurrency = "thb";
    } else {
      // Default: HKD (settlement currency of this account)
      chargeAmount = Math.max(400, Math.round(amount * 100)); // min HK$4
      chargeCurrency = "hkd";
    }

    // THB equivalent for accounting
    let thbAmount = null;
    if (cur === "thb") {
      thbAmount = amount; // already THB
    } else {
      // HKD → THB approximation for records
      try {
        const rateRes = await fetch("https://open.er-api.com/v6/latest/HKD");
        const rateData = await rateRes.json();
        const thbRate = rateData?.rates?.THB;
        if (thbRate) thbAmount = Math.round(amount * thbRate);
      } catch (e) {
        console.warn("Exchange rate fetch failed:", e.message);
      }
      if (!thbAmount) thbAmount = Math.round(amount * 4.6); // fallback
    }

    const params = new URLSearchParams({
      amount: String(chargeAmount),
      currency: chargeCurrency,
      description: description || "Application Fee",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "advex-sms",
      "metadata[original_currency]": currency.toUpperCase(),
      "metadata[original_amount]": String(amount),
      "metadata[thb_equivalent]": String(thbAmount),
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
        chargedAmount: (chargeAmount / 100).toFixed(2),
        chargedCurrency: chargeCurrency.toUpperCase(),
      }),
    };
  } catch (err) {
    console.error("Function error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
