// netlify/functions/create-payment-intent.mjs
const PROCESSING_FEE_RATE = 0.05; // 5% processing fee passed to customer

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

    // Add 4% processing fee
    const processingFee = Math.round(amount * PROCESSING_FEE_RATE * 100) / 100;
    const totalAmount = Math.round((amount + processingFee) * 100) / 100;

    // THB and HKD both use subunit x100 (satang / cent)
    let chargeAmount, chargeCurrency;

    if (cur === "thb") {
      chargeAmount = Math.max(1000, Math.round(totalAmount * 100)); // min 10 THB
      chargeCurrency = "thb";
    } else {
      chargeAmount = Math.max(400, Math.round(totalAmount * 100)); // min HK$4
      chargeCurrency = "hkd";
    }

    // THB equivalent for accounting
    let thbAmount = null;
    if (cur === "thb") {
      thbAmount = totalAmount;
    } else {
      try {
        const rateRes = await fetch("https://open.er-api.com/v6/latest/HKD");
        const rateData = await rateRes.json();
        const thbRate = rateData?.rates?.THB;
        if (thbRate) thbAmount = Math.round(totalAmount * thbRate);
      } catch (e) {
        console.warn("Exchange rate fetch failed:", e.message);
      }
      if (!thbAmount) thbAmount = Math.round(totalAmount * 4.6);
    }

    const params = new URLSearchParams({
      amount: String(chargeAmount),
      currency: chargeCurrency,
      description: description || "Application Fee",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "advex-sms",
      "metadata[original_currency]": currency.toUpperCase(),
      "metadata[original_amount]": String(amount),
      "metadata[processing_fee]": String(processingFee),
      "metadata[total_charged]": String(totalAmount),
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
        originalAmount: amount,
        processingFee,
        totalAmount,
        chargedCurrency: chargeCurrency.toUpperCase(),
        thbAmount,
      }),
    };
  } catch (err) {
    console.error("Function error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
