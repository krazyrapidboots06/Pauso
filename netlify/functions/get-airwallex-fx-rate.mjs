// Airwallex FX Rate — fetches current market rate for a currency pair
// Used by FinanceModule bank transfer Review modal to pre-fill HKD equivalent
//
// Env vars: AIRWALLEX_CLIENT_ID, AIRWALLEX_API_KEY
// Optional: AIRWALLEX_ENV = "demo" (default) or "prod"
//
// Request: POST { sellCurrency, buyCurrency, sellAmount }
//   e.g. { sellCurrency: "THB", buyCurrency: "HKD", sellAmount: 11 }
// Response: { buyAmount, rate, currencyPair, ... }
//
// Docs: https://www.airwallex.com/docs/api#/FX/Rates/_api_v1_fx_rates_current/get

const getBaseUrl = () => {
  const env = process.env.AIRWALLEX_ENV || "demo";
  return env === "prod"
    ? "https://api.airwallex.com"
    : "https://api-demo.airwallex.com";
};

// Reuse auth pattern from create-airwallex-payment.mjs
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
    throw new Error(`Airwallex auth failed (${res.status}): ${err}`);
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
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  // Parse + validate input
  let body = {};
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Invalid JSON body" }),
    };
  }

  const { sellCurrency, buyCurrency, sellAmount } = body;
  if (!sellCurrency || !buyCurrency) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Required fields: sellCurrency, buyCurrency" }),
    };
  }
  if (sellCurrency === buyCurrency) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "sellCurrency and buyCurrency must differ" }),
    };
  }

  // Env sanity check
  if (!process.env.AIRWALLEX_CLIENT_ID || !process.env.AIRWALLEX_API_KEY) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Airwallex credentials not configured" }),
    };
  }

  try {
    // 1. Authenticate
    const token = await getAccessToken();

    // 2. Build query URL
    const base = getBaseUrl();
    const url = new URL(`${base}/api/v1/fx/rates/current`);
    url.searchParams.set("sell_currency", sellCurrency);
    url.searchParams.set("buy_currency", buyCurrency);
    // Only pass sell_amount if it's a positive number, otherwise Airwallex uses its default (10000)
    const amt = Number(sellAmount);
    if (amt && amt > 0) {
      url.searchParams.set("sell_amount", String(amt));
    }

    // 3. Fetch rate
    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "x-api-version": "2024-06-30",
      },
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[FX Rate] Airwallex API error:", res.status, errText);
      // If the amount is below Airwallex's minimum, retry without sell_amount
      // to get the rate at the default amount (which gives us the rate anyway)
      if (res.status === 400 && amt && amt > 0) {
        const fallbackUrl = new URL(`${base}/api/v1/fx/rates/current`);
        fallbackUrl.searchParams.set("sell_currency", sellCurrency);
        fallbackUrl.searchParams.set("buy_currency", buyCurrency);
        const fallbackRes = await fetch(fallbackUrl.toString(), {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "x-api-version": "2024-06-30",
          },
        });
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          // Manually compute buyAmount from rate
          // currency_pair convention: e.g. THBHKD means 1 THB = X HKD, rate is THB→HKD
          // But since we asked sell=THB buy=HKD, the semantics: we give up THB, receive HKD
          // We want: how much HKD for our sellAmount (THB)?
          // The rate field is the client-level rate for the quoted direction
          let buyAmount = null;
          if (data.rate) {
            // Determine rate direction from currency_pair
            const pair = (data.currency_pair || "").toUpperCase();
            const sellFirst = pair.startsWith(sellCurrency.toUpperCase());
            // If pair starts with sell currency (e.g. THBHKD for sell=THB), rate = buy/sell ratio (HKD per THB)
            //   buyAmount = sellAmount * rate
            // If pair starts with buy currency (e.g. HKDTHB for sell=THB), rate = sell/buy ratio (THB per HKD)
            //   buyAmount = sellAmount / rate
            buyAmount = sellFirst ? amt * data.rate : amt / data.rate;
          }
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
              buyAmount: buyAmount ? Number(buyAmount.toFixed(2)) : null,
              buyCurrency: data.buy_currency || buyCurrency,
              sellAmount: amt,
              sellCurrency: data.sell_currency || sellCurrency,
              rate: data.rate,
              currencyPair: data.currency_pair,
              conversionDate: data.conversion_date,
              note: "Computed from default-amount rate (original amount below Airwallex minimum)",
            }),
          };
        }
      }
      return {
        statusCode: res.status,
        headers,
        body: JSON.stringify({
          error: "Airwallex FX rate API error",
          status: res.status,
          detail: errText,
        }),
      };
    }

    const data = await res.json();

    // 4. Compute buyAmount if not present in response
    // Some Airwallex API versions return buy_amount, others only return rate + currency_pair.
    // When missing, compute from rate:
    //   - pair "THBHKD" means rate = HKD per THB → buyAmount (HKD) = sellAmount (THB) * rate
    //   - pair "HKDTHB" means rate = THB per HKD → buyAmount (HKD) = sellAmount (THB) / rate
    let buyAmount = data.buy_amount;
    if (!buyAmount && data.rate && amt && amt > 0) {
      const pair = (data.currency_pair || "").toUpperCase();
      const sellFirst = pair.startsWith(sellCurrency.toUpperCase());
      buyAmount = sellFirst ? amt * Number(data.rate) : amt / Number(data.rate);
      buyAmount = Number(buyAmount.toFixed(2));
    }

    // 5. Normalize response
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        buyAmount,
        buyCurrency: data.buy_currency,
        sellAmount: data.sell_amount || amt,
        sellCurrency: data.sell_currency,
        rate: data.rate,
        currencyPair: data.currency_pair,
        conversionDate: data.conversion_date,
      }),
    };
  } catch (err) {
    console.error("[FX Rate] Fatal error:", err.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
