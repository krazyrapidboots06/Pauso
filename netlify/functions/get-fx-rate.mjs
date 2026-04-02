// netlify/functions/get-fx-rate.mjs
// Returns a live FX rate between two currencies.
// Uses frankfurter.app (free, no API key, ECB data, updated ~16:00 CET daily)
//
// GET /.netlify/functions/get-fx-rate?from=THB&to=USD
// Response: { from, to, rate, source, timestamp }

export const handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=3600", // cache 1 hour client-side
  };

  const from = (event.queryStringParameters?.from || "THB").toUpperCase();
  const to   = (event.queryStringParameters?.to   || "USD").toUpperCase();

  if (from === to) {
    return { statusCode: 200, headers, body: JSON.stringify({ from, to, rate: 1, source: "identity", timestamp: new Date().toISOString() }) };
  }

  // Validate supported currencies (frankfurter.app supports ~30 major currencies)
  const SUPPORTED = ["AUD","BGN","BRL","CAD","CHF","CNY","CZK","DKK","EUR","GBP",
                     "HKD","HUF","IDR","ILS","INR","ISK","JPY","KRW","MXN","MYR",
                     "NOK","NZD","PHP","PLN","RON","SEK","SGD","THB","TRY","USD","ZAR"];

  if (!SUPPORTED.includes(from) || !SUPPORTED.includes(to)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: `Unsupported currency. Supported: ${SUPPORTED.join(", ")}` }) };
  }

  try {
    // frankfurter.app: base currency → rates
    const url = `https://api.frankfurter.app/latest?from=${from}&to=${to}`;
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(`Frankfurter API error: ${res.status}`);
    }

    const data = await res.json();
    const rate = data.rates?.[to];

    if (!rate) {
      throw new Error(`Rate not found for ${from}→${to}`);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        from,
        to,
        rate,
        date: data.date,
        source: "frankfurter.app (ECB)",
        timestamp: new Date().toISOString(),
      }),
    };
  } catch (err) {
    console.error("get-fx-rate error:", err.message);

    // Fallback hardcoded rates (approximate, updated 2026-04)
    const FALLBACK = {
      "THB_USD": 0.0278, "THB_HKD": 0.2175, "THB_GBP": 0.0220, "THB_MYR": 0.1309,
      "HKD_USD": 0.1282, "HKD_THB": 4.597,  "HKD_GBP": 0.1010, "HKD_MYR": 0.5990,
      "USD_THB": 35.96,  "USD_HKD": 7.800,   "USD_GBP": 0.7900, "USD_MYR": 4.680,
      "GBP_THB": 45.50,  "GBP_HKD": 9.860,   "GBP_USD": 1.2660, "GBP_MYR": 5.920,
      "MYR_THB": 7.639,  "MYR_HKD": 1.669,   "MYR_USD": 0.2137, "MYR_GBP": 0.1689,
    };

    const fallbackRate = FALLBACK[`${from}_${to}`];
    if (fallbackRate) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          from, to, rate: fallbackRate,
          source: "fallback (approximate)",
          warning: "Live rate unavailable — using approximate fallback",
          timestamp: new Date().toISOString(),
        }),
      };
    }

    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: "FX rate unavailable", detail: err.message }),
    };
  }
};
