// Airwallex FX Rate — get live exchange rates
// Env vars: AIRWALLEX_CLIENT_ID, AIRWALLEX_API_KEY
// Optional: AIRWALLEX_ENV = "demo" (default) or "prod"

const getBaseUrl = () => {
  const env = process.env.AIRWALLEX_ENV || "demo";
  return env === "prod"
    ? "https://api.airwallex.com"
    : "https://api-demo.airwallex.com";
};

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
    "Access-Control-Allow-Methods": "GET, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  try {
    const params = event.queryStringParameters || {};
    const sell_currency = (params.from || "HKD").toUpperCase();
    const buy_currency = (params.to || "THB").toUpperCase();
    const sell_amount = params.amount ? Number(params.amount) : 100;

    // Authenticate
    const token = await getAccessToken();
    const base = getBaseUrl();

    // Get FX rate
    const url = new URL(`${base}/api/v1/fx/rates/current`);
    url.searchParams.set("buy_currency", buy_currency);
    url.searchParams.set("sell_currency", sell_currency);
    url.searchParams.set("sell_amount", String(sell_amount));

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const result = await res.json();

    if (!res.ok) {
      console.error("[FX Rate] Error:", JSON.stringify(result));
      return {
        statusCode: res.status,
        headers,
        body: JSON.stringify({ error: result.message || "FX rate fetch failed" }),
      };
    }

    console.log(`[FX Rate] ${sell_currency}→${buy_currency}: ${result.rate}`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        from: sell_currency,
        to: buy_currency,
        rate: result.rate,
        sellAmount: sell_amount,
        buyAmount: result.rate_details?.[0]?.buy_amount || (sell_amount * result.rate),
        timestamp: result.created_at,
      }),
    };
  } catch (err) {
    console.error("[FX Rate] Unexpected error:", err.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
