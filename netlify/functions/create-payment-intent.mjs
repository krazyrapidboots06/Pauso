import Stripe from "stripe";

// Dual Stripe account support:
// ADVEX TH → STRIPE_TH_SECRET
// ADVEX HK (default) → SMSStripe (existing)

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const { amount, currency = "hkd", description, email, billingEntity = "hk" } = body;

    if (!amount) {
      return { statusCode: 400, body: JSON.stringify({ error: "Missing amount" }) };
    }

    // Select secret key based on billing entity
    const isTH = billingEntity === "th" || currency.toLowerCase() === "thb";
    const secretKey = isTH
      ? process.env.STRIPE_TH_SECRET
      : process.env.SMSStripe;

    if (!secretKey) {
      const missingVar = isTH ? "STRIPE_TH_SECRET" : "SMSStripe";
      return { statusCode: 500, body: JSON.stringify({ error: `${missingVar} env var not set` }) };
    }

    console.log(`[Stripe] entity=${billingEntity} currency=${currency} amount=${amount} using ${isTH ? "TH" : "HK"} key`);

    const stripe = new Stripe(secretKey);

    // Convert to smallest unit (satang for THB, cents for HKD/USD)
    const unitAmount = Math.round(Number(amount) * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: unitAmount,
      currency: currency.toLowerCase(),
      description: description || "ADVEX Application Fee",
      receipt_email: email || undefined,
      automatic_payment_methods: { enabled: true },
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSecret: paymentIntent.client_secret,
        totalAmount: amount,
        chargedCurrency: currency.toUpperCase(),
      }),
    };

  } catch (err) {
    console.error("[Stripe] Error:", err.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
