# ADVEX SMS Test Suite

Vitest test suite covering the money-touching parts of ADVEX SMS: fee lifecycle, journal entries, Balance Sheet, Trial Balance, Airwallex webhook, student withdrawal, and integration scenarios.

**123 tests across 8 files. All passing.** Runs in ~80 ms.

## Run

```bash
cd test-suite
npm install
npm test            # one-shot
npm run test:watch  # re-run on file change
```

Requires Node 18+ (uses `node:crypto` import in airwallex-signature).

## Layout

```
test-suite/
├── package.json              vitest only, no other deps
├── FINDINGS.md               7 bugs found while reading the code
├── README.md                 this file
│
├── src-extracted/            pure logic copied out of React components
│   ├── accounting-helpers.js     entity/currency/JE-status helpers (1:1 from AccountingModule.jsx)
│   ├── balance-sheet.js          Balance Sheet computation (extracted from useMemo)
│   ├── trial-balance.js          Trial Balance computation
│   ├── journal-entry-generators.js  createAutoJE + migrateTransactionsToJournalEntries
│   ├── airwallex-signature.js    HMAC verification + replay protection
│   ├── webhook-processor.js      processSuccessfulPayment without network calls
│   └── student-withdrawal.js     withdraw-cancels-unpaid-fees logic
│
└── tests/
    ├── fixtures/
    │   └── fixtures.js       makeBaseData(), makeFee(), makeJE() — minimal realistic data
    │
    ├── unit/                 pure function tests, no DOM
    │   ├── accounting-helpers.test.js     32 cases
    │   ├── journal-entry-generators.test.js  18 cases
    │   ├── balance-sheet.test.js          19 cases
    │   ├── trial-balance.test.js          10 cases
    │   └── student-withdrawal.test.js     7 cases
    │
    ├── functions/            Netlify function tests
    │   ├── airwallex-signature.test.js    16 cases
    │   └── webhook-processor.test.js      13 cases
    │
    └── integration/          end-to-end scenarios stringing multiple modules together
        └── fee-lifecycle.integration.test.js  8 cases
```

## What's tested

| Area | Coverage |
|---|---|
| **Fee lifecycle JEs** | fee_assigned, payment, reversal, entity resolution, balanced double-entry, partial payments |
| **Balance Sheet** | empty, AR from fees, accruals, cash from JEs, entity filter, date filter, Posted filter, full lifecycle |
| **Trial Balance** | balanced, debit/credit normality, period filter, entity filter, dual schema (account vs accountCode), unbalanced detection |
| **Backward-compat helpers** | new vs old JE schema, status filter, entity resolution chain, dual line account fields |
| **Airwallex signature** | HMAC verification, replay window (5 min), tampering detection, wrong-secret rejection, header case-insensitivity, hex format validation |
| **Airwallex webhook processor** | happy path, multi-fee, idempotency (replay protection), missing metadata, snake_case keys, dynamic COA lookup, JE balance |
| **Student withdrawal** | cancels Pending/Overdue/Partial, preserves Paid, doesn't touch other students, edge cases (no fees, missing student, already-cancelled) |
| **Multi-entity isolation** | TH vs HK filtering, consolidated mode |
| **End-to-end** | full lifecycle from fee → payment → balance, withdrawal → balance shrink, webhook → cash visible |

## Important: how the extracted modules work

The pure logic in `src-extracted/` is **manually copied** from `src/AccountingModule.jsx`, `src/JournalEntryModule.jsx`, `src/StudentsModule.jsx`, and `netlify/functions/airwallex-webhook.mjs`. It's a 1:1 copy with the React/network parts stripped out.

**This is duplicated code by design** — testing pure functions is much simpler and faster than testing React components, and the cost of duplication is low for stable logic. But:

- **If you change accounting logic in production, you must mirror the change in `src-extracted/`** or the tests stop being meaningful.
- **Long-term fix:** move the pure logic into its own file (e.g. `src/accounting-logic.js`), and have both `AccountingModule.jsx` and the test suite import from it. This eliminates duplication and makes the tests test the real code.

I recommend doing this refactor as a follow-up. It's straightforward — about an hour of work — and pays for itself the first time the tests catch a regression in the actual production code.

## What this suite does NOT cover

- **React component rendering** — no jsdom, no @testing-library/react. The current scope is pure logic only.
- **`FinancialSummaryTab` (P&L)** — most complex `useMemo` in the system, not yet extracted
- **`PeriodClosingTab`** — period-end closing entries
- **`airwallex-reconcile.mjs`** — settlement reconciliation logic
- **Other Netlify functions** — payment-portal, backup, data CRUD, send-email, Moodle sync
- **Application sync** — Netlify Forms → Blobs pipeline
- **Form builder / dynamic form** — JSON schema rendering
- **PDF generation** — window.open + print idiom

If you want any of these covered, ask in a follow-up and send the relevant files.

## Findings

See `FINDINGS.md` for 7 bugs found while reading the code, in priority order. The most important is **bug #1**, a Balance Sheet double-counting issue that makes every month-end Balance Sheet with outstanding student fees off by exactly the AR amount. The integration test currently documents this bug rather than fixing it (so the suite passes), with a comment showing how to flip the assertion once the production code is fixed.

## Adding new tests

1. If the logic is **pure**, add to `tests/unit/`. Use `makeBaseData()` from fixtures and import from `src-extracted/`.
2. If the logic is in a Netlify function, extract the pure parts to `src-extracted/` first (see `webhook-processor.js` for the pattern).
3. If the logic is **React-coupled**, you'll need to add `@testing-library/react` + `jsdom` to `package.json` and write component tests. Not done yet — keep pure logic separate where you can.

For the spirit of the suite: **fast, deterministic, no network, no DOM, no env vars.** A test should run in under 50 ms and be reproducible on any machine.
