// netlify/functions/create-payment-intent.mjs
// Requires: STRIPE_SECRET_KEY environment variable set in Netlify dashboard

import Stripe from "stripe";

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return { statusCode: 500, body: JSON.stringify({ error: "Stripe not configured" }) };
  }

  try {
    const { amount, description, email } = JSON.parse(event.body || "{}");

    if (!amount || amount <= 0) {
      return { statusCode: 400, body: JSON.stringify({ error: "Invalid amount" }) };
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // THB in satang (1 THB = 100 satang)
      currency: "thb",
      description: description || "Application Fee",
      receipt_email: email || undefined,
      automatic_payment_methods: { enabled: true },
      metadata: {
        source: "advex-sms-application-form",
        email: email || "",
      },
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientSecret: paymentIntent.client_secret }),
    };
  } catch (err) {
    console.error("Stripe error:", err.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
