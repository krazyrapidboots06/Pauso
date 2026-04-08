import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import * as Auth from "./services/auth.js";
import * as Netlify from "./services/netlify.js";


import { LOGO_BLUE, LOGO_WHITE } from "./logos.js";
import { genId, formatCurrency } from "./utils.js";
import ApplicationsModule from "./ApplicationsModule.jsx";
import ProgramsModule from "./ProgramsModule.jsx";
import MoodleSyncModule from "./MoodleSyncModule.jsx";
import FinanceAccountingModule from "./FinanceModule.jsx";
import AgencyPortal from "./AgencyPortal.jsx";
import AgencyPortalUser, { AgencyPortalWithBehalf } from "./AgencyPortalUser.jsx";
import Dashboard from "./Dashboard.jsx";
import StudentsModule from "./StudentsModule.jsx";
import UsersModule from "./UsersModule.jsx";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";
import { migrateTransactionsToJournalEntries } from "./JournalEntryModule.jsx";
import ReportsPage from "./ReportsModule.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";
import LoginPage from "./LoginPage.jsx";
import ApprovalQueue from "./ApprovalQueue.jsx";
import ActivityLog, { printActivityLogPDF } from "./ActivityLog.jsx";
import ChangePasswordModal from "./ChangePasswordModal.jsx";
import BillingEntitiesModule from "./BillingEntitiesModule.jsx";
import FormsModule, { getFormsBadgeCount } from "./FormsModule.jsx";
import FormPublicPage from "./FormPublicPage.jsx";
import PaymentPortal from "./PaymentPortal.jsx";
import LineLinkPage from "./LineLinkPage.jsx";


/* ─────────────────────── STORAGE HELPERS ─────────────────────── */
// Data is now stored in Google Drive as SchoolSMS/data.json
// Files are uploaded to SchoolSMS/uploads/ folder
let _saveTimeout = null;

const defaultData = () => ({
  awardBodies: [
    { id: "AWB-001", name: "Award Body 1", contact: "Support", email: "support@awardbody1.com", status: "Active",
      requiredDocs: [
        { id: "passport", label: "Passport / National ID", required: true, hint: "Clear copy of photo page" },
        { id: "education", label: "Highest Education Certificate", required: true, hint: "High school diploma or equivalent" },
        { id: "english", label: "English Proficiency Proof", required: true, hint: "IELTS, TOEFL, or school certificate" },
        { id: "reference", label: "Reference Letter", required: false, hint: "From employer or previous school" },
      ]
    },
    { id: "AWB-002", name: "Award Body 2", contact: "Support", email: "support@awardbody2.com", status: "Active",
      requiredDocs: [
        { id: "passport", label: "Passport / National ID", required: true, hint: "Clear copy of photo page" },
        { id: "education", label: "Highest Education Certificate", required: true, hint: "Bachelor\'s degree or equivalent" },
        { id: "cv", label: "CV / Resume", required: true, hint: "Current CV with work experience" },
        { id: "english", label: "English Proficiency Proof", required: false, hint: "IELTS 6.0+ recommended" },
        { id: "reference", label: "Reference Letter", required: false, hint: "From employer or academic referee" },
      ]
    },
  ],
  applications: [],
  frameworks: [
    { id: "FW-001", name: "SCQF", fullName: "Scottish Credit and Qualifications Framework", defaultLevel: "7", defaultCredit: "15" },
    { id: "FW-002", name: "AQRF", fullName: "ASEAN Qualifications Reference Framework", defaultLevel: "5", defaultCredit: "10" },
  ],
  units: [
    { id: "UNT-001", name: "Business Strategy" },
    { id: "UNT-002", name: "Marketing Principles" },
    { id: "UNT-003", name: "Financial Management" },
    { id: "UNT-004", name: "Human Resource Management" },
    { id: "UNT-005", name: "Entrepreneurship" },
    { id: "UNT-006", name: "Hospitality Operations" },
    { id: "UNT-007", name: "Food & Beverage" },
    { id: "UNT-008", name: "Event Management" },
    { id: "UNT-009", name: "IT Systems" },
    { id: "UNT-010", name: "Database Design" },
    { id: "UNT-011", name: "Web Development" },
    { id: "UNT-012", name: "Entrepreneurship and Innovation" },
  ],
  programs: [
    { id: "PRG-001", name: "Business Management", awardBodyId: "AWB-001", framework: "SCQF",
      programUnits: [
        { unitId: "UNT-001", role: "Core Unit" },
        { unitId: "UNT-002", role: "Core Unit" },
        { unitId: "UNT-003", role: "Elective Unit" },
        { unitId: "UNT-004", role: "Elective Unit" },
        { unitId: "UNT-005", role: "Elective Unit" },
      ]},
    { id: "PRG-002", name: "Hospitality Management", awardBodyId: "AWB-001", framework: "SCQF",
      programUnits: [
        { unitId: "UNT-006", role: "Core Unit" },
        { unitId: "UNT-007", role: "Core Unit" },
        { unitId: "UNT-008", role: "Elective Unit" },
        { unitId: "UNT-005", role: "Elective Unit" },
      ]},
    { id: "PRG-003", name: "Information Technology", awardBodyId: "AWB-002", framework: "SCQF",
      programUnits: [
        { unitId: "UNT-009", role: "Core Unit" },
        { unitId: "UNT-010", role: "Core Unit" },
        { unitId: "UNT-011", role: "Elective Unit" },
        { unitId: "UNT-004", role: "Elective Unit" },
      ]},
  ],
  students: [
    { id: "STU-001", firstName: "Somchai", lastName: "Kaewsai", email: "somchai@example.com", schoolEmail: "somchai@campus.advex.ac.th", phone: "+66 81 234 5678", dob: "2005-03-15", gender: "Male", nationality: "Thai", address: "123 Sukhumvit Rd, Bangkok", programId: "PRG-001", intake: "2025-Jan", status: "Active", agencyId: "AGY-001", enrollDate: "2025-01-10", photo: null, documents: [] },
    { id: "STU-002", firstName: "Aanya", lastName: "Patel", email: "aanya@example.com", schoolEmail: "", phone: "+91 98765 43210", dob: "2004-07-22", gender: "Female", nationality: "Indian", address: "45 MG Road, Mumbai", programId: "PRG-002", intake: "2025-Jan", status: "Active", agencyId: "AGY-002", enrollDate: "2025-01-12", photo: null, documents: [] },
    { id: "STU-003", firstName: "Wei", lastName: "Chen", email: "wei.chen@example.com", phone: "+86 138 0013 8000", dob: "2003-11-08", gender: "Male", nationality: "Chinese", address: "88 Nanjing Rd, Shanghai", programId: "PRG-003", intake: "2024-Sep", status: "Active", agencyId: "AGY-001", enrollDate: "2024-09-05", photo: null, documents: [] },
    { id: "STU-004", firstName: "Yuki", lastName: "Tanaka", email: "yuki.t@example.com", phone: "+81 90 1234 5678", dob: "2005-01-30", gender: "Female", nationality: "Japanese", address: "7-1 Shibuya, Tokyo", programId: "PRG-001", intake: "2025-May", status: "Pending", agencyId: "AGY-003", enrollDate: "2025-05-01", photo: null, documents: [] },
    { id: "STU-005", firstName: "Nguyen", lastName: "Thi Mai", email: "mai.ng@example.com", phone: "+84 912 345 678", dob: "2004-09-12", gender: "Female", nationality: "Vietnamese", address: "10 Le Loi, HCMC", programId: "PRG-002", intake: "2024-Sep", status: "Graduated", agencyId: "AGY-002", enrollDate: "2024-09-03", photo: null, documents: [] },
  ],
  fees: [
    { id: "FEE-001", studentId: "STU-001", description: "Tuition Fee - Term 1", amount: 45000, paid: 45000, dueDate: "2025-01-15", paidDate: "2025-01-10", status: "Paid", method: "Bank Transfer", receipt: null },
    { id: "FEE-002", studentId: "STU-001", description: "Tuition Fee - Term 2", amount: 45000, paid: 0, dueDate: "2025-05-15", paidDate: null, status: "Pending", method: null, receipt: null },
    { id: "FEE-003", studentId: "STU-002", description: "Tuition Fee - Term 1", amount: 52000, paid: 52000, dueDate: "2025-01-15", paidDate: "2025-01-12", status: "Paid", method: "Credit Card", receipt: null },
    { id: "FEE-004", studentId: "STU-002", description: "Registration Fee", amount: 5000, paid: 5000, dueDate: "2025-01-05", paidDate: "2025-01-03", status: "Paid", method: "Cash", receipt: null },
    { id: "FEE-005", studentId: "STU-003", description: "Tuition Fee - Term 1", amount: 48000, paid: 24000, dueDate: "2024-09-10", paidDate: "2024-09-08", status: "Partial", method: "Bank Transfer", receipt: null },
    { id: "FEE-006", studentId: "STU-003", description: "Tuition Fee - Term 2", amount: 48000, paid: 0, dueDate: "2025-01-10", paidDate: null, status: "Overdue", method: null, receipt: null },
    { id: "FEE-007", studentId: "STU-004", description: "Registration Fee", amount: 5000, paid: 0, dueDate: "2025-04-20", paidDate: null, status: "Pending", method: null, receipt: null },
    { id: "FEE-008", studentId: "STU-005", description: "Tuition Fee - Full", amount: 90000, paid: 90000, dueDate: "2024-09-05", paidDate: "2024-09-03", status: "Paid", method: "Wire Transfer", receipt: null },
  ],
  transactions: [
    { id: "TXN-001", date: "2025-01-10", type: "Income", category: "Tuition", description: "STU-001 Term 1 Payment", amount: 45000, account: "Main Account" },
    { id: "TXN-002", date: "2025-01-12", type: "Income", category: "Tuition", description: "STU-002 Term 1 Payment", amount: 52000, account: "Main Account" },
    { id: "TXN-003", date: "2025-01-03", type: "Income", category: "Registration", description: "STU-002 Registration Fee", amount: 5000, account: "Main Account" },
    { id: "TXN-004", date: "2025-01-15", type: "Expense", category: "Salary", description: "Staff Salary - January", amount: 120000, account: "Main Account" },
    { id: "TXN-005", date: "2025-01-20", type: "Expense", category: "Utilities", description: "Electricity & Water", amount: 15000, account: "Main Account" },
    { id: "TXN-006", date: "2025-01-25", type: "Expense", category: "Marketing", description: "Agency Commission - AGY-001", amount: 8000, account: "Main Account" },
    { id: "TXN-007", date: "2024-09-08", type: "Income", category: "Tuition", description: "STU-003 Partial Payment", amount: 24000, account: "Main Account" },
    { id: "TXN-008", date: "2024-09-03", type: "Income", category: "Tuition", description: "STU-005 Full Payment", amount: 90000, account: "Main Account" },
    { id: "TXN-009", date: "2025-02-01", type: "Expense", category: "Rent", description: "Building Rent - February", amount: 85000, account: "Main Account" },
    { id: "TXN-010", date: "2025-02-15", type: "Expense", category: "Salary", description: "Staff Salary - February", amount: 120000, account: "Main Account" },
  ],
  chartOfAccounts: [
    // Assets
    { id: "COA-001", code: "1000", name: "Cash & Bank", type: "Asset", subtype: "Current", entity: "all", system: true, description: "Cash and bank account balances", status: "Active" },
    { id: "COA-002", code: "1100", name: "Accounts Receivable — Student Fees", type: "Asset", subtype: "Current", entity: "all", system: true, description: "Outstanding student fee balances (auto-calculated)", status: "Active" },
    { id: "COA-013", code: "1200", name: "Prepaid Expenses", type: "Asset", subtype: "Current", entity: "all", system: false, description: "Expenses paid in advance", status: "Active" },
    // Liabilities
    { id: "COA-003", code: "2000", name: "Accounts Payable", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Amounts owed to suppliers and vendors", status: "Active" },
    { id: "COA-014", code: "2100", name: "Deferred Revenue (Advance Fees)", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Student fees received but not yet recognized as revenue", status: "Active" },
    { id: "COA-022", code: "2200", name: "Agency Commission Payable", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Commission owed to recruitment agencies", status: "Active" },
    // Equity
    { id: "COA-004", code: "3000", name: "Owner's Equity / Capital", type: "Equity", subtype: "Capital", entity: "all", system: true, description: "Owner's invested capital", status: "Active" },
    { id: "COA-015", code: "3100", name: "Retained Earnings", type: "Equity", subtype: "Retained", entity: "all", system: true, description: "Accumulated net income from P&L (auto-calculated)", status: "Active" },
    // Revenue
    { id: "COA-005", code: "4000", name: "Tuition Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: true, description: "Revenue from tuition fees", status: "Active" },
    { id: "COA-006", code: "4100", name: "Registration & Application Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: false, description: "Revenue from registration and application fees", status: "Active" },
    { id: "COA-016", code: "4200", name: "Material & Resource Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: false, description: "Revenue from course materials", status: "Active" },
    { id: "COA-017", code: "4900", name: "Other Income", type: "Revenue", subtype: "Non-operating", entity: "all", system: false, description: "Miscellaneous income", status: "Active" },
    // Expenses
    { id: "COA-007", code: "5000", name: "Salary & Staff Expense", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Employee salaries and benefits", status: "Active" },
    { id: "COA-024", code: "5050", name: "Course Instructor Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Payments to external/part-time course instructors", status: "Active" },
    { id: "COA-008", code: "5100", name: "Rent & Facilities", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Office and classroom rent", status: "Active" },
    { id: "COA-009", code: "5200", name: "Utilities", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Electricity, water, internet", status: "Active" },
    { id: "COA-010", code: "5300", name: "Award Body Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Fees paid to award bodies for registrations/certifications", status: "Active" },
    { id: "COA-027", code: "5310", name: "Qualification Fee (Award Body)", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Qualification registration/certification fees paid to award bodies", status: "Active" },
    { id: "COA-025", code: "5350", name: "Assessor & Verifier Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Payments to external assessors and internal verifiers", status: "Active" },
    { id: "COA-012", code: "5400", name: "Agency Commission Expense", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: true, description: "Commission paid to recruitment agencies", status: "Active" },
    { id: "COA-026", code: "5450", name: "Internal Staff Commission", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Commission/bonus paid to internal staff for student recruitment", status: "Active" },
    { id: "COA-011", code: "5500", name: "Marketing & Advertising", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Advertising and promotional costs", status: "Active" },
    { id: "COA-023", code: "5600", name: "Payment Gateway Fees (Stripe/Airwallex)", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Transaction fees from Stripe and Airwallex", status: "Active" },
    { id: "COA-018", code: "5700", name: "Office Supplies & Miscellaneous", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "General office supplies", status: "Active" },
    { id: "COA-019", code: "5800", name: "Depreciation Expense", type: "Expense", subtype: "Non-operating", entity: "all", system: false, description: "Monthly depreciation of fixed assets", status: "Active" },
    { id: "COA-021", code: "5900", name: "Other Expense", type: "Expense", subtype: "Non-operating", entity: "all", system: false, description: "Miscellaneous expenses", status: "Active" },
  ],
  journalEntries: [],
  closedPeriods: [],
  agencies: [
    { id: "AGY-001", name: "Asia Education Partners", contact: "Mr. Lee", email: "lee@asiaedu.com", phone: "+65 9123 4567", country: "Singapore", address: "", authorizedSignatory: "", bankAccount: "", commission: 15, commissionType: "percent", programCommissions: [], status: "Active", documents: [] },
    { id: "AGY-002", name: "Global Study Link", contact: "Ms. Sharma", email: "sharma@gsl.com", phone: "+91 98765 11111", country: "India", address: "", authorizedSignatory: "", bankAccount: "", commission: 12, commissionType: "percent", programCommissions: [], status: "Active", documents: [] },
    { id: "AGY-003", name: "Tokyo Academic Services", contact: "Mr. Suzuki", email: "suzuki@tas.jp", phone: "+81 3 1234 5678", country: "Japan", address: "", authorizedSignatory: "", bankAccount: "", commission: 10, commissionType: "percent", programCommissions: [], status: "Active", documents: [] },
  ],
  results: [
    { id: "RES-001", studentId: "STU-001", programId: "PRG-001", unitId: "UNT-001", grade: "Merit", date: "2025-03-10" },
    { id: "RES-002", studentId: "STU-001", programId: "PRG-001", unitId: "UNT-002", grade: "Distinction", date: "2025-03-10" },
    { id: "RES-003", studentId: "STU-002", programId: "PRG-002", unitId: "UNT-006", grade: "Pass", date: "2025-03-10" },
    { id: "RES-004", studentId: "STU-003", programId: "PRG-003", unitId: "UNT-009", grade: "Distinction", date: "2025-03-10" },
    { id: "RES-005", studentId: "STU-003", programId: "PRG-003", unitId: "UNT-010", grade: "Merit", date: "2025-03-10" },
    { id: "RES-006", studentId: "STU-005", programId: "PRG-002", unitId: "UNT-006", grade: "Distinction", date: "2024-12-15" },
    { id: "RES-007", studentId: "STU-005", programId: "PRG-002", unitId: "UNT-007", grade: "Distinction", date: "2024-12-15" },
    { id: "RES-008", studentId: "STU-005", programId: "PRG-002", unitId: "UNT-008", grade: "Merit", date: "2024-12-15" },
  ],
  approvalQueue: [],
  activityLog: [],
  billingEntities: [
    { id: "BE-001", name: "ADVEX Management School (Thailand)", country: "TH", currency: "THB", gateway: "stripe_th", taxId: "", address: "Bangkok, Thailand", active: true },
    { id: "BE-002", name: "ADVEX Management School (Hong Kong)", country: "HK", currency: "HKD", gateway: "airwallex", taxId: "", address: "Hong Kong", active: false },
  ],
  users: [
    { id: "USR-001", email: "alex@advex.ac.th", role: "admin", name: "Alex", domain: "advex.ac.th", passwordHash: null },
    { id: "USR-002", email: "tommy@advex.ac.th", role: "admin", name: "Tommy", domain: "advex.ac.th", passwordHash: null },
    { id: "USR-003", email: "technology@campus.advex.ac.th", role: "admin", name: "Technology", domain: "campus.advex.ac.th", passwordHash: null },
    { id: "USR-004", email: "willy@advex.ac.th", role: "admin", name: "Willy", domain: "advex.ac.th", passwordHash: null },
  ],
});

/* ─────────────────────── ICONS ─────────────────────── */
// Icon, Badge, PagePanel — imported from ./components.jsx

/* ─────────────────────── STYLES ─────────────────────── */
const CSS = `
/* Arial system font — no import needed */
:root {
  /* Shared */
  --accent-blue: #3B82F6; --accent-blue-soft: rgba(59,130,246,0.15);
  --accent-emerald: #10B981; --accent-emerald-soft: rgba(16,185,129,0.15);
  --accent-amber: #F59E0B; --accent-amber-soft: rgba(245,158,11,0.15);
  --accent-rose: #F43F5E; --accent-rose-soft: rgba(244,63,94,0.15);
  --accent-violet: #8B5CF6; --accent-violet-soft: rgba(139,92,246,0.15);
  --radius: 12px; --radius-sm: 8px;
  --font-body: Arial, Helvetica, sans-serif; --font-display: Arial, Helvetica, sans-serif;
  --border-focus: #3B82F6;
  /* Light theme (default) */
  --bg-deep: #F8FAFC; --bg-card: #FFFFFF; --bg-card-hover: #F1F5F9; --bg-surface: #F1F5F9; --bg-input: #FFFFFF;
  --border: #E2E8F0; --border2: #CBD5E1;
  --text-primary: #0F172A; --text-secondary: #475569; --text-muted: #94A3B8;
  --shadow: 0 4px 24px rgba(0,0,0,0.08);
  --logo: url('data:image/svg+xml,');
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg-deep: #0B0F1A; --bg-card: #111827; --bg-card-hover: #1A2236; --bg-surface: #1E293B; --bg-input: #0F172A;
    --border: #1E293B; --border2: #2D3748;
    --text-primary: #F1F5F9; --text-secondary: #94A3B8; --text-muted: #64748B;
    --shadow: 0 4px 24px rgba(0,0,0,0.3);
  }
}
* { margin: 0; padding: 0; box-sizing: border-box; }
body, #root { font-family: var(--font-body); background: var(--bg-deep); color: var(--text-primary); min-height: 100vh; }

.login-page { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #F0F4FF; }
.login-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20px; padding: 48px 40px; width: 400px; max-width: 95vw; text-align: center; box-shadow: 0 8px 40px rgba(59,130,246,0.10), 0 2px 8px rgba(0,0,0,0.06); }
.login-card h1 { font-family: var(--font-display); font-size: 28px; margin-bottom: 4px; color: #1E293B; }
.login-card p { color: #64748B; font-size: 14px; margin-bottom: 28px; }
.login-card label { display: block; font-size: 12px; color: #64748B; margin-bottom: 6px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
.login-card input { width: 100%; padding: 11px 14px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; color: #1E293B; font-size: 14px; font-family: var(--font-body); margin-bottom: 14px; transition: border-color 0.2s; box-sizing: border-box; }
.login-card input:focus { outline: none; border-color: #3B82F6; background: #fff; box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
.login-btn { width: 100%; padding: 13px; background: linear-gradient(135deg, #3B82F6, #6366F1); border: none; border-radius: var(--radius-sm); color: #fff; font-size: 15px; font-weight: 600; font-family: var(--font-body); cursor: pointer; transition: opacity 0.15s; margin-top: 4px; }
.login-btn:hover { opacity: 0.88; }
.login-error { color: #E53E3E; font-size: 13px; margin-bottom: 12px; display: flex; align-items: center; gap: 6px; justify-content: center; background: #FFF5F5; border: 1px solid #FED7D7; border-radius: 7px; padding: 8px 12px; }
.login-hint { color: #94A3B8; font-size: 12px; margin-top: 16px; line-height: 1.8; }
.login-hint strong { color: #64748B; }
.login-divider { border: none; border-top: 1px solid #E2E8F0; margin: 20px 0 16px; position: relative; }
.login-divider::after { content: 'or'; position: absolute; top: -9px; left: 50%; transform: translateX(-50%); background: #fff; padding: 0 10px; font-size: 11px; color: #94A3B8; font-weight: 500; }
.google-btn { width: 100%; padding: 12px; background: #fff; border: 1.5px solid #E2E8F0; border-radius: 10px; color: #3c4043; font-size: 14px; font-weight: 600; font-family: var(--font-body); cursor: pointer; transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
.google-btn:hover { background: #F8FAFC; border-color: #CBD5E1; box-shadow: 0 2px 8px rgba(0,0,0,0.12); transform: translateY(-1px); }
.google-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
.login-mode-toggle { display: flex; background: #F1F5F9; border-radius: 9px; padding: 3px; margin-bottom: 20px; }
.login-mode-btn { flex: 1; padding: 7px 8px; border-radius: 7px; border: none; cursor: pointer; font-size: 12px; font-weight: 600; font-family: var(--font-body); transition: all 0.15s; }
.login-mode-btn.active { background: #fff; color: #1E293B; box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
.login-mode-btn.inactive { background: transparent; color: #94A3B8; }
.apply-cta { width: 100%; padding: 13px 16px; background: linear-gradient(135deg, #10B981, #059669); border: none; border-radius: 10px; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; font-family: var(--font-body); transition: all 0.2s; box-shadow: 0 4px 14px rgba(16,185,129,0.35), 0 2px 6px rgba(0,0,0,0.1); letter-spacing: 0.01em; }
.apply-cta:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(16,185,129,0.45); }
.apply-cta-label { font-size: 11px; font-weight: 500; opacity: 0.85; margin-top: 2px; }
.apply-cta-section { margin-top: 4px; }
.apply-cta-tagline { font-size: 11px; color: #94A3B8; text-align: center; margin-top: 8px; }
.login-pw-field { position: relative; margin-bottom: 14px; }
.login-pw-field input { margin-bottom: 0; padding-right: 40px; }
.login-pw-toggle { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); background: none; border: none; color: #94A3B8; cursor: pointer; display: flex; align-items: center; padding: 4px; }
.login-sign-in-btn { width: 100%; padding: 12px; background: #3B82F6; border: none; border-radius: 10px; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; font-family: var(--font-body); transition: all 0.15s; margin-top: 4px; }
.login-sign-in-btn:hover { background: #2563EB; transform: translateY(-1px); }
.login-sign-in-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
.login-superadmin-note { text-align: center; font-size: 11px; color: #94A3B8; margin-top: 10px; }
.login-footer { margin-top: 32px; font-size: 11px; color: #94A3B8; line-height: 1.7; }
.login-footer a { color: #64748B; text-decoration: none; }
.sync-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; padding: 4px 10px; border-radius: 20px; }
.sync-badge.synced { background: var(--accent-emerald-soft); color: var(--accent-emerald); }
.sync-badge.syncing { background: var(--accent-amber-soft); color: var(--accent-amber); }
.sync-badge.error { background: var(--accent-rose-soft); color: var(--accent-rose); }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.spin { animation: spin 1s linear infinite; }
.setup-card { background: var(--bg-card); border: 1px solid var(--accent-amber); border-radius: var(--radius); padding: 24px; margin-bottom: 24px; }
.setup-card h3 { color: var(--accent-amber); margin-bottom: 12px; }
.setup-card ol { padding-left: 20px; color: var(--text-secondary); font-size: 13px; line-height: 2; }
.setup-card code { background: var(--bg-surface); padding: 2px 6px; border-radius: 4px; font-size: 12px; color: var(--accent-blue); }

.pending-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--bg-deep); position: relative; }
.pending-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 20px; padding: 48px 40px; width: 480px; max-width: 95vw; text-align: center; box-shadow: var(--shadow); }
.pending-card .pending-icon { width: 72px; height: 72px; border-radius: 50%; background: var(--accent-amber-soft); display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; }
.pending-card h2 { font-family: var(--font-display); font-size: 24px; margin-bottom: 8px; color: var(--accent-amber); }
.pending-card p { color: var(--text-secondary); font-size: 14px; line-height: 1.7; margin-bottom: 8px; }
.pending-card .user-email { display: inline-block; padding: 6px 16px; background: var(--bg-surface); border-radius: 20px; font-size: 13px; color: var(--text-primary); font-weight: 500; margin: 12px 0; }
.pending-card .signout-link { color: var(--text-muted); font-size: 13px; cursor: pointer; background: none; border: none; font-family: var(--font-body); margin-top: 20px; text-decoration: underline; }
.pending-card .signout-link:hover { color: var(--text-secondary); }

.app-layout { display: flex; min-height: 100vh; }
.sidebar { width: 260px; min-height: 100vh; background: #FFFFFF; border-right: 1px solid #E2E8F0; display: flex; flex-direction: column; position: fixed; top: 0; left: 0; bottom: 0; z-index: 100; }
.sidebar-brand { padding: 20px; border-bottom: 1px solid var(--border); display: flex; align-items: center; }
.sidebar-brand h2 { font-family: var(--font-display); font-size: 20px; background: linear-gradient(135deg, #3B82F6, #8B5CF6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
.sidebar-brand span { font-size: 12px; color: var(--text-muted); }
.sidebar-nav { flex: 1; padding: 16px 12px; display: flex; flex-direction: column; gap: 2px; }
.nav-item { display: flex; align-items: center; gap: 12px; padding: 11px 14px; border-radius: var(--radius-sm); color: #64748B; font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.15s; border: none; background: none; width: 100%; text-align: left; font-family: var(--font-body); }
.nav-item:hover { background: #EFF6FF; color: #3B82F6; }
.nav-item.active { background: rgba(59,130,246,0.2); color: #3B82F6; }
.sidebar-footer { padding: 16px 12px; border-top: 1px solid var(--border); }
.sidebar-user { display: flex; align-items: center; gap: 10px; padding: 8px 14px; margin-bottom: 8px; }
.sidebar-user .avatar { width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #3B82F6, #8B5CF6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; color: #fff; flex-shrink: 0; }
.sidebar-user .info { font-size: 13px; overflow: hidden; }
.sidebar-user .info .name { font-weight: 600; color: #1E293B; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sidebar-user .info .role { color: #64748B; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
.main-content { flex: 1; margin-left: 260px; padding: 28px 32px; min-height: 100vh; }
.page-header { margin-bottom: 28px; }
.capacity-banner { display: flex; align-items: flex-start; gap: 14px; padding: 14px 18px; border-radius: 12px; margin-bottom: 20px; font-size: 13px; line-height: 1.5; }
.capacity-banner.warn { background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.35); color: var(--accent-amber); }
.capacity-banner.danger { background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.3); color: #DC2626; }
.capacity-banner-icon { font-size: 20px; flex-shrink: 0; line-height: 1; }
.capacity-banner-title { font-weight: 700; margin-bottom: 2px; }
.capacity-banner-body { color: var(--text-secondary); font-size: 12px; }
.page-header h1 { font-family: var(--font-display); font-size: 28px; margin-bottom: 4px; }
.page-header p { color: var(--text-secondary); font-size: 14px; }

.stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--card-min-width, 240px),1fr)); gap: 20px; margin-bottom: 32px; }
.stat-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: 24px 28px; transition: border-color 0.2s, transform 0.15s; }
.stat-card:hover { border-color: rgba(59,130,246,0.3); transform: translateY(-2px); }
.stat-card .label { font-size: 14px; color: var(--text-muted); font-weight: 600; margin-bottom: 8px; }
.stat-card .value { font-size: 28px; font-weight: 700; font-family: var(--font-display); }
.stat-card .sub { font-size: 12px; color: var(--text-muted); margin-top: 5px; }
.stat-blue .value { color: var(--accent-blue); }
.stat-emerald .value { color: var(--accent-emerald); }
.stat-amber .value { color: var(--accent-amber); }
.stat-rose .value { color: var(--accent-rose); }
.stat-violet .value { color: var(--accent-violet); }

.card { background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
.card-header { padding: 18px 20px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.card-header h3 { font-size: 16px; font-weight: 600; }
.card-body { padding: 20px; }

.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; padding: 12px 16px; font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border); white-space: nowrap; user-select: none; }
th.sortable { cursor: pointer; }
th.sortable:hover { color: var(--text-secondary); }
td { padding: 12px 16px; font-size: 13px; border-bottom: 1px solid var(--border); color: var(--text-secondary); }
tr:hover td { background: #F8FAFC; }
.badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; }
.badge-active, .badge-paid { background: var(--accent-emerald-soft); color: var(--accent-emerald); }
.badge-pending { background: var(--accent-amber-soft); color: var(--accent-amber); }
.badge-overdue { background: var(--accent-rose-soft); color: var(--accent-rose); }
.badge-partial { background: var(--accent-blue-soft); color: var(--accent-blue); }
.badge-graduated { background: var(--accent-violet-soft); color: var(--accent-violet); }
.badge-graduation { background: var(--accent-amber-soft); color: var(--accent-amber); }
.badge-income { background: var(--accent-emerald-soft); color: var(--accent-emerald); }
.badge-expense { background: var(--accent-rose-soft); color: var(--accent-rose); }
.badge-distinction { background: linear-gradient(135deg,rgba(245,158,11,0.2),rgba(245,158,11,0.1)); color: #FBBF24; }
.badge-merit { background: var(--accent-blue-soft); color: var(--accent-blue); }
.badge-pass { background: var(--accent-emerald-soft); color: var(--accent-emerald); }
.badge-fail, .badge-inactive { background: var(--accent-rose-soft); color: var(--accent-rose); }

.btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 16px; border-radius: var(--radius-sm); font-size: 13px; font-weight: 600; font-family: var(--font-body); border: none; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.btn-primary { background: var(--accent-blue); color: #fff; }
.btn-primary:hover { background: #2563EB; transform: translateY(-1px); }
.btn-ghost { background: transparent; color: var(--text-secondary); border: 1px solid var(--border); }
.btn-ghost:hover { background: var(--bg-surface); color: var(--text-primary); }
.btn-sm { padding: 6px 10px; font-size: 12px; }
.btn-icon { padding: 8px; border-radius: var(--radius-sm); background: none; border: 1px solid var(--border); color: var(--text-secondary); cursor: pointer; display: inline-flex; align-items: center; transition: all 0.15s; }
.btn-icon:hover { background: var(--bg-surface); color: var(--text-primary); }

.toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
.search-box { display: flex; align-items: center; gap: 8px; background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0 12px; flex: 1; min-width: 200px; max-width: 360px; }
.search-box input { background: none; border: none; color: var(--text-primary); padding: 10px 0; font-size: 13px; width: 100%; font-family: var(--font-body); }
.search-box input:focus { outline: none; }
.search-box input::placeholder { color: var(--text-muted); }
.filter-select { background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 14px; color: var(--text-primary); font-size: 13px; font-family: var(--font-body); cursor: pointer; }
.filter-select:focus { outline: none; border-color: var(--accent-blue); }

.modal-overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.5); backdrop-filter: blur(8px); z-index: 1000; display: flex; align-items: flex-start; justify-content: center; padding: 60px 20px; overflow-y: auto; animation: fadeIn 0.15s; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.modal { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; width: 560px; max-width: 100%; box-shadow: var(--shadow); animation: slideUp 0.2s; }
@keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-bottom: 1px solid var(--border); }
.modal-header h3 { font-size: 18px; font-weight: 600; }
.modal-body { padding: 24px; }
.modal-footer { padding: 16px 24px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 10px; }
.page-panel { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; margin-top: 0; animation: fadeIn 0.15s; }
.page-panel-header { display: flex; align-items: center; gap: 12px; padding: 16px 24px; border-bottom: 1px solid var(--border); }
.page-panel-header h3 { font-size: 18px; font-weight: 600; margin: 0; flex: 1; }
.page-panel-body { padding: 24px; }
.page-panel-footer { padding: 16px 24px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 10px; background: var(--bg-card); border-radius: 0 0 16px 16px; }
.back-btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-surface); color: var(--text-secondary); font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.15s; font-family: var(--font-body); }
.back-btn:hover { background: var(--bg-card); color: var(--text-primary); border-color: var(--accent-blue); }

.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.form-grid .full { grid-column: 1 / -1; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-group label { font-size: 13px; color: var(--text-secondary); font-weight: 500; }
.form-group input, .form-group select, .form-group textarea { padding: 10px 14px; background: var(--bg-input); border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-primary); font-size: 14px; font-family: var(--font-body); transition: border-color 0.2s; }
.form-group input:focus, .form-group select:focus, .form-group textarea:focus { outline: none; border-color: var(--accent-blue); }
/* Date input dark theme fixes */
.form-group input[type="date"] { color-scheme: dark; -webkit-appearance: none; }
.form-group input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(1); cursor: pointer; }
input[type="date"] { color-scheme: dark; -webkit-appearance: none; }
input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(1); cursor: pointer; }
.form-group textarea { resize: vertical; min-height: 80px; }

.chart-bar-group { display: flex; align-items: flex-end; gap: 8px; height: 180px; padding: 0 8px; }
.chart-bar { flex: 1; border-radius: 6px 6px 0 0; min-width: 30px; position: relative; transition: all 0.3s; cursor: pointer; }
.chart-bar:hover { opacity: 0.85; }
.chart-bar .chart-label { position: absolute; bottom: -24px; left: 50%; transform: translateX(-50%); font-size: 11px; color: var(--text-muted); white-space: nowrap; }
.chart-bar .chart-value { position: absolute; top: -22px; left: 50%; transform: translateX(-50%); font-size: 11px; font-weight: 600; color: var(--text-secondary); white-space: nowrap; }

.empty-state { padding: 40px; text-align: center; color: var(--text-muted); font-size: 14px; }

/* ── File Upload ── */
.file-upload-zone {
  border: 2px dashed var(--border); border-radius: var(--radius); padding: 24px; text-align: center;
  cursor: pointer; transition: all 0.2s; background: var(--bg-input); position: relative;
}
.file-upload-zone:hover, .file-upload-zone.dragover { border-color: var(--accent-blue); background: var(--accent-blue-soft); }
.file-upload-zone input[type="file"] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.file-upload-zone .upload-icon { color: var(--text-muted); margin-bottom: 8px; }
.file-upload-zone .upload-text { font-size: 13px; color: var(--text-secondary); }
.file-upload-zone .upload-hint { font-size: 11px; color: var(--text-muted); margin-top: 4px; }
.file-list { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.file-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 14px;
  background: var(--bg-surface); border-radius: var(--radius-sm); border: 1px solid var(--border);
}
.file-item .file-icon { color: var(--accent-blue); flex-shrink: 0; }
.file-item .file-info { flex: 1; overflow: hidden; }
.file-item .file-name { font-size: 13px; color: var(--text-primary); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.file-item .file-size { font-size: 11px; color: var(--text-muted); }
.file-item .file-actions { display: flex; gap: 4px; flex-shrink: 0; }
.file-thumb { width: 40px; height: 40px; border-radius: 6px; object-fit: cover; flex-shrink: 0; border: 1px solid var(--border); }
.photo-preview { width: 80px; height: 80px; border-radius: var(--radius); object-fit: cover; border: 2px solid var(--border); }
.photo-placeholder {
  width: 80px; height: 80px; border-radius: var(--radius); background: var(--bg-surface); border: 2px dashed var(--border);
  display: flex; align-items: center; justify-content: center; color: var(--text-muted); cursor: pointer; position: relative; transition: all 0.2s;
}
.photo-placeholder:hover { border-color: var(--accent-blue); color: var(--accent-blue); }
.photo-placeholder input[type="file"] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.detail-item .dt { font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
.detail-item .dd { font-size: 14px; color: var(--text-primary); font-weight: 500; }
.divider { border: none; border-top: 1px solid var(--border); margin: 20px 0; }
.text-right { text-align: right; }
.text-sm { font-size: 13px; }
.flex-between { display: flex; justify-content: space-between; align-items: center; }

@media (max-width: 768px) {
  .sidebar { width: 220px; }
  .main-content { margin-left: 220px; padding: 20px 16px; }
  .form-grid { grid-template-columns: 1fr; }
  .stat-grid { grid-template-columns: 1fr 1fr; }
  .detail-grid { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .sidebar { display: none; }
  .main-content { margin-left: 0; }
}

/* ── Application Form Overlay ── */
.apply-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.75); backdrop-filter: blur(10px); z-index: 2000; display: flex; align-items: flex-start; justify-content: center; padding: 40px 16px 40px; overflow-y: auto; animation: fadeIn 0.2s; }
.apply-modal { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 18px; width: 100%; max-width: 660px; box-shadow: 0 30px 80px rgba(0,0,0,0.5); animation: slideUp 0.25s; overflow: hidden; }
.apply-modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-bottom: 1px solid #E2E8F0; background: #F8FAFC; }
.apply-modal-title { font-size: 18px; font-weight: 700; color: #1E293B; }
.apply-modal-sub { font-size: 12px; color: #64748B; margin-top: 2px; }
.apply-close-btn { background: none; border: none; color: #64748B; cursor: pointer; padding: 4px; border-radius: 6px; display: flex; align-items: center; transition: color 0.15s; }
.apply-close-btn:hover { color: #F1F5F9; }
.apply-steps-bar { display: flex; background: #F8FAFC; border-bottom: 1px solid #E2E8F0; }
.apply-step-item { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 12px 8px; font-size: 11px; font-weight: 600; color: #94A3B8; border-bottom: 2px solid transparent; text-transform: uppercase; letter-spacing: 0.4px; transition: all 0.2s; }
.apply-step-item.active { color: #3B82F6; border-bottom-color: #3B82F6; }
.apply-step-item.done { color: #10B981; border-bottom-color: #10B981; }
.apply-step-num { width: 20px; height: 20px; border-radius: 50%; background: rgba(100,116,139,0.2); display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; }
.apply-step-item.active .apply-step-num { background: rgba(59,130,246,0.2); color: #3B82F6; }
.apply-step-item.done .apply-step-num { background: rgba(16,185,129,0.2); color: #10B981; }
.apply-step-label { display: block; }
.apply-form-body { padding: 24px; }
.apply-section-heading { font-size: 14px; font-weight: 700; color: #1E293B; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 1px solid #E2E8F0; }
.apply-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
.apply-full { grid-column: 1 / -1; }
.apply-group { display: flex; flex-direction: column; gap: 5px; }
.apply-group label { font-size: 11px; font-weight: 600; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; }
.apply-group input, .apply-group select, .apply-group textarea { padding: 9px 12px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 7px; color: #1E293B; font-size: 13px; font-family: var(--font-body); transition: border-color 0.2s; }
.apply-group input:focus, .apply-group select:focus, .apply-group textarea:focus { outline: none; border-color: #3B82F6; box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
.apply-group input::placeholder, .apply-group textarea::placeholder { color: #CBD5E1; }
.apply-group select option { background: #FFFFFF; }
.apply-group input[type="date"] { color-scheme: light; }
.apply-group input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(0.6); }
.apply-group textarea { resize: vertical; min-height: 70px; }
.req-star { color: #F43F5E; margin-left: 2px; }
.apply-nav-row { display: flex; justify-content: space-between; align-items: center; margin-top: 20px; padding-top: 18px; border-top: 1px solid #E2E8F0; }
.apply-btn-next { display: inline-flex; align-items: center; gap: 6px; padding: 10px 22px; background: #3B82F6; color: #fff; border: none; border-radius: 8px; font-size: 13px; font-weight: 700; cursor: pointer; transition: all 0.15s; font-family: var(--font-body); }
.apply-btn-next:hover { background: #2563EB; transform: translateY(-1px); }
.apply-btn-back { padding: 10px 16px; background: transparent; color: #64748B; border: 1px solid #E2E8F0; border-radius: 8px; font-size: 13px; font-weight: 500; cursor: pointer; font-family: var(--font-body); transition: all 0.15s; }
.apply-btn-back:hover { background: rgba(30,41,59,0.8); color: #F1F5F9; }
.apply-btn-submit { display: inline-flex; align-items: center; gap: 6px; padding: 10px 22px; background: linear-gradient(135deg,#10B981,#059669); color: #fff; border: none; border-radius: 8px; font-size: 13px; font-weight: 700; cursor: pointer; font-family: var(--font-body); transition: all 0.15s; }
.apply-btn-submit:hover { transform: translateY(-1px); box-shadow: 0 4px 15px rgba(16,185,129,0.3); }
.apply-btn-submit:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
.apply-prog-card { border: 1px solid #E2E8F0; border-radius: 9px; padding: 12px 14px; cursor: pointer; display: flex; align-items: center; gap: 10px; background: #F8FAFC; transition: all 0.15s; }
.apply-prog-card:hover { border-color: #93C5FD; background: #EFF6FF; }
.apply-prog-card.selected { border-color: #3B82F6; background: rgba(59,130,246,0.1); }
.apply-prog-radio { width: 16px; height: 16px; border-radius: 50%; border: 2px solid #CBD5E1; flex-shrink: 0; display: flex; align-items: center; justify-content: center; transition: all 0.15s; }
.apply-prog-card.selected .apply-prog-radio { border-color: #3B82F6; background: #3B82F6; }
.apply-prog-card.selected .apply-prog-radio::after { content: ''; width: 5px; height: 5px; background: #fff; border-radius: 50%; }
.apply-prog-name { font-size: 13px; font-weight: 600; color: #475569; }
.apply-prog-card.selected .apply-prog-name { color: #1E40AF; }
.apply-prog-sub { font-size: 11px; color: #94A3B8; margin-top: 2px; }
.apply-ab-tag { font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 8px; background: rgba(59,130,246,0.15); color: #3B82F6; flex-shrink: 0; }
.apply-ab-header { display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; margin-bottom: 14px; }
.apply-ab-logo { width: 28px; height: 28px; border-radius: 6px; background: linear-gradient(135deg,#3B82F6,#6366F1); flex-shrink: 0; }
.apply-doc-slot { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 8px; border: 1px solid; transition: all 0.15s; }
.apply-doc-slot.required { border-color: #BFDBFE; background: #EFF6FF; }
.apply-doc-slot.optional { border-color: #E2E8F0; background: #F8FAFC; }
.apply-doc-slot.done { border-color: #A7F3D0; background: #F0FDF4; }
.apply-doc-icon { width: 28px; height: 32px; border-radius: 4px; background: #DBEAFE; display: flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; color: #3B82F6; }
.apply-doc-icon.green { background: rgba(16,185,129,0.15); color: #10B981; }
.apply-doc-tag { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 6px; flex-shrink: 0; }
.apply-doc-tag.req { background: rgba(244,63,94,0.12); color: #F43F5E; }
.apply-doc-tag.opt { background: rgba(100,116,139,0.12); color: #64748B; }
.apply-doc-tag.done { background: rgba(16,185,129,0.12); color: #10B981; }
.apply-upload-btn { font-size: 11px; font-weight: 600; color: #3B82F6; border: 1px solid rgba(59,130,246,0.3); padding: 4px 10px; border-radius: 5px; flex-shrink: 0; user-select: none; transition: all 0.15s; }
.apply-upload-btn:hover { background: rgba(59,130,246,0.1); }
.apply-review-block { margin-bottom: 16px; }
.apply-review-title { font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; }
.apply-review-row { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px solid #F1F5F9; }
.apply-rev-label { font-size: 13px; color: #64748B; }
.apply-rev-value { font-size: 13px; color: #1E293B; font-weight: 500; text-align: right; max-width: 60%; }
.apply-success-wrap { padding: 48px 32px; text-align: center; }
.apply-success-icon { width: 72px; height: 72px; border-radius: 50%; background: rgba(16,185,129,0.12); border: 2px solid rgba(16,185,129,0.4); display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; animation: scaleIn 0.4s cubic-bezier(0.175,0.885,0.32,1.275); }
@keyframes scaleIn { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.apply-success-title { font-size: 26px; font-weight: 700; color: #1E293B; margin-bottom: 10px; }
.apply-success-sub { font-size: 14px; color: #64748B; line-height: 1.7; max-width: 440px; margin: 0 auto 4px; }
.apply-ref-box { display: inline-block; margin: 16px auto; padding: 10px 28px; background: rgba(59,130,246,0.1); border: 1px solid rgba(59,130,246,0.3); border-radius: 10px; font-size: 22px; font-weight: 800; color: #3B82F6; letter-spacing: 3px; font-family: var(--font-display); }
@media (max-width: 600px) {
  .apply-grid { grid-template-columns: 1fr; }
  .apply-form-body { padding: 16px; }
  .apply-step-label { display: none; }
}
`;

/* ─────────────────────── UTILITIES ─────────────────────── */
// Badge — imported from separate file
// formatCurrency — imported from separate file
// genId imported from ./utils.js

/* Password hashing via Web Crypto API (SHA-256) */
const hashPassword = async (password) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
};


/* Fetch client's public IP */
const fetchClientIP = async () => {
  try {
    const r = await fetch("https://api.ipify.org?format=json");
    const j = await r.json();
    return j.ip || "unknown";
  } catch { return "unknown"; }
};

const SUPERADMIN_EMAILS = ["alex@advex.ac.th","tommy@advex.ac.th","technology@campus.advex.ac.th","willy@advex.ac.th"];
const ALLOWED_DOMAINS = ["advex.ac.th","campus.advex.ac.th","advex.com.hk","lms.advex.ac.th","geomatika.edu.my"];

const Modal = ({ title, onClose, children, footer }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal" onClick={e => e.stopPropagation()}>
      <div className="modal-header"><h3>{title}</h3><button className="btn-icon" onClick={onClose}><Icon name="x" size={18} /></button></div>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </div>
  </div>

);

// PagePanel — imported from separate file

/* ── File helpers ── */
const formatFileSize = (bytes) => {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
};
const isImageType = (type) => type && type.startsWith("image/");

// FileUpload — imported from separate file

// PhotoUpload — imported from separate file

/* ─────────────────────── ERROR BOUNDARY ─────────────────────── */
// ErrorBoundary — extracted to ./ErrorBoundary.jsx

/* ─────────────────────── LOGIN ─────────────────────── */
// LoginPage — extracted to ./LoginPage.jsx

/* ─────────────────────── DASHBOARD ─────────────────────── */
// Dashboard — imported from separate file

/* ─────────────────────── STUDENT PROFILE PDF ─────────────────────── */
// generateStudentProfilePDF — imported from separate file

/* ─────────────────────── TRANSCRIPT GENERATOR ─────────────────────── */

// Reports — extracted to ReportsModule.jsx


/* ─────────────────────── FEE REPORT BY STUDENT ─────────────────────── */
// FeeReport — imported from separate file
// FeesModule — imported from separate file

/* ─────────────────────── FINANCE ─────────────────────── */
const COA_TYPES = ["Asset", "Liability", "Equity", "Revenue", "Expense"];

// FinanceModule — imported from separate file

/* ─────────────────────── PARTNER PORTAL (agency role users) ─────────────────────── */
// AgencyPortalUser — imported from separate file

/* ─────────────────────── APPROVAL QUEUE (admin only) ─────────────────────── */
// ApprovalQueue — extracted to ./ApprovalQueue.jsx

/* ─────────────────────── PARTNER PORTAL (Partnership Staff wrapper — act on behalf) ─────────────────────── */
// AgencyPortalWithBehalf — imported from separate file

/* ─────────────────────── PARTNER PORTAL (admin view of all agencies) ─────────────────────── */
/* ─────────────────────── STUDENT PAYMENT PDF ─────────────────────── */
// printStudentPaymentPDF — imported from separate file
/* ─────────────────────── STUDENT PAYMENT REPORT PAGE ─────────────────────── */
// StudentPaymentReport — imported from separate file

// printPaymentSchedulePDF — imported from separate file

// AgencyPortal — imported from separate file


/* ─────────────────────── PROGRAMS MODULE (merged Award Bodies + Programs) ─────────────────────── */
const UNIT_TYPES = ["Core Unit", "Elective Unit", "Elective Unit 1", "Elective Unit 2"];

// ManageUnitsModal — imported from separate file


// ProgramsModule — imported from separate file

/* ─────────────────────── ACTIVITY LOG ─────────────────────── */
// ActivityLog + printActivityLogPDF — extracted to ./ActivityLog.jsx

/* ─────────────────────── USER MANAGEMENT ─────────────────────── */
// UsersModule — imported from separate file


/* ─────────────────────── STUDENT APPLICATION FORM (PUBLIC — no login) ─────────────────────── */
const APPLY_INTAKES = ["2025-Sep", "2026-Jan", "2026-May", "2026-Sep", "2027-Jan"];

/* ─────────────────────── APPLY FIELD (top-level to prevent focus loss) ─────────────────────── */
const ApplyField = ({ label, req, error, children }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 14 }}>
    <label style={{ fontSize: 12, fontWeight: 600, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
      {label}{req && <span style={{ color: "#F43F5E" }}> *</span>}
    </label>
    {children}
    {error && <span style={{ fontSize: 11, color: "#F43F5E" }}>{error}</span>}
  </div>
);

const applyInputStyle = {
  padding: "11px 14px", background: "#fff", border: "1.5px solid #E2E8F0",
  borderRadius: 8, color: "#1E293B", fontSize: 14, fontFamily: "Arial, Helvetica, sans-serif",
  width: "100%", boxSizing: "border-box", outline: "none", transition: "border-color 0.15s",
};
const applyOnFocus = e => { e.target.style.borderColor = "#3B82F6"; };
const applyOnBlur  = e => { e.target.style.borderColor = "#E2E8F0"; };

// ── Predefined document list for program configuration ──
// PREDEFINED_DOCS — imported from separate file

// ApplicationsModule imported from ./ApplicationsModule.jsx

/* ─────────────────────── CHANGE PASSWORD MODAL ─────────────────────── */
// ChangePasswordModal — extracted to ./ChangePasswordModal.jsx


/* ─────────────────────── EMAIL HELPER ─────────────────────── */
const sendEmail = async (type, application, data, extra = {}) => {
  try {
    // Build recipient lists
    const toAlways = ["admission@advex.ac.th"];

    // Find partner email from agencies matching application's agencyName
    const partnerAgency = application.agencyName
      ? data.agencies?.find(a => a.name.toLowerCase().includes(application.agencyName.toLowerCase()))
      : null;
    const partnerEmails = partnerAgency?.email ? [partnerAgency.email] : [];

    // Sub-partner emails (agencies whose parentId = partnerAgency)
    const subEmails = partnerAgency
      ? (data.agencies||[]).filter(a=>a.parentId===partnerAgency.id&&a.email).map(a=>a.email)
      : [];

    // Partnership staff assigned to this partner
    const staffEmails = (data.users||[])
      .filter(u => {
        if (u.role !== "partnershipStaff") return false;
        if (!partnerAgency) return false;
        const assigned = u.assignedAgencyIds || [];
        if (assigned.length === 0) return true; // unfiltered = sees all
        return assigned.includes(partnerAgency.id);
      })
      .map(u => u.email)
      .filter(Boolean);

    // Include applicant's own email if available
    const applicantEmail = application.email ? [application.email] : [];

    const recipients = [...new Set([...toAlways, ...applicantEmail, ...staffEmails, ...partnerEmails, ...subEmails])];

    // Build missing & received docs list from award body
    const awardBody = data.awardBodies?.find(a => a.id === application.awardBodyId);
    const appProgram = data.programs?.find(p => p.id === application.programId); const requiredDocs = (appProgram?.requiredDocs?.length > 0 ? appProgram.requiredDocs : awardBody?.requiredDocs) || [];
    const uploadedDocIds = Object.keys(application.docs || {});
    const missingDocs = requiredDocs
      .filter(d => !uploadedDocIds.includes(d.id))
      .map(d => d.label);
    const receivedDocs = requiredDocs
      .filter(d => uploadedDocIds.includes(d.id))
      .map(d => d.label);

    if (type === "new_application") {
      // Internal notification → staff + agents only (no student)
      const internalRecipients = [...new Set([...toAlways, ...staffEmails, ...partnerEmails, ...subEmails])];
      if (internalRecipients.length > 0) {
        await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, application, recipients: internalRecipients, staffEmails, partnerEmails, missingDocs, receivedDocs, reviewNote: "" }),
        });
      }
      // Student confirmation → applicant only
      if (application.email) {
        const isViaAgent = !!application.agencyName;
        await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: isViaAgent ? "application_confirmation_agent" : "application_confirmation",
            application,
            recipients: [application.email],
            staffEmails: [], partnerEmails: partnerEmails,
            missingDocs, receivedDocs, reviewNote: "",
            agencyInfo: isViaAgent && partnerAgency ? {
              name: partnerAgency.name || "",
              contact: partnerAgency.contact || "",
              email: partnerAgency.email || "",
              phone: partnerAgency.phone || "",
            } : null,
          }),
        });
      }
    } else {
      // All other types → everyone including student
      await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, application, recipients, staffEmails, partnerEmails, missingDocs, receivedDocs, reviewNote: extra.reviewNote || "" }),
      });
    }
  } catch (e) {
    console.warn("Email send failed (non-fatal):", e.message);
  }
};

/* ─────────────────────── BILLING ENTITIES MODULE ─────────────────────── */
// BillingEntitiesModule — extracted to ./BillingEntitiesModule.jsx

/* ─────────────────────── STUDENT RECORDS (Students + Applications) ─────────────────────── */
const StudentRecordsModule = ({ data, setData, onLog, onEmail, user, initialTab }) => {
  const newAppsCount = (data.applications||[]).filter(a=>a.status==="new").length;
  const pendingCount = (data.approvalQueue||[]).filter(q=>q.status==="pending").length;
  const [tab, setTab] = useState(initialTab || "students");
  return (
    <div>
      <div className="page-header"><h1>Students Management</h1><p>Manage students, applications, approvals, results and grade sync</p></div>
      <div className="toolbar" style={{marginBottom:20}}>
        <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
          <button className={`btn btn-sm ${tab==="students"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("students")}>👤 Students</button>
          <button className={`btn btn-sm ${tab==="applications"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("applications")}>
            📝 Applications{newAppsCount>0&&<span style={{marginLeft:4,background:"var(--accent-rose)",color:"#fff",borderRadius:10,fontSize:10,padding:"1px 6px",fontWeight:700}}>{newAppsCount}</span>}
          </button>
          <button className={`btn btn-sm ${tab==="approvalQueue"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("approvalQueue")}>
            ✅ Approval Queue{pendingCount>0&&<span style={{marginLeft:4,background:"var(--accent-amber)",color:"#fff",borderRadius:10,fontSize:10,padding:"1px 6px",fontWeight:700}}>{pendingCount}</span>}
          </button>
          <button className={`btn btn-sm ${tab==="results"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("results")}>📊 Student Results</button>
          <button className={`btn btn-sm ${tab==="moodleSync"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("moodleSync")}>🔄 Moodle Sync</button>
        </div>
      </div>
      {tab==="students"&&<StudentsModule data={data} setData={setData} onLog={onLog} embedded />}
      {tab==="applications"&&<ApplicationsModule data={data} setData={setData} onEmail={onEmail} onLog={onLog} embedded />}
      {tab==="approvalQueue"&&<ApprovalQueue data={data} setData={setData} onLog={onLog} embedded />}
      {tab==="results"&&<ProgramsModule data={data} setData={setData} user={user||{role:"admin"}} showResults />}
      {tab==="moodleSync"&&<MoodleSyncModule data={data} setData={setData} embedded />}
    </div>
  );
};

/* ─────────────────────── FINANCE & ACCOUNTING (Finance + Fee Management) ─────────────────────── */
// FinanceAccountingModule — imported from separate file

/* ─────────────────────── PROGRAM MANAGEMENT (Programs + Moodle Sync) ─────────────────────── */
const ProgramManagementModule = ({ data, setData, user, effectiveUser, initialTab }) => {
  return (
    <div>
      <ProgramsModule data={data} setData={setData} user={user} effectiveUser={effectiveUser} />
    </div>
  );
};

/* ─────────────────────── SYSTEM MANAGEMENT ─────────────────────── */
const SystemManagementModule = ({ data, setData, saveToDrive, user, effectiveUser, onLog, initialTab }) => {
  const [tab, setTab] = useState(initialTab || "users");
  const [restoreFile, setRestoreFile] = useState(null);
  const [restorePreview, setRestorePreview] = useState(null);
  const [restoreError, setRestoreError] = useState("");
  const [restoreDone, setRestoreDone] = useState(false);
  const [restoreConfirm, setRestoreConfirm] = useState("");

  const isAdmin = effectiveUser?.role === "admin" || SUPERADMIN_EMAILS.includes(user?.email);

  const tabs = [
    { key: "users", label: "👥 Users" },
    ...(isAdmin ? [{ key: "activityLog", label: "📋 Activity Log" }] : []),
    { key: "billingEntities", label: "🏦 Billing Entities" },
    ...(isAdmin ? [{ key: "dataManagement", label: "💾 Data Management" }] : []),
  ];

  const handleRestoreFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setRestoreError(""); setRestorePreview(null); setRestoreConfirm("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        // Validate it looks like an ADVEX backup
        if (!parsed.students && !parsed.programs && !parsed.fees) {
          setRestoreError("❌ Invalid backup file — doesn't appear to be an ADVEX SMS backup");
          return;
        }
        setRestoreFile(file);
        setRestorePreview({
          students: (parsed.students||[]).length,
          programs: (parsed.programs||[]).length,
          fees: (parsed.fees||[]).length,
          applications: (parsed.applications||[]).length,
          agencies: (parsed.agencies||[]).length,
          transactions: (parsed.transactions||[]).length,
          journalEntries: (parsed.journalEntries||[]).length,
          closedPeriods: (parsed.closedPeriods||[]).length,
          users: (parsed.users||[]).length,
          raw: parsed,
        });
      } catch {
        setRestoreError("❌ Invalid JSON file — please select a valid backup file");
      }
    };
    reader.readAsText(file);
  };

  const doRestore = async () => {
    if (restoreConfirm !== "RESTORE" || !restorePreview) return;
    setData(restorePreview.raw);
    try { await Netlify.writeData(restorePreview.raw); } catch {}
    if (onLog) onLog("Data Restore", `Restored backup: ${restoreFile?.name}`);
    setRestoreDone(true);
    setRestoreConfirm("");
    setTimeout(() => { setRestoreDone(false); setRestorePreview(null); setRestoreFile(null); }, 3000);
  };

  return (
    <div>
      <div className="page-header">
        <h1>System Management</h1>
        <p>Manage users, activity logs, billing entities, and data backups</p>
      </div>
      <div className="toolbar" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {tabs.map(t => (
            <button key={t.key} className={`btn btn-sm ${tab === t.key ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
      </div>
      {tab === "users" && <UsersModule data={data} setData={setData} onLog={onLog} embedded />}
      {tab === "activityLog" && isAdmin && <ActivityLog data={data} setData={setData} saveToDrive={saveToDrive} embedded />}
      {tab === "billingEntities" && <BillingEntitiesModule data={data} setData={setData} onLog={onLog} />}
      {tab === "dataManagement" && isAdmin && (
        <div style={{maxWidth:600}}>
          {/* Backup */}
          <div className="card" style={{marginBottom:20}}>
            <div className="card-header"><h3>📥 Download Backup</h3></div>
            <div className="card-body">
              <p style={{fontSize:13,color:"var(--text-secondary)",marginBottom:16}}>Download a complete snapshot of all your data as a JSON file. Store it securely — use it to restore if anything goes wrong.</p>
              <button className="btn btn-primary" style={{gap:8}} onClick={()=>Netlify.downloadBackup()}>
                <Icon name="download" size={16}/>Download Full Backup
              </button>
              <div style={{fontSize:11,color:"var(--text-muted)",marginTop:10}}>Includes: students, programs, fees, applications, partners, users, finance, settings</div>
            </div>
          </div>

          {/* Restore */}
          <div className="card">
            <div className="card-header"><h3>📤 Restore from Backup</h3></div>
            <div className="card-body">
              <div style={{background:"rgba(244,63,94,0.07)",border:"1px solid rgba(244,63,94,0.2)",borderRadius:8,padding:"12px 14px",marginBottom:16}}>
                <div style={{fontSize:13,fontWeight:700,color:"var(--accent-rose)",marginBottom:4}}>⚠️ Restore will overwrite ALL current data</div>
                <div style={{fontSize:12,color:"var(--text-secondary)"}}>All existing data will be replaced with the backup file contents. Download a current backup first.</div>
              </div>

              {/* File picker */}
              <label style={{display:"block",marginBottom:16}}>
                <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8}}>Select Backup File (.json)</div>
                <input type="file" accept=".json" onChange={handleRestoreFile}
                  style={{fontSize:13,color:"var(--text-primary)"}}/>
              </label>

              {restoreError && (
                <div style={{background:"rgba(244,63,94,0.1)",border:"1px solid rgba(244,63,94,0.3)",borderRadius:8,padding:"10px 14px",marginBottom:16,fontSize:13,color:"var(--accent-rose)"}}>{restoreError}</div>
              )}

              {restorePreview && !restoreDone && (
                <>
                  {/* Preview */}
                  <div style={{background:"rgba(59,130,246,0.07)",border:"1px solid rgba(59,130,246,0.2)",borderRadius:8,padding:"14px 16px",marginBottom:16}}>
                    <div style={{fontSize:13,fontWeight:700,color:"var(--accent-blue)",marginBottom:10}}>📋 Backup Contents — {restoreFile?.name}</div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
                      {[
                        ["👤 Students", restorePreview.students],
                        ["🎓 Programs", restorePreview.programs],
                        ["💵 Fee Records", restorePreview.fees],
                        ["📝 Applications", restorePreview.applications],
                        ["🤝 Partners", restorePreview.agencies],
                        ["💳 Transactions", restorePreview.transactions],
                        ["📒 Journal Entries", restorePreview.journalEntries],
                        ["👥 Users", restorePreview.users],
                      ].map(([label, count]) => (
                        <div key={label} style={{textAlign:"center",padding:"8px",background:"var(--bg-surface)",borderRadius:6}}>
                          <div style={{fontSize:11,color:"var(--text-muted)"}}>{label}</div>
                          <div style={{fontSize:18,fontWeight:700,color:"var(--accent-blue)"}}>{count}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Confirm */}
                  <div className="form-group">
                    <label style={{fontWeight:600,color:"var(--text-primary)"}}>
                      Type <span style={{fontFamily:"monospace",background:"var(--bg-surface)",padding:"2px 8px",borderRadius:4,color:"var(--accent-rose)"}}>RESTORE</span> to confirm
                    </label>
                    <input
                      value={restoreConfirm}
                      onChange={e=>setRestoreConfirm(e.target.value)}
                      placeholder="Type RESTORE here..."
                      style={{fontFamily:"monospace",fontSize:14,letterSpacing:2}}
                    />
                    <button
                      className="btn"
                      style={{marginTop:12,width:"100%",padding:"12px",background:restoreConfirm==="RESTORE"?"var(--accent-blue)":"var(--bg-surface)",color:restoreConfirm==="RESTORE"?"#fff":"var(--text-muted)",border:"none",fontSize:14,fontWeight:600,borderRadius:8,cursor:restoreConfirm==="RESTORE"?"pointer":"default",transition:"all 0.2s"}}
                      onClick={doRestore}
                      disabled={restoreConfirm !== "RESTORE"}
                    >
                      📤 Restore This Backup
                    </button>
                  </div>
                </>
              )}

              {restoreDone && (
                <div style={{textAlign:"center",padding:"24px 0"}}>
                  <div style={{fontSize:40,marginBottom:8}}>✅</div>
                  <div style={{fontWeight:700,color:"var(--accent-emerald)"}}>Data Restored Successfully</div>
                  <div style={{fontSize:13,color:"var(--text-muted)",marginTop:4}}>All data has been replaced with the backup</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────── MAIN APP ─────────────────────── */
export default function App() {
  const [data, setData] = useState(defaultData);
  const [user, setUser] = useState(null); // { email, name, picture, role, ... }
  const [page, setPage] = useState("dashboard");
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState("idle"); // idle | syncing | synced | error
  const [previewRole, setPreviewRole] = useState(null); // admin role-preview
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [cardSize, setCardSize] = useState(() => Number(localStorage.getItem("cardSize") || 240));
  const [partnerPortalMode, setPartnerPortalMode] = useState(null); // { agencyId } — standalone URL mode
  const [publicFormMode, setPublicFormMode] = useState(null); // form ID — standalone public form mode
  const [paymentPortalMode, setPaymentPortalMode] = useState(false);
  const [lineLinkMode, setLineLinkMode] = useState(null); // ?pay=1 — standalone payment portal
  const saveRef = useRef(null);

  // Initialize Google Auth
  useEffect(() => {
    Auth.initGoogleAuth().then(() => setAuthReady(true));
    // Detect ?partner=AGY-xxx URL param — standalone partner portal mode (no login)
    const params = new URLSearchParams(window.location.search);
    const pid = params.get("partner");
    if (pid) setPartnerPortalMode({ agencyId: pid });
    const formParam = params.get("form");
    if (formParam) setPublicFormMode(formParam);
    if (params.get("pay") === "1") setPaymentPortalMode(true);
    const lineLink = params.get("line-link");
    if (lineLink) setLineLinkMode(lineLink);
    // Pre-load Blobs data so the public Application Form shows current programs/award bodies
    // Also migrate frameworks if missing from stored data
    const DEFAULT_FW = [
      { id: "FW-001", name: "SCQF", fullName: "Scottish Credit and Qualifications Framework", defaultLevel: "7", defaultCredit: "15" },
      { id: "FW-002", name: "AQRF", fullName: "ASEAN Qualifications Reference Framework", defaultLevel: "5", defaultCredit: "10" },
    ];
    Netlify.readData().then(stored => {
      if (stored) {
        let migrated = (!stored.frameworks || stored.frameworks.length === 0)
          ? { ...stored, frameworks: DEFAULT_FW }
          : stored;
        // Phase 2: migrate old transactions → journal entries (one-time)
        const jeBefore = (migrated.journalEntries || []).length;
        migrated = migrateTransactionsToJournalEntries(migrated);
        const jeAfter = (migrated.journalEntries || []).length;

        // Auto-add missing COA accounts (non-destructive — only adds codes that don't exist)
        const REQUIRED_COA = [
          { code: "1000", name: "Cash & Bank", type: "Asset", subtype: "Current", entity: "all", system: true, description: "Cash and bank account balances" },
          { code: "1100", name: "Accounts Receivable — Student Fees", type: "Asset", subtype: "Current", entity: "all", system: true, description: "Outstanding student fee balances" },
          { code: "1200", name: "Prepaid Expenses", type: "Asset", subtype: "Current", entity: "all", system: false, description: "Expenses paid in advance" },
          { code: "2000", name: "Accounts Payable", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Amounts owed to suppliers and vendors" },
          { code: "2100", name: "Deferred Revenue (Advance Fees)", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Fees received but not yet recognized" },
          { code: "2200", name: "Agency Commission Payable", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Commission owed to agencies" },
          { code: "3000", name: "Owner's Equity / Capital", type: "Equity", subtype: "Capital", entity: "all", system: true, description: "Owner's invested capital" },
          { code: "3100", name: "Retained Earnings", type: "Equity", subtype: "Retained", entity: "all", system: true, description: "Accumulated net income" },
          { code: "4000", name: "Tuition Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: true, description: "Revenue from tuition fees" },
          { code: "4100", name: "Registration & Application Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: false, description: "Registration and application fees" },
          { code: "4200", name: "Material & Resource Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: false, description: "Course materials revenue" },
          { code: "4900", name: "Other Income", type: "Revenue", subtype: "Non-operating", entity: "all", system: false, description: "Miscellaneous income" },
          { code: "5050", name: "Course Instructor Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Payments to external/part-time instructors" },
          { code: "5300", name: "Award Body Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Fees paid to award bodies" },
          { code: "5310", name: "Qualification Fee (Award Body)", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Qualification registration/certification fees paid to award bodies" },
          { code: "5350", name: "Assessor & Verifier Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Payments to assessors and verifiers" },
          { code: "5400", name: "Agency Commission Expense", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: true, description: "Commission paid to agencies" },
          { code: "5450", name: "Internal Staff Commission", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Commission/bonus for internal staff" },
          { code: "5500", name: "Marketing & Advertising", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Advertising and promotional costs" },
        ];
        const existingCodes = new Set((migrated.chartOfAccounts || []).map(a => a.code));
        const coaToAdd = REQUIRED_COA.filter(a => !existingCodes.has(a.code)).map(a => ({ ...a, id: genId("COA"), status: "Active" }));
        if (coaToAdd.length > 0) {
          migrated = { ...migrated, chartOfAccounts: [...(migrated.chartOfAccounts || []), ...coaToAdd] };
          console.log(`[COA migration] Added ${coaToAdd.length} missing accounts:`, coaToAdd.map(a => a.code + " " + a.name));
        }

        setData(migrated);
        if (!stored.frameworks || stored.frameworks.length === 0 || jeAfter > jeBefore || coaToAdd.length > 0) Netlify.writeData(migrated).catch(()=>{});
      }
    }).catch(() => {});
  }, []);

  // Auto-mark overdue fees: Pending fees past due date -> Overdue
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const fees = data.fees || [];
    const toUpdate = fees.filter(f => f.status === "Pending" && f.dueDate && f.dueDate < today);
    if (toUpdate.length > 0) {
      setData(d => ({
        ...d,
        fees: (d.fees || []).map(f =>
          f.status === "Pending" && f.dueDate && f.dueDate < today
            ? { ...f, status: "Overdue" }
            : f
        ),
      }));
    }
  }, [data.fees]);

  // Debounced save to Drive
  const saveToDrive = useCallback(async (newData) => {
    setSyncStatus("syncing");
    try {
      await Netlify.writeData(newData);
      setSyncStatus("synced");
    } catch (e) {
      console.error("Save failed:", e);
      setSyncStatus("error");
    }
  }, []);

  // Wrap setData to also trigger Drive save
  const updateData = useCallback((updater, logAction = "", logDetail = "") => {
    setData(prev => {
      const newData = typeof updater === "function" ? updater(prev) : updater;
      // Add activity log entry if action provided
      if (logAction) {
        const currentUser = prev._currentUser || {};
        const entry = { timestamp: new Date().toISOString(), user: currentUser.email||"system", role: currentUser.role||"", type: "data_change", action: logAction, detail: logDetail, ip: "client" };
        newData.activityLog = [...(newData.activityLog||[]), entry];
      }
      // Debounce saves to Drive (1.5s after last change)
      if (saveRef.current) clearTimeout(saveRef.current);
      saveRef.current = setTimeout(() => saveToDrive(newData), 1500);
      return newData;
    });
  }, [saveToDrive]);

  // Activity log helper
  const LOG_MAX = 2000;
  const addLog = useCallback((userEmail, userRole, type, action, detail = "") => {
    const entry = {
      timestamp: new Date().toISOString(),
      user: userEmail,
      role: userRole,
      type,
      action,
      detail,
      ip: "client",
    };
    setData(prev => {
      const trimmed = [...(prev.activityLog||[]), entry].slice(-LOG_MAX);
      const newData = { ...prev, activityLog: trimmed };
      if (saveRef.current) clearTimeout(saveRef.current);
      saveRef.current = setTimeout(() => saveToDrive(newData), 1500);
      return newData;
    });
  }, [saveToDrive]);

  const startPages = { admin:"dashboard", adminStaff:"dashboard", academicStaff:"students", admissionStaff:"students", accountantStaff:"fees", agency:"agencyPortal", partnershipStaff:"agency", awardBody:"programs" };

  // Handle Google Sign-In
  const handleLogin = async (token, googleUser) => {
    setLoading(true);
    try {
      Auth.setToken(token);

      const stored = await Netlify.readData();
      let appData;
      if (stored) {
        appData = stored;
      } else {
        const defaults = defaultData();
        await Netlify.writeData(defaults);
        appData = defaults;
      }

      setData(appData);

      const loginDomain = googleUser.email.split("@")[1];
      if (!ALLOWED_DOMAINS.includes(loginDomain)) {
        throw new Error("Your domain (@" + loginDomain + ") is not authorized. Use a staff email.");
      }

      let userRecord = appData.users?.find(u => u.email === googleUser.email);

      if (!userRecord) {
        userRecord = {
          id: genId("USR"),
          email: googleUser.email,
          role: "pending",
          name: googleUser.name,
          domain: loginDomain,
          requestedAt: new Date().toISOString().slice(0, 10),
        };
        appData.users = [...(appData.users || []), userRecord];
        try { await Netlify.writeData(appData); } catch {}
        setData({ ...appData });
      }
      
      setUser({
        email: googleUser.email,
        name: googleUser.name,
        picture: googleUser.picture,
        role: userRecord.role,
        roles: userRecord.roles || [userRecord.role],
        agencyId: userRecord.agencyId,
        awardBodyId: userRecord.awardBodyId,
        assignedAgencyIds: userRecord.assignedAgencyIds || [],
      });

      const role = userRecord.role;
      setPage(startPages[role] || "dashboard");
      setSyncStatus("synced");

      // Activity log — login (fetch real IP)
      const clientIP = await fetchClientIP();
      const loginEntry = { timestamp: new Date().toISOString(), user: googleUser.email, role: userRecord.role, type: "login", action: "Signed in via Google", detail: googleUser.name, ip: clientIP };
      const loggedData = { ...appData, activityLog: [...(appData.activityLog||[]), loginEntry].slice(-2000) };
      setData(loggedData);
      try { await Netlify.writeData(loggedData); } catch {}
    } catch (e) {
      console.error("Login error:", e);
      alert("Login failed: " + e.message);
    }
    setLoading(false);
  };

  // Email + Password login — any staff user with a password
  const handlePasswordLogin = async (email, password) => {
    setLoading(true);
    try {
      const stored = await Netlify.readData();
      let appData = stored || defaultData();
      if (!stored) await Netlify.writeData(appData);


      const userRecord = appData.users?.find(u => u.email?.toLowerCase() === email.toLowerCase());
      if (!userRecord) throw new Error("No account found for " + email);
      if (!userRecord.passwordHash) throw new Error("No password set. Contact an admin.");

      const inputHash = await hashPassword(password);
      if (inputHash !== userRecord.passwordHash) throw new Error("Incorrect password");

      const clientIP2 = await fetchClientIP();
      const loginEntry2 = { timestamp: new Date().toISOString(), user: userRecord.email, role: userRecord.role, type: "login", action: "Signed in via password", detail: userRecord.name||"", ip: clientIP2 };
      const loggedData2 = { ...appData, activityLog: [...(appData.activityLog||[]), loginEntry2].slice(-2000) };
      setData(loggedData2);
      setUser({
        email: userRecord.email,
        name: userRecord.name || email.split("@")[0],
        picture: null,
        role: userRecord.role,
        roles: userRecord.roles || [userRecord.role],
        assignedAgencyIds: userRecord.assignedAgencyIds || [],
      });
      setPage(startPages[userRecord.role] || "dashboard");
      setSyncStatus("synced");
      try { await Netlify.writeData(loggedData2); } catch {}

    } catch (e) {
      setLoading(false);
      throw e;
    }
    setLoading(false);
  }
  const logout = () => {
    if (user) addLog(user.email, user.role, "logout", "Signed out", "");
    Auth.signOut();
    setUser(null);
    setPage("dashboard");
    setShowChangePassword(false);
    setSyncStatus("idle");
  };

  // ── Standalone Partner Portal ── (?partner=AGY-xxx in URL, no login needed) ──
  if (partnerPortalMode) {
    const pAgency = data.agencies.find(a => a.id === partnerPortalMode.agencyId);
    if (!pAgency) return (
      <>
        <style>{CSS}</style>
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",gap:16,color:"var(--text-muted)"}}>
          <img src={LOGO_BLUE} alt="ADVEX" style={{width:140}} />
          <p style={{fontSize:15}}>{data.agencies.length === 0 ? "Loading partner portal…" : "Partner not found. Please check the link."}</p>
        </div>
      </>
    );
    const portalUser = { email: pAgency.email||"", name: pAgency.name, role: "agency", agencyId: partnerPortalMode.agencyId };
    return (
      <>
        <style>{CSS}</style>
        <div className="app-layout" style={{"--card-min-width":`${cardSize}px`}}>
          <div className="main-content">
            {/* Slim banner showing partner name + ADVEX logo */}
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 24px",borderBottom:"1px solid var(--border)",background:"var(--bg-card)",gap:12}}>
              <img src={LOGO_BLUE} alt="ADVEX" style={{height:32}} />
              <span style={{fontSize:13,color:"var(--text-secondary)"}}>Partner Portal — <strong style={{color:"var(--text-primary)"}}>{pAgency.name}</strong></span>
              <span style={{fontSize:11,color:"var(--text-muted)"}}>Standalone View</span>
            </div>
            <div className="page-content">
              <AgencyPortalUser data={data} setData={updateData} user={portalUser} />
            </div>
          </div>
        </div>
      </>
    );
  }

  // ── Public Form Mode ── (?form=student-application in URL, no login needed) ──
  if (publicFormMode) {
    return (
      <ErrorBoundary>
        <style>{CSS}</style>
        <FormPublicPage formId={publicFormMode} logoSrc={LOGO_BLUE} />
      </ErrorBoundary>
    );
  }

  // ── LINE Account Linking ── (?line-link=userId in URL, no login needed) ──
  if (lineLinkMode) {
    return (
      <ErrorBoundary>
        <style>{CSS}</style>
        <LineLinkPage lineUserId={lineLinkMode} logoSrc={LOGO_WHITE || LOGO_BLUE} />
      </ErrorBoundary>
    );
  }

  // ── Payment Portal ── (?pay=1 in URL, no login needed) ──
  if (paymentPortalMode) {
    return (
      <ErrorBoundary>
        <style>{CSS}</style>
        <PaymentPortal logoSrc={LOGO_WHITE || LOGO_BLUE} />
      </ErrorBoundary>
    );
  }

  if (!user) return (
    <ErrorBoundary>
      <style>{CSS}</style>
      <LoginPage onLogin={handleLogin} onPasswordLogin={handlePasswordLogin} loading={loading || !authReady} programs={data.programs || []} awardBodies={data.awardBodies || []} billingEntities={data.billingEntities || []} />
    </ErrorBoundary>
  );

  // Pending users see a waiting screen — no access to anything
  if (user.role === "pending") return (
    <>
      <style>{CSS}</style>
      <div className="pending-page">
        <div className="pending-card">
          <img src={LOGO_BLUE} alt="ADVEX" style={{width:180,marginBottom:20}} />
          <h2>Access Pending</h2>
          <div className="user-email">{user.email}</div>
          <p>Your account has been registered but an administrator hasn't assigned your role yet.</p>
          <p style={{color:"var(--text-muted)",fontSize:13}}>Once approved, refresh this page to access the system. Your admin will assign you a role based on your responsibilities.</p>
          <button className="signout-link" onClick={logout}>Sign out and try a different account</button>
        </div>
      </div>
    </>
  );

  const effectiveUser = previewRole ? { ...user, role: previewRole, roles: [previewRole], agencyId: previewRole === "agency" ? (data.agencies[0]?.id || "") : user.agencyId } : { ...user, roles: user.roles && user.roles.length > 0 ? user.roles : [user.role] };

  const switchPreviewRole = (role) => {
    setPreviewRole(role || null);
    setPage(role ? (startPages[role] || "dashboard") : "dashboard");
  };

  const allRoles = [
    { value: "admin", label: "Admin (Super)" },
    { value: "adminStaff", label: "Admin Staff" },
    { value: "academicStaff", label: "Academic Staff" },
    { value: "admissionStaff", label: "Admission Staff" },
    { value: "accountantStaff", label: "Accountant Staff" },
    { value: "partnershipStaff", label: "Partnership Staff" },
    { value: "agency", label: "Partner" },
    { value: "awardBody", label: "Award Body" },
  ];

  const formsBadge = getFormsBadgeCount(data);
  const formsLabel = formsBadge > 0 ? `Forms & Requests ●${formsBadge}` : "Forms & Requests";

  const navItemsByRole = {
    admin: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students Management", icon: "students" },
      { key: "fees", label: "Finance & Accounting", icon: "finance" },
      { key: "reports", label: "Reports", icon: "fees" },
      { key: "agency", label: "Commercial Partner Management", icon: "agency" },
      { key: "programs", label: "Program Management", icon: "award" },
      { key: "forms", label: formsLabel, icon: "check" },
      { key: "systemManagement", label: "System Management", icon: "students" },
    ],
    adminStaff: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students Management", icon: "students" },
      { key: "fees", label: "Finance & Accounting", icon: "finance" },
      { key: "reports", label: "Reports", icon: "fees" },
      { key: "agency", label: "Commercial Partner Management", icon: "agency" },
      { key: "programs", label: "Program Management", icon: "award" },
      { key: "forms", label: formsLabel, icon: "check" },
    ],
    academicStaff: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students Management", icon: "students" },
      { key: "reports", label: "Reports", icon: "fees" },
      { key: "programs", label: "Program Management", icon: "award" },
    ],
    admissionStaff: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students Management", icon: "students" },
      { key: "agency", label: "Commercial Partner Management", icon: "agency" },
    ],
    partnershipStaff: [
      { key: "agency", label: "Commercial Partner Management", icon: "agency" },
      { key: "reports", label: "Reports", icon: "fees" },
    ],
    accountantStaff: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "fees", label: "Finance & Accounting", icon: "finance" },
      { key: "feeReport", label: "Fee Report", icon: "fees" },
    ],
    agency: [
      { key: "agencyPortal", label: "Partner Portal", icon: "agency" },
    ],
    awardBody: [
      { key: "programs", label: "Program Management", icon: "award" },
    ],
  };

  // Multi-role: merge nav items from all roles the user has (deduplicated by key)
  const effectiveRoles = effectiveUser.roles && effectiveUser.roles.length > 0
    ? effectiveUser.roles
    : [effectiveUser.role];
  const mergedNavItems = (() => {
    const seen = new Set();
    const result = [];
    // Use primary role's order as base, then append extras
    const primaryItems = navItemsByRole[effectiveUser.role] || [];
    for (const item of primaryItems) {
      if (!seen.has(item.key)) { seen.add(item.key); result.push(item); }
    }
    for (const r of effectiveRoles) {
      if (r === effectiveUser.role) continue;
      for (const item of (navItemsByRole[r] || [])) {
        if (!seen.has(item.key)) { seen.add(item.key); result.push(item); }
      }
    }
    return result;
  })();
  const navItems = mergedNavItems;

  const renderPage = () => {
    switch (page) {
      case "dashboard": return <Dashboard data={data} userRole={effectiveUser.role} userRoles={effectiveUser.roles || [effectiveUser.role]} />;
      case "students":
      case "applications":
      case "moodleSync":
      case "approvalQueue":
      case "results": return <StudentRecordsModule data={data} setData={updateData} user={effectiveUser} onLog={(a,d)=>addLog(user?.email,user?.role,"data_change",a,d)} onEmail={(type,app,extra)=>sendEmail(type,app,data,extra)} initialTab={page==="applications"?"applications":page==="moodleSync"?"moodleSync":page==="approvalQueue"?"approvalQueue":page==="results"?"results":"students"} />;
      case "fees":
      case "finance": return <FinanceAccountingModule data={data} setData={updateData} onLog={(a,d)=>addLog(user?.email,user?.role,"data_change",a,d)} initialTab={page==="finance"?"finance":"fees"} />;
      case "reports": return <ReportsPage data={data} setPage={setPage} user={effectiveUser} />;
      case "agency": return <AgencyPortal data={data} setData={updateData} user={effectiveUser} />;
      case "agencyPortal": {
        const isPS = effectiveUser.role === "partnershipStaff";
        if (isPS) {
          return <AgencyPortalWithBehalf data={data} setData={updateData} user={effectiveUser} />;
        }
        return <AgencyPortalUser data={data} setData={updateData} user={effectiveUser} />;
      }
      case "programs": return <ProgramManagementModule data={data} setData={updateData} user={effectiveUser} effectiveUser={effectiveUser} />;
      case "forms": return <FormsModule data={data} setData={updateData} user={effectiveUser} saveData={saveToDrive} logoSrc={LOGO_BLUE} />;
      case "users":
      case "activityLog":
      case "billingEntities":
      case "systemManagement": return <SystemManagementModule data={data} setData={updateData} saveToDrive={saveToDrive} user={user} effectiveUser={effectiveUser} onLog={(a,d)=>addLog(user?.email,user?.role,"data_change",a,d)} initialTab={page==="activityLog"?"activityLog":page==="billingEntities"?"billingEntities":"users"} />;
      default: return <Dashboard data={data} />;
    }
  };

  const SyncBadge = () => (
    <div className={`sync-badge ${syncStatus === "syncing" ? "syncing" : syncStatus === "error" ? "error" : "synced"}`}>
      {syncStatus === "syncing" ? <><span className="spin"><Icon name="sync" size={12}/></span> Saving...</> :
       syncStatus === "error" ? <><Icon name="alert" size={12}/> Save failed</> :
       <><Icon name="cloud" size={12}/> Drive</>}
    </div>
  );

  return (
    <>
      <style>{CSS}</style>
      {showChangePassword && (
        <ChangePasswordModal
          user={user}
          onClose={() => setShowChangePassword(false)}
          onSave={async (currentPw, newPw) => {
            const stored = await Netlify.readData();
            const userRecord = stored?.users?.find(u => u.email === user.email);
            if (!userRecord) throw new Error("User not found");
            const currentHash = await hashPassword(currentPw);
            if (currentHash !== userRecord.passwordHash) throw new Error("Current password is incorrect");
            const newHash = await hashPassword(newPw);
            const updated = { ...stored, users: stored.users.map(u => u.email === user.email ? { ...u, passwordHash: newHash } : u) };
            await Netlify.writeData(updated);
            setData(updated);
            setUser(u => ({ ...u }));
            setShowChangePassword(false);
          }}
        />
      )}
      <div className="app-layout" style={{"--card-min-width": `${cardSize}px`}}>
        <div className="sidebar">
          <div className="sidebar-brand"><img src={LOGO_BLUE} alt="ADVEX" style={{width:160,display:"block"}} /></div>
          <nav className="sidebar-nav">{navItems.map(n => (<button key={n.key} className={`nav-item ${page===n.key?"active":""}`} onClick={()=>setPage(n.key)}><Icon name={n.icon} size={18} />{n.label}</button>))}</nav>
          <div className="sidebar-footer">
            <div style={{padding:"4px 14px 8px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <SyncBadge />
            </div>
            {/* Card Size Slider */}
            <div style={{padding:"8px 14px 10px",borderTop:"1px solid #E2E8F0"}}>
              <div style={{fontSize:10,color:"#64748B",textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:5}}>
                📐 Card Size
              </div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:10,color:"#94A3B8"}}>S</span>
                <input type="range" min={180} max={480} step={20} value={cardSize}
                  onChange={e=>{ const v=Number(e.target.value); setCardSize(v); localStorage.setItem("cardSize",v); }}
                  style={{flex:1,accentColor:"#3B82F6",cursor:"pointer",height:4}}
                />
                <span style={{fontSize:10,color:"#94A3B8"}}>L</span>
                <span style={{fontSize:10,color:"#3B82F6",fontWeight:600,minWidth:28}}>{cardSize}</span>
              </div>
            </div>
            {/* Role Preview Switcher — admin only */}
            {user.role === "admin" && (
              <div style={{padding:"8px 14px",borderTop:"1px solid #1E293B"}}>
                <div style={{fontSize:10,color:"#64748B",textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:5}}>Preview as role</div>
                <select
                  value={previewRole || ""}
                  onChange={e => switchPreviewRole(e.target.value || null)}
                  style={{width:"100%",padding:"6px 8px",background:"#1E293B",border:"1px solid #334155",borderRadius:6,color:previewRole?"#F59E0B":"#94A3B8",fontSize:12,fontFamily:"var(--font-body)",cursor:"pointer"}}
                >
                  <option value="">— My role ({user.role === "admin" ? "Admin (Super)" : user.role}) —</option>
                  {allRoles.filter(r=>r.value!=="admin").map(r=>(
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
                {previewRole && (
                  <button onClick={()=>switchPreviewRole(null)} style={{marginTop:5,width:"100%",padding:"4px 8px",background:"rgba(245,158,11,0.15)",border:"1px solid rgba(245,158,11,0.3)",borderRadius:6,color:"#F59E0B",fontSize:11,cursor:"pointer",fontFamily:"var(--font-body)"}}>
                    ✕ Exit preview
                  </button>
                )}
              </div>
            )}
            <div className="sidebar-user">
              {user.picture ? <img src={user.picture} style={{width:36,height:36,borderRadius:"50%"}} alt="" /> : <div className="avatar">{user.name.charAt(0)}</div>}
              <div className="info">
                <div className="name">{user.name}</div>
                <div className="role">{previewRole ? `previewing: ${previewRole}` : `${user.role} • ${user.email?.split("@")[0]}`}</div>
              </div>
            </div>

            {SUPERADMIN_EMAILS.includes(user.email) && (
              <button className="nav-item" onClick={() => setShowChangePassword(true)} style={{color:"var(--text-muted)"}}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                Change Password
              </button>
            )}
            <button className="nav-item" onClick={logout}><Icon name="logout" size={18} />Sign Out</button>
          </div>
        </div>
        <div className="main-content">
          {/* Preview mode banner */}
          {previewRole && (
            <div style={{background:"rgba(245,158,11,0.12)",borderBottom:"1px solid rgba(245,158,11,0.3)",padding:"8px 24px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
              <div style={{display:"flex",alignItems:"center",gap:8,fontSize:13}}>
                <Icon name="alert" size={15}/>
                <span style={{color:"var(--accent-amber)",fontWeight:600}}>Role Preview:</span>
                <span style={{color:"var(--text-secondary)"}}>You are viewing the app as <strong style={{color:"var(--text-primary)"}}>{allRoles.find(r=>r.value===previewRole)?.label}</strong>. Data changes are real.</span>
              </div>
              <button onClick={()=>switchPreviewRole(null)} style={{padding:"4px 12px",background:"rgba(245,158,11,0.2)",border:"1px solid rgba(245,158,11,0.4)",borderRadius:6,color:"var(--accent-amber)",fontSize:12,cursor:"pointer",fontFamily:"var(--font-body)",whiteSpace:"nowrap"}}>
                Exit Preview
              </button>
            </div>
          )}
          {renderPage()}
        </div>
      </div>
    </>
  );
}
