# ADVEX SMS — Project Context for Claude Code

## What this is
ADVEX SMS (School Management System) — React + Vite SPA + Netlify Functions for ADVEX Management School (Thailand entity in THB, Hong Kong entity in HKD). Manages students, programs, fees, accounting, applications, commercial partners.

## Stack & deployment
- React 18 + Vite 4 SPA
- GitHub repo: `alexadvex/advex-sms` (private)
- Push to `main` → Netlify auto-build → sms.advex.ac.th
- Netlify Blobs store: `advex-sms` (single JSON file `data.json`)
- Site ID: `46e9825c-e859-401c-abaa-a4cc17fde997`
- Netlify Functions: ESM `.mjs`, `export const handler`
- Email: Resend API, sending domain `updates.advex.com.hk` (NOT lms.advex.ac.th)

## People
- Four superadmins: alex@advex.ac.th, tommy@advex.ac.th, technology@campus.advex.ac.th, willy@advex.ac.th
- Accepted login domains: @advex.ac.th, @advex.com.hk, @lms.advex.ac.th, @geomatika.edu.my
- Alex is the only developer — does NOT edit code directly, all changes go through Claude

## Architecture rules (NON-NEGOTIABLE)
1. **App.jsx must stay under 2,000 lines** (currently ~1,526). Routing, auth, top-level state only.
2. **Never define React components inside other components.** Causes cursor focus loss + reconciliation issues. All components top-level.
3. **New components/forms/modules → separate `.jsx` files in `src/`**, not inlined into existing files.
4. **When extracting components**, bring along helper components, style objects, and utility functions the new file references.

## JE schema dual-write rule
Every new Journal Entry MUST write BOTH old and new field names for backward compat:
- JE level: both `entity` ("TH"|"HK") AND `billingEntityId` ("BE-001")
- Line level: both `accountCode` AND `account`
- Status: explicit `status: "Posted"` (filter requires this)

The Airwallex webhook does this correctly. `createAutoJE` in JournalEntryModule.jsx currently does NOT — see test-suite/FINDINGS.md Bug #2.

## Fee status rules
7 statuses: Active, Pending, On Leave, Suspended, Graduation Requested, Graduated, Withdrawn
- ONLY `Withdrawn` triggers auto-cancellation of unpaid fees (Pending/Overdue/Partial → Cancelled with cancelledAt + cancelReason)
- `On Leave` and `Suspended` retain AR (per accounting principle)
- Paid fees are NEVER touched by withdrawal
- `FEE_EXCLUDED_STATUSES = ["Cancelled", "Written Off"]` — excluded from AR/Revenue accrual

## Payment gateways (current)
- Stripe HK (HKD)
- Stripe Thailand (THB)
- Airwallex (International) — production live since Apr 6
- Manual
- Ksher REMOVED entirely

## Airwallex environments
Demo (`api-demo.airwallex.com`) and Production (`api.airwallex.com`) use COMPLETELY SEPARATE credentials. Cannot cross-use. Working sandbox test card: `4035 5010 0000 0008` (NOT Stripe's 4242).

## PDF generation idiom (CRITICAL)
ALWAYS use `window.open()` + `w.document.write(html)` + auto `window.print()` via `onload` script.
Wrap in full doc with `@page{margin:10mm;size:A4}` + `setTimeout(window.print,300)` in onload.
**NEVER** use html2pdf.js / jsPDF / html2canvas — blank-page issues with offscreen rendering.
Examples in codebase: FeeReport, StudentPaymentReport, printActivityLogPDF, downloadReceiptPDF.

## File upload UX rule
EVERY place that accepts a file upload MUST have View + Download buttons for authorized users.
Use `downloadDataUrl` + `openDataUrlInNewTab` helpers from `utils.js` (blob-based, Safari/iOS safe).
Base64 files live in: `app.docs`, `student.docs`, `feePlan.installments[].evidenceData`, `payment.slip`, `student.documents[].data`, `formSubmissions.files`.

## Netlify env vars (CAUTION)
- NEVER use Netlify MCP `getAllEnvVars` — returns all values plaintext, exposes credentials
- Setting `envVarIsSecret: true` causes silent persistence failure — always use `false`
- Env var changes require full redeploy (Trigger deploy → Deploy site)

## Data reset checklist (proactively remind Alex before any reset)
1. Clear Netlify Blobs, KEEP COA + Billing Entities + Users
2. Clear Netlify Forms submissions OR use 'Dismiss All' in Applications tab (Forms ≠ Blobs, survives blob reset)
3. Hard refresh ALL open SMS tabs — stale tabs auto-save old state via debounced saveToDrive, can resurrect deleted data

## Tech debt / known issues
See `test-suite/FINDINGS.md` for 7 documented bugs from the test suite, in priority order:
- **Bug #1 (CRITICAL):** Balance Sheet double-counts revenue from invoiced fees — every BS with outstanding AR is wrong
- **Bug #2:** `createAutoJE` doesn't write dual schema fields
- **Bug #3:** Webhook receipt email uses unsourced `payerEmail`
- Plus 4 more minor issues

## Test suite
Located at `test-suite/`. Vitest, 123 tests, ~500ms runtime. Run with `cd test-suite && npm test`.

**IMPORTANT:** `test-suite/src-extracted/` contains 1:1 copies of pure logic from `src/AccountingModule.jsx`, `src/JournalEntryModule.jsx`, `src/StudentsModule.jsx`, and `netlify/functions/airwallex-webhook.mjs`. If you change accounting logic in `src/`, you MUST mirror the change in `src-extracted/` OR refactor to eliminate duplication (recommended — move pure logic to shared files).

## Coding conventions
- Communicate with Alex in Thai for strategic/conceptual discussions, English for technical implementation
- Validate JSX with @babel/parser (`sourceType:'module'`, `plugins:['jsx']`) before delivery
- Use static named imports, NOT dynamic `import()` at module level
- Surgical edits to large JSX files: prefer unique surrounding context strings over line numbers

## Current state (as of Apr 7, 2026)
- Production live since Apr 5
- All 4 accounting phases complete (COA, JE, Balance Sheet, Period Closing, Financial Summary)
- App.jsx refactoring DONE — under 2,000 line target
- Airwallex integration complete with HMAC-verified webhook + reconcile flow
- Test suite added (Apr 7) — first run caught Bug #1
