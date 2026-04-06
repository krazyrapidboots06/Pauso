// Airwallex Reconcile — pulls actual settlement data from Airwallex for pending JEs
// and updates them with real HKD amounts + FX rates.
//
// Flow:
//   1. Read data from Netlify Blobs
//   2. Find JEs with pendingReconciliation=true AND source="airwallex-webhook"
//   3. For each: call GET /api/v1/pa/settlement_records?payment_intent_id={reference}
//      (fallback: GET /api/v1/financial_transactions?source_id={attemptId})
//   4. If settled: update JE with settlement currency/amount + fxDetails
//   5. Save data back
//
// Env vars: AIRWALLEX_CLIENT_ID, AIRWALLEX_API_KEY, AIRWALLEX_ENV, NETLIFY_SITE_ID, NETLIFY_TOKEN

const SITE_ID       = process.env.NETLIFY_SITE_ID;
const NETLIFY_TOKEN = process.env.NETLIFY_TOKEN;
const CLIENT_ID     = process.env.AIRWALLEX_CLIENT_ID;
const API_KEY       = process.env.AIRWALLEX_API_KEY;
const AWX_ENV       = process.env.AIRWALLEX_ENV || "demo";

const DATA_STORE = "advex-sms";
const DATA_KEY   = "data.json";

const getBaseUrl = () =>
  AWX_ENV === "prod" ? "https://api.airwallex.com" : "https://api-demo.airwallex.com";

// ── Blobs helpers (same URL pattern as airwallex-webhook) ──
const blobURL = (store, key) => `https://api.netlify.com/api/v1/blobs/${SITE_ID}/${store}/${key}`;

async function readData() {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), {
    headers: { Authorization: `Bearer ${NETLIFY_TOKEN}` },
  });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`readData: ${res.status}`);
  return await res.json();
}

async function writeData(data) {
  const res = await fetch(blobURL(DATA_STORE, DATA_KEY), {
    method: "PUT",
    headers: { Authorization: `Bearer ${NETLIFY_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`writeData: ${res.status}`);
}

// ── Airwallex auth (reuses pattern from create-airwallex-payment.mjs) ──
async function getAccessToken() {
  const res = await fetch(`${getBaseUrl()}/api/v1/authentication/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": CLIENT_ID,
      "x-api-key": API_KEY,
    },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Airwallex auth failed (${res.status}): ${err}`);
  }
  const data = await res.json();
  return data.token;
}

// ── Fetch settlement records for a payment intent ──
// Returns: { records: [], source: "settlement_records"|"financial_transactions", raw: ... }
async function fetchSettlement(token, paymentIntentId) {
  const base = getBaseUrl();

  // Primary: GET /api/v1/pa/settlement_records?payment_intent_id=...
  try {
    const res = await fetch(
      `${base}/api/v1/pa/settlement_records?payment_intent_id=${encodeURIComponent(paymentIntentId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (res.ok) {
      const data = await res.json();
      const records = data.items || data.records || data.data || [];
      if (Array.isArray(records) && records.length > 0) {
        return { records, source: "settlement_records", raw: data };
      }
    } else {
      console.log(`[Reconcile] settlement_records returned ${res.status} for ${paymentIntentId}`);
    }
  } catch (e) {
    console.warn(`[Reconcile] settlement_records fetch error: ${e.message}`);
  }

  // Fallback 1: fetch payment intent → get latest_payment_attempt.id → query financial_transactions
  try {
    const piRes = await fetch(
      `${base}/api/v1/pa/payment_intents/${encodeURIComponent(paymentIntentId)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!piRes.ok) {
      return { records: [], source: null, raw: null };
    }
    const pi = await piRes.json();
    const attemptId = pi.latest_payment_attempt?.id;
    if (!attemptId) {
      return { records: [], source: null, raw: null };
    }

    const ftRes = await fetch(
      `${base}/api/v1/financial_transactions?source_id=${encodeURIComponent(attemptId)}&status=SETTLED`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!ftRes.ok) {
      return { records: [], source: null, raw: null };
    }
    const ftData = await ftRes.json();
    const items = (ftData.items || []).filter(t =>
      t.source_type === "PAYMENT_ATTEMPT" && t.status === "SETTLED"
    );
    if (items.length > 0) {
      return { records: items, source: "financial_transactions", raw: ftData };
    }
  } catch (e) {
    console.warn(`[Reconcile] financial_transactions fallback error: ${e.message}`);
  }

  return { records: [], source: null, raw: null };
}

// ── Extract settlement details from a record ──
// Handles both settlement_records and financial_transactions response shapes (defensive).
function extractSettlement(record, source) {
  // Try common field names in order of likelihood
  const settlementCurrency =
    record.settlement_currency || record.currency || null;
  const settlementAmount =
    record.settlement_amount ||
    record.net_settlement_amount ||
    record.net ||
    record.amount ||
    null;
  const fee = record.fee || record.total_fee || record.airwallex_fee || 0;
  const fxRate = record.fx_rate || record.client_rate || null;
  const currencyPair = record.currency_pair || null;
  const settledAt = record.settled_at || record.created_at || null;
  const status = record.status || null;

  return {
    settlementCurrency,
    settlementAmount: settlementAmount != null ? Number(settlementAmount) : null,
    fee: Number(fee || 0),
    fxRate: fxRate != null ? Number(fxRate) : null,
    currencyPair,
    settledAt,
    status,
    source, // which endpoint gave us this
  };
}

// ── Process a single pending JE ──
// Returns { updated, updatedJE, feeJE?, settlement }
// feeJE is an optional new JE for Airwallex fee expense (Dr Processing Fee Expense / Cr Cash)
async function reconcileJE(token, je, data, coa) {
  const paymentIntentId = je.reference;
  if (!paymentIntentId) {
    return { updated: false, reason: "no reference/payment intent id" };
  }

  const { records, source } = await fetchSettlement(token, paymentIntentId);
  if (!records || records.length === 0) {
    return { updated: false, reason: "no settlement data yet (still pending)" };
  }

  // Use the first record (there should only be one per payment intent for our use case)
  const settlement = extractSettlement(records[0], source);

  if (!settlement.settlementAmount || !settlement.settlementCurrency) {
    return { updated: false, reason: `incomplete settlement data (amount=${settlement.settlementAmount}, currency=${settlement.settlementCurrency})` };
  }

  // Build updated JE lines — replace original amounts with settled amounts
  // Note: settlement.settlementAmount is the NET amount after fees. We want to book
  // the gross amount in the main JE (so fee JE is separate). gross = net + fee.
  const fee = Number(settlement.fee || 0);
  const grossAmount = Number(settlement.settlementAmount) + fee;
  const newCurrency = settlement.settlementCurrency;

  const updatedLines = (je.lines || []).map(line => {
    const origDebit = Number(line.debit || 0);
    const origCredit = Number(line.credit || 0);
    return {
      ...line,
      debit: origDebit > 0 ? grossAmount : 0,
      credit: origCredit > 0 ? grossAmount : 0,
    };
  });

  const updatedJE = {
    ...je,
    currency: newCurrency,
    lines: updatedLines,
    pendingReconciliation: false,
    reconciledAt: new Date().toISOString(),
    fxPending: {
      ...(je.fxPending || {}),
      settledAt: settlement.settledAt,
    },
    fxDetails: {
      originalCurrency: je.fxPending?.originalCurrency || je.currency,
      originalAmount: je.fxPending?.originalAmount || null,
      settlementCurrency: newCurrency,
      settlementAmount: grossAmount, // gross amount after FX conversion
      netAmount: Number(settlement.settlementAmount), // net after Airwallex fee
      fxRate: settlement.fxRate,
      currencyPair: settlement.currencyPair,
      fee,
      source: settlement.source,
    },
    description: `${je.description} [reconciled: ${newCurrency} ${grossAmount.toFixed(2)}${settlement.fxRate ? ` @ ${settlement.fxRate}` : ""}]`,
  };

  // Create fee expense JE if Airwallex charged a fee
  let feeJE = null;
  if (fee > 0) {
    // Look up COA accounts: Cash for credit, Processing Fee (or generic Expense) for debit
    const cashAcct = coa.find(a => a.type === "Asset" && /cash|bank/i.test(a.name || "")) ||
                     { code: "1000", name: "Cash & Bank" };
    const feeAcct = coa.find(a =>
                       a.type === "Expense" &&
                       (/processing|payment|gateway|merchant|bank.*charge|transaction/i.test(a.name || ""))
                     ) ||
                     coa.find(a => a.type === "Expense" && /fee/i.test(a.name || "")) ||
                     coa.find(a => a.type === "Expense") ||
                     { code: "5900", name: "Payment Processing Fees" };

    feeJE = {
      id: `JE-${Date.now()}-FEE`,
      date: new Date().toISOString().slice(0, 10),
      description: `Airwallex fee — ${je.description.replace(/^Airwallex payment — /, "")}`,
      reference: paymentIntentId,
      entity: je.entity,
      billingEntityId: je.billingEntityId,
      currency: newCurrency,
      status: "Posted",
      source: "airwallex-reconcile",
      lines: [
        { accountCode: feeAcct.code, account: feeAcct.code, accountName: feeAcct.name, debit: fee, credit: 0 },
        { accountCode: cashAcct.code, account: cashAcct.code, accountName: cashAcct.name, debit: 0, credit: fee },
      ],
      relatedJEId: je.id,
      createdAt: new Date().toISOString(),
    };
  }

  return { updated: true, updatedJE, feeJE, settlement };
}

// ═══════════════════════════════════════════
// HANDLER — modern Netlify function format (required for scheduled triggers)
// ═══════════════════════════════════════════
// Supports two invocation modes:
//   1. Manual POST from UI button — body: {action: "reconcile"}
//   2. Scheduled invocation — body: {next_run: "<ISO timestamp>"}
//
// Scheduled functions REQUIRE modern format (Request/Response, export default).
// Legacy handler-style (event.httpMethod + statusCode body) does NOT register schedules.
export default async (req, context) => {
  const respHeaders = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("", { status: 204, headers: respHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: respHeaders }
    );
  }

  // Parse body once — detect manual vs scheduled based on body shape
  let body = {};
  try {
    const text = await req.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: respHeaders }
    );
  }

  // Scheduled invocations have `next_run` field (ISO timestamp of next run)
  // Manual invocations have `action: "reconcile"`
  const isScheduled = typeof body.next_run === "string";
  if (!isScheduled && body.action !== "reconcile") {
    return new Response(
      JSON.stringify({ error: "Expected action: reconcile (or scheduled invocation)" }),
      { status: 400, headers: respHeaders }
    );
  }
  if (isScheduled) {
    console.log(`[Reconcile] Scheduled invocation — next run: ${body.next_run}`);
  }

  // Environment sanity check
  if (!CLIENT_ID || !API_KEY) {
    return new Response(
      JSON.stringify({ error: "Airwallex credentials not configured" }),
      { status: 500, headers: respHeaders }
    );
  }
  if (!SITE_ID || !NETLIFY_TOKEN) {
    return new Response(
      JSON.stringify({ error: "Netlify credentials not configured" }),
      { status: 500, headers: respHeaders }
    );
  }

  try {
    // 1. Read data
    const data = await readData();
    const allJEs = data.journalEntries || [];
    const coa = data.chartOfAccounts || [];
    const pendingJEs = allJEs.filter(je =>
      je.pendingReconciliation === true && je.source === "airwallex-webhook"
    );

    console.log(`[Reconcile] Found ${pendingJEs.length} pending JEs`);

    if (pendingJEs.length === 0) {
      return new Response(
        JSON.stringify({
          reconciled: 0,
          stillPending: 0,
          errors: [],
          feeJEsCreated: 0,
          message: "No pending JEs to reconcile",
          scheduled: isScheduled,
        }),
        { status: 200, headers: respHeaders }
      );
    }

    // 2. Get Airwallex token
    const token = await getAccessToken();

    // 3. Process each pending JE
    const results = {
      reconciled: 0,
      stillPending: 0,
      errors: [],
      feeJEsCreated: 0,
      details: [],
      scheduled: isScheduled,
    };

    const jeUpdates = new Map(); // id → updated JE
    const newFeeJEs = []; // fee expense JEs to append

    for (const je of pendingJEs) {
      try {
        const result = await reconcileJE(token, je, data, coa);
        if (result.updated) {
          jeUpdates.set(je.id, result.updatedJE);
          results.reconciled++;
          if (result.feeJE) {
            newFeeJEs.push(result.feeJE);
            results.feeJEsCreated++;
          }
          results.details.push({
            id: je.id,
            status: "reconciled",
            originalCurrency: je.fxPending?.originalCurrency || je.currency,
            originalAmount: je.fxPending?.originalAmount,
            settlementCurrency: result.settlement.settlementCurrency,
            settlementAmount: result.settlement.settlementAmount,
            fxRate: result.settlement.fxRate,
            fee: result.settlement.fee,
            feeJECreated: !!result.feeJE,
          });
        } else {
          results.stillPending++;
          results.details.push({
            id: je.id,
            status: "still_pending",
            reason: result.reason,
          });
        }
      } catch (e) {
        results.errors.push({ id: je.id, error: e.message });
        console.error(`[Reconcile] JE ${je.id} error:`, e.message);
      }
    }

    // 4. Apply updates + save
    if (jeUpdates.size > 0 || newFeeJEs.length > 0) {
      const updatedExisting = allJEs.map(je => jeUpdates.get(je.id) || je);
      const finalJEs = [...updatedExisting, ...newFeeJEs];
      await writeData({ ...data, journalEntries: finalJEs });
      console.log(`[Reconcile] Wrote ${jeUpdates.size} JE updates + ${newFeeJEs.length} new fee JEs`);
    }

    return new Response(
      JSON.stringify(results),
      { status: 200, headers: respHeaders }
    );

  } catch (err) {
    console.error("[Reconcile] Fatal error:", err.message, err.stack);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: respHeaders }
    );
  }
};

// Netlify Scheduled Functions: schedule config
// Runs daily at 03:00 UTC (10:00 Bangkok / 11:00 Hong Kong) — well after typical T+1 settlement window
export const config = {
  schedule: "0 3 * * *"
};
