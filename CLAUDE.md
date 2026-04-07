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
All 7 bugs from `test-suite/FINDINGS.md` have been **fixed** (Apr 7, 2026):
- ~~Bug #1 (CRITICAL): Balance Sheet double-counts revenue~~ \u2192 Fixed in `balance-sheet.js`
- ~~Bug #2: `createAutoJE` dual schema~~ \u2192 Fixed in `journal-entry-generators.js`
- ~~Bug #3: Webhook payerEmail~~ \u2192 Fixed in `airwallex-webhook.mjs`
- ~~Bug #4\u20137: Minor webhook/accounting issues~~ \u2192 All fixed

## Test suite
Located at `test-suite/`. Vitest, **163 tests**, ~1s runtime. Run with `cd test-suite && npm test`.

Pure logic extracted to shared `src/lib/` files (no more `src-extracted/` duplication):
- `src/lib/balance-sheet.js` \u2014 Balance Sheet computation
- `src/lib/financial-summary.js` \u2014 P&L / Financial Summary
- `src/lib/period-closing.js` \u2014 Period Closing preview + JE creation
- `src/lib/journal-entry-generators.js` \u2014 Auto JE creation
- `src/lib/accounting-helpers.js` \u2014 Shared helpers (isJEPosted, entity resolution, etc.)
- `src/lib/student-withdrawal.js` \u2014 Withdrawal + fee cancellation
- `netlify/lib/webhook-processor.js` \u2014 Airwallex webhook payment processing
- `netlify/lib/airwallex-reconcile-logic.js` \u2014 Settlement extraction + reconciliation

## Email uniqueness rule
Every student must have a unique email address across `email`, `personalEmail`, and `schoolEmail` fields.
Enforced at all 6 entry points via `findStudentByEmail()` in `utils.js`:
1. Admin create/edit student (StudentsModule)
2. Convert application \u2192 student (ApplicationsModule) \u2014 also supports "add enrollment to existing student"
3. Approve partner submission (ApprovalQueue)
4. Convert form submission \u2192 student (FormsModule)
5. Moodle bulk import (MoodleSyncModule)

## Coding conventions
- Communicate with Alex in Thai for strategic/conceptual discussions, English for technical implementation
- Validate JSX with @babel/parser (`sourceType:'module'`, `plugins:['jsx']`) before delivery
- Use static named imports, NOT dynamic `import()` at module level
- Surgical edits to large JSX files: prefer unique surrounding context strings over line numbers

## LINE OA Integration
LINE Official Account @advex connected via Messaging API. Env vars: `ADVEXLINE_CHANNEL_SECRET`, `ADVEXLINE_CHANNEL_ACCESS_TOKEN`.

Files:
- `netlify/functions/line-webhook.mjs` — Webhook handler (follow, message, unfollow)
- `netlify/functions/line-notify.mjs` — Scheduled daily 05:00 ICT fee reminders
- `netlify/functions/line-link.mjs` — Account linking (saves lineUserId to student record)
- `src/LineLinkPage.jsx` — Public page for linking LINE (?line-link=userId)

Bot commands: `link`, `unlink`, `status`/`fees`, `help`

Student record fields: `lineUserId`, `lineDisplayName`, `lineLinkedAt`

Session validation uses blob store `sms-otp` (same as payment portal), NOT `advex-sms`.

## Current state (as of Apr 7, 2026)
- Production live since Apr 5
- All 4 accounting phases complete (COA, JE, Balance Sheet, Period Closing, Financial Summary)
- App.jsx refactoring DONE \u2014 under 2,000 line target
- Airwallex integration complete with HMAC-verified webhook + reconcile flow
- Test suite: 163 tests passing, all 7 bugs fixed
- Payment Portal: simplified flow (Email \u2192 OTP \u2192 Dashboard with warning)
- Form Builder: built-in templates now editable (override via customForms)
- Landing page: Student Application hero + Services/Academic/Requests/Support sections
- Email uniqueness enforced across all student creation points
- LINE OA integration: webhook + account linking + scheduled fee reminders

## Future setup tasks

### LINE AI Chatbot (Phase 2)
Add Claude API-powered auto-reply for complex student questions. Use Haiku model for cost efficiency (~0.03-0.10 THB/message). Keyword-based replies for FAQ (free), AI for complex queries only. Estimated cost: 300-900 THB/month for 100 students.

### Switch from PAT to SSH key for git auth
Currently using GitHub Personal Access Token (classic, repo scope, 90-day expiry) stored in macOS keychain via `credential.helper osxkeychain`. Token expires every 90 days, requiring manual regeneration.

When time permits, switch to SSH key auth for permanent setup:
1. Generate ed25519 key: `ssh-keygen -t ed25519 -C "alex@advex.ac.th"` (accept default path, optionally set passphrase)
2. Start ssh-agent: `eval "$(ssh-agent -s)"`
3. Add key to agent + keychain: `ssh-add --apple-use-keychain ~/.ssh/id_ed25519`
4. Copy public key: `pbcopy < ~/.ssh/id_ed25519.pub`
5. Add to GitHub: https://github.com/settings/ssh/new (title: "MacBook Air Alex", paste, save)
6. Switch repo remote: `cd /Users/user/Documents/GitHub/advex-sms && git remote set-url origin git@github.com:alexadvex/advex-sms.git`
7. Test: `ssh -T git@github.com` (should say "Hi alexadvex!")
8. Test push: `git push` (no password prompt anymore)
9. Revoke old PAT at https://github.com/settings/tokens

Benefits: no expiration, more secure, no password prompts, easy to revoke if machine is lost.
