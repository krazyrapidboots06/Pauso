// netlify/functions/create-payment-intent.mjs
// Uses Stripe REST API directly via fetch — no npm package needed

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY || process.env.SMSStripe;
  if (!stripeKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Stripe not configured — set STRIPE_SECRET_KEY in environment variables" }) };
  }

  try {
    const { amount, description, email } = JSON.parse(event.body || "{}");

    if (!amount || amount <= 0) {
      return { statusCode: 400, body: JSON.stringify({ error: "Invalid amount" }) };
    }

    // Call Stripe REST API directly — no npm package needed
    const params = new URLSearchParams({
      amount: String(Math.round(amount * 100)), // THB → satang
      currency: "thb",
      description: description || "Application Fee",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "advex-sms",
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
      body: JSON.stringify({ clientSecret: data.client_secret }),
    };
  } catch (err) {
    console.error("Function error:", err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
