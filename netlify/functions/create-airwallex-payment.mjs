// Airwallex Payment Link — creates hosted checkout page URL
// Env vars: AIRWALLEX_CLIENT_ID, AIRWALLEX_API_KEY
// Optional: AIRWALLEX_ENV = "demo" (default) or "prod"

const getBaseUrl = () => {
  const env = process.env.AIRWALLEX_ENV || "demo";
  return env === "prod"
    ? "https://api.airwallex.com"
    : "https://api-demo.airwallex.com";
};

// Step 1: Authenticate and get Bearer token (valid 30 min)
const getAccessToken = async () => {
  const base = getBaseUrl();
  const res = await fetch(`${base}/api/v1/authentication/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": process.env.AIRWALLEX_CLIENT_ID,
      "x-api-key": process.env.AIRWALLEX_API_KEY,
    },
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Auth failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.token;
};

export const handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const { amount, currency = "HKD", title, description, reference, studentEmail, studentId, feeIds } =
      JSON.parse(event.body || "{}");

    if (!amount || !currency) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing amount or currency" }) };
    }

    // Authenticate
    const token = await getAccessToken();
    const base = getBaseUrl();

    // Create Payment Link
    const linkBody = {
      amount: Number(amount),
      currency: currency.toUpperCase(),
      title: title || "ADVEX Management School - Fee Payment",
      reusable: false,
    };

    if (description) linkBody.description = description;
    if (reference) linkBody.reference = reference;

    // Metadata — critical for webhook to identify which fees to mark paid
    const metadata = {};
    if (studentEmail) metadata.student_email = studentEmail;
    if (studentId)    metadata.studentId     = studentId;
    if (Array.isArray(feeIds) && feeIds.length > 0) metadata.feeIds = feeIds.join(",");
    if (Object.keys(metadata).length > 0) linkBody.metadata = metadata;

    console.log(`[Airwallex] Creating payment link: ${amount} ${currency}`);

    const res = await fetch(`${base}/api/v1/pa/payment_links/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(linkBody),
    });

    const result = await res.json();

    if (!res.ok) {
      console.error("[Airwallex] Error:", JSON.stringify(result));
      return {
        statusCode: res.status,
        headers,
        body: JSON.stringify({ error: result.message || "Payment link creation failed" }),
      };
    }

    console.log(`[Airwallex] Payment link created: ${result.id} → ${result.url}`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        paymentLinkId: result.id,
        paymentUrl: result.url,
        status: result.status,
        expiresAt: result.expires_at,
      }),
    };
  } catch (err) {
    console.error("[Airwallex] Unexpected error:", err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
