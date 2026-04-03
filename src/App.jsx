import { useState, useEffect, useMemo, useCallback, useRef, Component } from "react";
import * as Auth from "./services/auth.js";
import * as Netlify from "./services/netlify.js";


import { LOGO_B64, LOGO_WHITE, LOGO_BLUE } from "./logos.js";
import StudentApplicationForm from "./StudentApplicationForm.jsx";


/* ─────────────────────── STORAGE HELPERS ─────────────────────── */
// Data is now stored in Google Drive as SchoolSMS/data.json
// Files are uploaded to SchoolSMS/uploads/ folder
let _saveTimeout = null;

const defaultData = () => ({
  awardBodies: [
    { id: "AWB-001", name: "Pearson (Edexcel)", contact: "Pearson Support", email: "support@pearson.com", status: "Active",
      requiredDocs: [
        { id: "passport", label: "Passport / National ID", required: true, hint: "Clear copy of photo page" },
        { id: "education", label: "Highest Education Certificate", required: true, hint: "High school diploma or equivalent" },
        { id: "english", label: "English Proficiency Proof", required: true, hint: "IELTS, TOEFL, or school certificate" },
        { id: "reference", label: "Reference Letter", required: false, hint: "From employer or previous school" },
      ]
    },
    { id: "AWB-002", name: "Cambridge Assessment", contact: "Cambridge Support", email: "support@cambridgeassessment.org", status: "Active",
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
    { id: "COA-001", code: "1000", name: "Cash & Bank", type: "Asset", status: "Active" },
    { id: "COA-002", code: "1100", name: "Accounts Receivable", type: "Asset", status: "Active" },
    { id: "COA-003", code: "2000", name: "Accounts Payable", type: "Liability", status: "Active" },
    { id: "COA-004", code: "3000", name: "Owner's Equity", type: "Equity", status: "Active" },
    { id: "COA-005", code: "4000", name: "Tuition Revenue", type: "Revenue", status: "Active" },
    { id: "COA-006", code: "4100", name: "Registration Revenue", type: "Revenue", status: "Active" },
    { id: "COA-007", code: "5000", name: "Salary Expense", type: "Expense", status: "Active" },
    { id: "COA-008", code: "5100", name: "Rent Expense", type: "Expense", status: "Active" },
    { id: "COA-009", code: "5200", name: "Utilities Expense", type: "Expense", status: "Active" },
    { id: "COA-010", code: "5300", name: "Marketing Expense", type: "Expense", status: "Active" },
    { id: "COA-011", code: "5400", name: "Supplies Expense", type: "Expense", status: "Active" },
    { id: "COA-012", code: "5500", name: "Commission Expense", type: "Expense", status: "Active" },
  ],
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
    { id: "BE-002", name: "ADVEX Management School (Hong Kong)", country: "HK", currency: "HKD", gateway: "stripe", taxId: "", address: "Hong Kong", active: false },
  ],
  users: [
    { id: "USR-001", email: "alex@advex.ac.th", role: "admin", name: "Alex", domain: "advex.ac.th", passwordHash: null, passwordIsDefault: true },
    { id: "USR-002", email: "tommy@advex.ac.th", role: "admin", name: "Tommy", domain: "advex.ac.th", passwordHash: null, passwordIsDefault: true },
    { id: "USR-003", email: "technology@campus.advex.ac.th", role: "admin", name: "Technology", domain: "campus.advex.ac.th", passwordHash: null, passwordIsDefault: true },
    { id: "USR-004", email: "willy@advex.ac.th", role: "admin", name: "Willy", domain: "advex.ac.th", passwordHash: null, passwordIsDefault: true },
  ],
});

/* ─────────────────────── ICONS ─────────────────────── */
const Icon = ({ name, size = 20 }) => {
  const icons = {
    students: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
    fees: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
    finance: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
    agency: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    award: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>,
    dashboard: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
    search: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
    plus: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    edit: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
    trash: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>,
    logout: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
    check: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
    x: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    eye: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
    up: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg>,
    down: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>,
    alert: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
    upload: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
    file: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
    image: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
    download: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
    google: <svg width={size} height={size} viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>,
    cloud: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>,
    sync: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>,
    "arrow-left": <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>,
  };
  return icons[name] || null;
};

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
const Badge = ({ type, children }) => <span className={`badge badge-${type.toLowerCase()}`}>{children || type}</span>;
const formatCurrency = (n) => "\u0E3F" + Number(n).toLocaleString();
const genId = (prefix) => `${prefix}-${String(Date.now()).slice(-4)}${Math.random().toString(36).slice(2,5).toUpperCase()}`;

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

const DEFAULT_PASSWORD = "Advex@d204";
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

const PagePanel = ({ title, onClose, children, footer }) => (
  <div className="page-panel">
    <div className="page-panel-header">
      <button className="back-btn" onClick={onClose}><Icon name="arrow-left" size={15}/>Back</button>
      <h3>{title}</h3>
    </div>
    <div className="page-panel-body">{children}</div>
    {footer && <div className="page-panel-footer">{footer}</div>}
  </div>
);

/* ── File helpers ── */
const formatFileSize = (bytes) => {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
};
const isImageType = (type) => type && type.startsWith("image/");

const FileUpload = ({ files = [], onChange, accept, multiple = true, label = "Documents", hint = "PDF, Images, Word docs up to 5MB", uploadPrefix = "files" }) => {
  const [dragover, setDragover] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (fileList) => {
    setUploading(true);
    const newFiles = [];
    for (const file of Array.from(fileList)) {
      if (file.size > 5 * 1024 * 1024) { alert(`${file.name} exceeds 5MB limit`); continue; }
      try {
        const key = `${uploadPrefix}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
        const result = await Netlify.uploadFile(file, key);
        newFiles.push({ key: result.key || key, name: file.name, size: file.size, uploadedAt: new Date().toISOString(), type: file.type });
      } catch (e) {
        alert(`Upload failed for ${file.name}: ${e.message}`);
      }
    }
    onChange(multiple ? [...files, ...newFiles] : newFiles.slice(0, 1));
    setUploading(false);
  };

  const removeFile = (idx) => onChange(files.filter((_, i) => i !== idx));

  return (
    <div>
      <label style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 500, display: "block", marginBottom: 6 }}>{label}</label>
      <div
        className={`file-upload-zone${dragover ? " dragover" : ""}`}
        onDragOver={e => { e.preventDefault(); setDragover(true); }}
        onDragLeave={() => setDragover(false)}
        onDrop={e => { e.preventDefault(); setDragover(false); handleFiles(e.dataTransfer.files); }}
      >
        <input type="file" accept={accept} multiple={multiple} onChange={e => { handleFiles(e.target.files); e.target.value = ""; }} disabled={uploading} />
        <div className="upload-icon">{uploading ? <span className="spin"><Icon name="sync" size={24} /></span> : <Icon name="upload" size={24} />}</div>
        <div className="upload-text">{uploading ? "Uploading..." : "Drop files here or click to browse"}</div>
        <div className="upload-hint"><Icon name="cloud" size={12} /> {hint} — saved to Netlify Blobs</div>
      </div>
      {files.length > 0 && (
        <div className="file-list">
          {files.map((f, i) => {
            const fileUrl = f.key ? Netlify.getFileUrl(f.key) : f.url || null;
            return (
              <div key={i} className="file-item">
                <div className="file-icon"><Icon name="file" size={20} /></div>
                <div className="file-info">
                  <div className="file-name">{f.name}</div>
                  <div className="file-size">{formatFileSize(f.size)} &bull; {f.uploadedAt ? new Date(f.uploadedAt).toLocaleDateString() : "Just now"}</div>
                </div>
                <div className="file-actions">
                  {fileUrl && <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View file"><Icon name="eye" size={14} /></a>}
                  {fileUrl && <a href={fileUrl} download={f.name} className="btn-icon" title="Download" style={{color:"var(--accent-blue)"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></a>}
                  <button className="btn-icon" onClick={() => removeFile(i)} style={{ color: "var(--accent-rose)" }} title="Remove"><Icon name="trash" size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const PhotoUpload = ({ photo, onChange, uploadPrefix = "photos" }) => {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert("Photo must be under 2MB"); return; }
    setUploading(true);
    try {
      const key = `${uploadPrefix}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
      const result = await Netlify.uploadFile(file, key);
      onChange({ key: result.key || key, name: file.name, size: file.size, uploadedAt: new Date().toISOString() });
    } catch (err) {
      alert("Photo upload failed: " + err.message);
    }
    setUploading(false);
    e.target.value = "";
  };

  const removePhoto = () => onChange(null);

  const displaySrc = photo?.key ? Netlify.getFileUrl(photo.key) : photo?.thumbnail || photo?.url || photo?.data || null;

  return displaySrc && !uploading ? (
    <div style={{ position: "relative", display: "inline-block" }}>
      <img src={displaySrc} className="photo-preview" alt="Student" />
      <button className="btn-icon" onClick={removePhoto} style={{ position: "absolute", top: -6, right: -6, background: "var(--bg-card)", color: "var(--accent-rose)", borderRadius: "50%", padding: 3 }}><Icon name="x" size={12} /></button>
    </div>
  ) : (
    <div className="photo-placeholder">
      <input type="file" accept="image/*" onChange={handleFile} disabled={uploading} />
      {uploading ? <span className="spin"><Icon name="sync" size={20} /></span> : <Icon name="image" size={24} />}
    </div>
  );
};

/* ─────────────────────── ERROR BOUNDARY ─────────────────────── */
class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error("ErrorBoundary caught:", error, info); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", background: "#FEF2F2", display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "40px 32px", maxWidth: 600, width: "100%", boxShadow: "0 8px 30px rgba(0,0,0,0.1)", border: "2px solid #FECACA" }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: "#DC2626", marginBottom: 12 }}>Something went wrong</h2>
            <pre style={{ fontSize: 12, color: "#7F1D1D", background: "#FEF2F2", padding: 16, borderRadius: 8, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{String(this.state.error)}</pre>
            <button onClick={() => { this.setState({ hasError: false, error: null }); }} style={{ marginTop: 16, padding: "10px 24px", background: "#3B82F6", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Try Again</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ─────────────────────── LOGIN ─────────────────────── */
const LoginPage = ({ onLogin, onPasswordLogin, loading, programs, awardBodies, billingEntities }) => {
  const [error, setError] = useState("");
  const [signing, setSigning] = useState(false);
  const [showApply, setShowApply] = useState(false);
  const [mode, setMode] = useState("google"); // "google" | "password"
  const [pwEmail, setPwEmail] = useState("");
  const [pwPass, setPwPass] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const configured = Auth.isConfigured();

  const handleGoogleSignIn = async () => {
    setSigning(true);
    setError("");
    try {
      const token = await Auth.signIn();
      if (!token) { setError("Sign-in was cancelled"); setSigning(false); return; }
      const userInfo = await Auth.getUserInfo(token);
      if (!userInfo) { setError("Could not retrieve user info"); setSigning(false); return; }
      onLogin(token, userInfo);
    } catch (e) {
      setError(e.message || "Sign-in failed");
    }
    setSigning(false);
  };

  const handlePasswordSignIn = async () => {
    if (!pwEmail.trim() || !pwPass.trim()) { setError("Please enter email and password"); return; }
    setPwLoading(true);
    setError("");
    try {
      await onPasswordLogin(pwEmail.trim().toLowerCase(), pwPass);
    } catch (e) {
      setError(e.message || "Sign-in failed");
    }
    setPwLoading(false);
  };

  if (showApply) return (
    <ErrorBoundary>
      <StudentApplicationForm
        programs={programs || []}
        awardBodies={awardBodies || []}
        billingEntities={billingEntities || []}
        onClose={() => setShowApply(false)}
      />
    </ErrorBoundary>
  );

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Logo — use LOGO_BLUE on white background */}
        <img src={LOGO_BLUE} alt="ADVEX Management School" style={{width:180,marginBottom:6}} />
        <div style={{fontSize:12,color:"#94A3B8",marginBottom:28,letterSpacing:"0.05em",textTransform:"uppercase",fontWeight:500}}>School Management System (SMS)</div>

        {/* ── Apply for Admission CTA — prominent ── */}
        <div className="apply-cta-section">
          <button className="apply-cta" onClick={() => setShowApply(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
            <div>
              <div>Apply for Admission</div>
              <div className="apply-cta-label">No account needed · Takes 5 minutes</div>
            </div>
          </button>
          <div className="apply-cta-tagline">Interested in joining ADVEX Management School?</div>
        </div>

        <hr className="login-divider" style={{margin:"24px 0 20px"}} />

        {/* ── Staff login ── */}
        <div style={{fontSize:11,color:"#94A3B8",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14}}>Staff Sign-in</div>

        {/* Mode toggle */}
        <div className="login-mode-toggle">
          {[["google","Google Account"],["password","Email & Password"]].map(([m,label]) => (
            <button key={m} className={`login-mode-btn ${mode===m?"active":"inactive"}`} onClick={() => { setMode(m); setError(""); }}>
              {label}
            </button>
          ))}
        </div>

        {error && <div className="login-error"><Icon name="alert" size={14} /> {error}</div>}

        {mode === "google" && (
          <>
            {!configured ? (
              <div style={{background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:8,padding:"12px 14px",marginBottom:14,textAlign:"left"}}>
                <div style={{color:"#92400E",fontWeight:600,fontSize:13,marginBottom:4}}>Setup Required</div>
                <div style={{color:"#78350F",fontSize:12,lineHeight:1.6}}>
                  Set your Google OAuth Client ID in <code style={{background:"#FEF3C7",padding:"1px 5px",borderRadius:3,fontSize:11}}>index.html</code> to enable Sign-In.
                </div>
              </div>
            ) : (
              <button className="google-btn" onClick={handleGoogleSignIn} disabled={signing || loading}>
                <Icon name="google" size={18} />
                {signing ? "Signing in..." : loading ? "Loading..." : "Sign in with Google"}
              </button>
            )}
          </>
        )}

        {mode === "password" && (
          <div>
            <label>Email</label>
            <input
              type="email"
              value={pwEmail}
              onChange={e => setPwEmail(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handlePasswordSignIn()}
              placeholder="your@advex.ac.th"
            />
            <label>Password</label>
            <div className="login-pw-field">
              <input
                type={showPw ? "text" : "password"}
                value={pwPass}
                onChange={e => setPwPass(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handlePasswordSignIn()}
                placeholder="Enter password"
              />
              <button type="button" className="login-pw-toggle" onClick={() => setShowPw(v => !v)}>
                <Icon name="eye" size={16} />
              </button>
            </div>
            <button className="login-sign-in-btn" onClick={handlePasswordSignIn} disabled={pwLoading || loading}>
              {pwLoading ? "Signing in..." : "Sign In"}
            </button>
            <div className="login-superadmin-note">Sign in with your staff account</div>
          </div>
        )}

        <div className="login-hint" style={{fontSize:10}}>@advex.ac.th · @campus.advex.ac.th · @advex.com.hk · @lms.advex.ac.th · @geomatika.edu.my</div>
      </div>

      <div className="login-footer">
        Developed and maintained by <strong><a href="https://advex.ac.th" target="_blank" rel="noopener noreferrer">ADVEX EdTech</a></strong>
      </div>
    </div>
  );
};

/* ─────────────────────── DASHBOARD ─────────────────────── */
const Dashboard = ({ data, userRole = "admin", userRoles = [] }) => {
  const now = new Date();
  const [selMonth, setSelMonth] = useState(now.getMonth());
  const [selYear, setSelYear] = useState(now.getFullYear());

  const { students, fees, applications = [], agencies, programs = [] } = data;

  // ── Month options (last 12 months) ──
  const monthOpts = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthOpts.push({ label: d.toLocaleString("en", { month: "long", year: "numeric" }), month: d.getMonth(), year: d.getFullYear() });
  }
  const prefix = `${selYear}-${String(selMonth + 1).padStart(2, "0")}`;

  // ── Applications this month ──
  const appsThisMonth = applications.filter(a => (a.submittedAt || "").startsWith(prefix));
  const appsTotal = applications.length;

  // ── Application status counts ──
  const STATUS_LABELS = {
    new: { label: "New", color: "#6366F1" },
    reviewing: { label: "Reviewing", color: "#3B82F6" },
    under_review: { label: "Under Review", color: "#8B5CF6" },
    accepted: { label: "Accepted", color: "#10B981" },
    accepted_condition: { label: "Accepted (Cond.)", color: "#14B8A6" },
    payment_scheduled: { label: "Payment Scheduled", color: "#F59E0B" },
    rejected: { label: "Rejected", color: "#F43F5E" },
    converted: { label: "Enrolled ✓", color: "#22C55E" },
  };
  const statusCounts = appsThisMonth.reduce((acc, a) => { acc[a.status] = (acc[a.status] || 0) + 1; return acc; }, {});
  const statusMax = Math.max(...Object.values(statusCounts), 1);

  // ── Top programs by application count (all time) ──
  const progAppCount = applications.reduce((acc, a) => {
    const name = a.programName || programs.find(p => p.id === a.programId)?.name || "Unknown";
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});
  const topPrograms = Object.entries(progAppCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topProgMax = topPrograms[0]?.[1] || 1;

  // ── Top agencies ──
  const agencyStats = agencies.map(ag => {
    const agStudents = students.filter(s => s.agencyId === ag.id);
    const agApps = applications.filter(a => a.agencyId === ag.id || agStudents.some(s => s.id === a.studentId));
    const agFees = fees.filter(f => agStudents.some(s => s.id === f.studentId));
    const collected = agFees.reduce((s, f) => s + (f.paid || 0), 0);
    const total = agFees.reduce((s, f) => s + (f.amount || 0), 0);
    return { name: ag.name, apps: agApps.length, students: agStudents.length, collected, total };
  }).filter(a => a.apps > 0 || a.students > 0).sort((a, b) => b.apps - a.apps).slice(0, 6);

  // ── Student status summary ──
  const stuByStatus = students.reduce((acc, s) => { acc[s.status] = (acc[s.status] || 0) + 1; return acc; }, {});
  const pendingApproval = (data.approvalQueue || []).filter(q => q.status === "pending").length;
  const overdueFees = fees.filter(f => f.status === "Overdue").length;

  const fmtCur = n => `฿${Number(n || 0).toLocaleString()}`;
  const pct = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0;

  return (
    <div>
      <div className="page-header"><h1>Dashboard</h1><p>Operations overview — students, applications & partners</p></div>

      {/* ── Capacity banner ── */}
      {(()=>{
        const total = students.length;
        if (total >= 500) return (
          <div className="capacity-banner danger">
            <div className="capacity-banner-icon">🔴</div>
            <div><div className="capacity-banner-title">ระบบมีนักเรียน {total} คน — ถึงเวลา Optimize แล้ว</div>
            <div className="capacity-banner-body">ขนาดข้อมูลเริ่มส่งผลต่อความเร็ว แนะนำปรึกษาการแยก Blob หรือย้ายไป Supabase</div></div>
          </div>
        );
        if (total >= 300) return (
          <div className="capacity-banner warn">
            <div className="capacity-banner-icon">⚠️</div>
            <div><div className="capacity-banner-title">นักเรียน {total} คน — เริ่มเข้าใกล้ 500 คน</div>
            <div className="capacity-banner-body">ระบบยังทำงานได้ดี แต่ควรเริ่มวางแผน optimize ก่อนถึง 500 คน</div></div>
          </div>
        );
        return null;
      })()}

      {/* ── KPI row ── */}
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="stat-card stat-blue">
          <div className="label">Active Students</div>
          <div className="value">{stuByStatus["Active"] || 0}</div>
          <div className="sub">of {students.length} total</div>
        </div>
        <div className="stat-card stat-violet" style={{ "--accent": "#8B5CF6" }}>
          <div className="label">Applications (Total)</div>
          <div className="value">{appsTotal}</div>
          <div className="sub">{applications.filter(a => a.status === "converted").length} enrolled</div>
        </div>
        <div className="stat-card stat-amber">
          <div className="label">Pending Approval</div>
          <div className="value">{pendingApproval}</div>
          <div className="sub">in approval queue</div>
        </div>
        <div className="stat-card stat-rose">
          <div className="label">Overdue Fees</div>
          <div className="value">{overdueFees}</div>
          <div className="sub">{fees.filter(f => f.status === "Pending").length} pending</div>
        </div>
      </div>

      {/* ── Row 1: Applications this month + Status breakdown ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>

        {/* Applications this month */}
        <div className="card">
          <div className="card-header" style={{ alignItems: "center" }}>
            <h3 style={{ flex: 1 }}>Applications</h3>
            <select
              value={`${selYear}-${selMonth}`}
              onChange={e => { const [y, m] = e.target.value.split("-"); setSelYear(Number(y)); setSelMonth(Number(m)); }}
              style={{ padding: "5px 10px", fontSize: 12, background: "var(--bg-input)", border: "1px solid var(--border)", borderRadius: 7, color: "var(--text-primary)", fontFamily: "var(--font-body)" }}
            >
              {monthOpts.map(o => (
                <option key={o.label} value={`${o.year}-${o.month}`}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginBottom: 20 }}>
              <div style={{ fontSize: 48, fontWeight: 800, color: "var(--accent-blue)", lineHeight: 1 }}>{appsThisMonth.length}</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", paddingBottom: 6 }}>
                applications<br/>
                <span style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  {appsThisMonth.filter(a => a.status === "converted").length} enrolled · {appsThisMonth.filter(a => a.status === "rejected").length} rejected
                </span>
              </div>
            </div>
            {/* Mini bar by status */}
            {Object.entries(statusCounts).length === 0
              ? <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: "16px 0" }}>No applications this month</div>
              : Object.entries(STATUS_LABELS).filter(([k]) => statusCounts[k]).map(([k, { label, color }]) => (
                <div key={k} style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 3 }}>
                    <span style={{ color: "var(--text-secondary)" }}>{label}</span>
                    <span style={{ fontWeight: 600, color }}>{statusCounts[k] || 0}</span>
                  </div>
                  <div style={{ height: 6, background: "var(--bg-surface)", borderRadius: 10 }}>
                    <div style={{ height: "100%", width: `${pct(statusCounts[k] || 0, statusMax)}%`, background: color, borderRadius: 10, transition: "width 0.4s" }} />
                  </div>
                </div>
              ))
            }
          </div>
        </div>

        {/* Top Programs */}
        <div className="card">
          <div className="card-header"><h3>Top Programs by Applications</h3></div>
          <div className="card-body">
            {topPrograms.length === 0
              ? <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: "24px 0" }}>No application data yet</div>
              : topPrograms.map(([name, count], i) => (
                <div key={name} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span style={{ color: "var(--text-primary)", fontWeight: i === 0 ? 600 : 400, display: "flex", alignItems: "center", gap: 6 }}>
                      {i === 0 && <span style={{ fontSize: 10, background: "rgba(245,158,11,0.15)", color: "#D97706", padding: "1px 6px", borderRadius: 6, fontWeight: 700 }}>TOP</span>}
                      {name}
                    </span>
                    <span style={{ fontWeight: 700, color: "var(--accent-blue)" }}>{count}</span>
                  </div>
                  <div style={{ height: 7, background: "var(--bg-surface)", borderRadius: 10 }}>
                    <div style={{ height: "100%", width: `${pct(count, topProgMax)}%`, background: i === 0 ? "linear-gradient(90deg,#3B82F6,#6366F1)" : "var(--border)", borderRadius: 10, transition: "width 0.4s" }} />
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      {/* ── Row 2: Student status + Top Agencies ── */}
      <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 16, marginBottom: 16 }}>

        {/* Student status donut-style */}
        <div className="card">
          <div className="card-header"><h3>Student Status</h3></div>
          <div className="card-body">
            {[
              { key: "Active", color: "#10B981", label: "Active" },
              { key: "Pending", color: "#F59E0B", label: "Pending" },
              { key: "Graduated", color: "#3B82F6", label: "Graduated" },
              { key: "Graduation Requested", color: "#8B5CF6", label: "Grad Requested" },
              { key: "Withdrawn", color: "#F43F5E", label: "Withdrawn" },
            ].map(({ key, color, label }) => {
              const cnt = stuByStatus[key] || 0;
              const total = students.length || 1;
              return (
                <div key={key} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 13, color: "var(--text-secondary)" }}>{label}</span>
                  <span style={{ fontWeight: 700, fontSize: 14, color: cnt > 0 ? "var(--text-primary)" : "var(--text-muted)", minWidth: 28, textAlign: "right" }}>{cnt}</span>
                  <div style={{ width: 80, height: 6, background: "var(--bg-surface)", borderRadius: 10 }}>
                    <div style={{ height: "100%", width: `${pct(cnt, total)}%`, background: color, borderRadius: 10 }} />
                  </div>
                  <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 32, textAlign: "right" }}>{pct(cnt, total)}%</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Agencies */}
        <div className="card">
          <div className="card-header"><h3>Top Partners — Applications & Fee Collection</h3></div>
          <div className="card-body" style={{ padding: 0 }}>
            {agencyStats.length === 0
              ? <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: "32px 0" }}>No partner data yet</div>
              : <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "10px 16px", textAlign: "left", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Partner</th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Applications</th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Students</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Collected</th>
                      <th style={{ padding: "10px 16px 10px 8px", textAlign: "right", fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase" }}>Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agencyStats.map((ag, i) => (
                      <tr key={ag.name} style={{ borderBottom: "1px solid var(--border)", background: i % 2 === 0 ? "transparent" : "var(--bg-surface)" }}>
                        <td style={{ padding: "10px 16px", fontWeight: 600, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 7 }}>
                          {i === 0 && <span style={{ fontSize: 10, background: "rgba(245,158,11,0.15)", color: "#D97706", padding: "1px 6px", borderRadius: 6, fontWeight: 700 }}>🏆</span>}
                          {ag.name}
                        </td>
                        <td style={{ padding: "10px 12px", textAlign: "center" }}>
                          <span style={{ fontWeight: 700, color: "#6366F1" }}>{ag.apps}</span>
                        </td>
                        <td style={{ padding: "10px 12px", textAlign: "center", color: "var(--text-secondary)" }}>{ag.students}</td>
                        <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 600, color: "#10B981" }}>{fmtCur(ag.collected)}</td>
                        <td style={{ padding: "10px 16px 10px 8px", textAlign: "right" }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: ag.total > 0 && pct(ag.collected, ag.total) >= 80 ? "#10B981" : "var(--accent-amber)" }}>
                            {ag.total > 0 ? `${pct(ag.collected, ag.total)}%` : "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
            }
          </div>
        </div>
      </div>

    </div>
  );
}

/* ─────────────────────── STUDENT PROFILE PDF ─────────────────────── */
const generateStudentProfilePDF = (student, data) => {
  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"});
  const agency = data.agencies?.find(a => a.id === student.agencyId);
  const enrollments = (student.enrollments && student.enrollments.length > 0
    ? student.enrollments
    : [{programId: student.programId, intake: student.intake, status: "Active"}]).filter(e=>e.programId);

  const stuFees = (data.fees||[]).filter(f => f.studentId === student.id);
  const totalFee  = stuFees.reduce((s,f)=>s+f.amount,0);
  const totalPaid = stuFees.reduce((s,f)=>s+f.paid,0);
  const balance   = totalFee - totalPaid;

  // Document checklist from award bodies
  const abIds = [...new Set(enrollments.map(e => data.programs?.find(p=>p.id===e.programId)?.awardBodyId).filter(Boolean))];
  const requiredDocs = abIds.flatMap(abId => {
    const ab = data.awardBodies?.find(a=>a.id===abId);
    return (ab?.requiredDocs||[]).map(d => ({...d, abName: ab.name}));
  });
  const uploadedDocIds = new Set(Object.keys(student.docs||{}));
  const uploadedNames  = new Set((student.documents||[]).map(d=>(d.name||"").toLowerCase()));

  const enrollRows = enrollments.map(e => {
    const prog = data.programs?.find(p=>p.id===e.programId);
    return `<tr><td style="padding:6px 10px;font-size:12px;font-weight:500">${prog?.name||"—"}</td><td style="padding:6px 10px;font-size:12px">${e.intake||"—"}</td><td style="padding:6px 10px;font-size:12px">${e.status||"Active"}</td></tr>`;
  }).join("");

  // Fee rows grouped by program
  const feeGroups = {};
  stuFees.forEach(f => { const k=f.programId||"__"; if(!feeGroups[k])feeGroups[k]=[]; feeGroups[k].push(f); });
  const feeRows = Object.entries(feeGroups).map(([pid,fees]) => {
    const prog = data.programs?.find(p=>p.id===pid);
    const gPaid = fees.reduce((s,f)=>s+f.paid,0);
    const gTotal = fees.reduce((s,f)=>s+f.amount,0);
    const rows = fees.map((f,i) => `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
      <td style="padding:5px 10px;font-size:11px">${f.description}</td>
      <td style="padding:5px 10px;font-size:11px;text-align:right">${fmtCur(f.amount)}</td>
      <td style="padding:5px 10px;font-size:11px;text-align:right;color:#16a34a">${fmtCur(f.paid)}</td>
      <td style="padding:5px 10px;font-size:11px;text-align:right;font-weight:600;color:${f.amount-f.paid>0?"#d97706":"#16a34a"}">${fmtCur(f.amount-f.paid)}</td>
      <td style="padding:5px 10px;font-size:11px">${f.dueDate||"—"}</td>
      <td style="padding:5px 10px;font-size:11px;font-weight:600;color:${f.status==="Paid"?"#16a34a":f.status==="Overdue"?"#dc2626":"#d97706"}">${f.status}</td>
    </tr>`).join("");
    return `<tr style="background:#eff6ff"><td colspan="6" style="padding:7px 10px;font-size:12px;font-weight:700;color:#1e40af">${prog?.name||"General"} — Paid ${fmtCur(gPaid)} / ${fmtCur(gTotal)}</td></tr>${rows}`;
  }).join("");

  // Document checklist rows
  const docCheckRows = requiredDocs.length > 0
    ? requiredDocs.map(d => {
        const ok = uploadedDocIds.has(d.id) || [...uploadedNames].some(n=>n.includes((d.label||"").toLowerCase().slice(0,8)));
        return `<tr>
          <td style="padding:6px 10px;font-size:12px">${d.label}</td>
          <td style="padding:6px 10px;font-size:11px;color:#64748b">${d.abName||"—"}</td>
          <td style="padding:6px 10px;font-size:11px;font-weight:600;color:${d.required?"#dc2626":"#d97706"}">${d.required?"Required":"Optional"}</td>
          <td style="padding:6px 10px;font-size:12px;font-weight:700;color:${ok?"#16a34a":"#dc2626"}">${ok?"✓ Uploaded":"✗ Missing"}</td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="4" style="padding:10px;color:#94a3b8;font-style:italic;text-align:center">No document requirements configured for this award body.</td></tr>`;

  // Uploaded files rows
  const uploadedRows = (student.documents||[]).length > 0
    ? (student.documents||[]).map((f,i) => `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
        <td style="padding:6px 10px;font-size:12px">${f.name||"—"}</td>
        <td style="padding:6px 10px;font-size:11px;color:#64748b">${f.size?(f.size/1024).toFixed(0)+" KB":"—"}</td>
        <td style="padding:6px 10px;font-size:11px;color:#64748b">${f.uploadedAt?new Date(f.uploadedAt).toLocaleDateString("en-GB"):"—"}</td>
        <td style="padding:6px 10px;font-size:12px;font-weight:600;color:#16a34a">✓ Uploaded</td>
      </tr>`).join("")
    : `<tr><td colspan="4" style="padding:10px;color:#94a3b8;font-style:italic;text-align:center">No documents uploaded yet.</td></tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
  <title>Student Profile — ${student.firstName} ${student.lastName}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#1a1a1a;padding:32px 40px;max-width:800px;margin:0 auto}
    h3{font-size:14px;color:#1e2d5a;margin:20px 0 8px;padding-bottom:4px;border-bottom:2px solid #e2e8f0}
    table{width:100%;border-collapse:collapse;margin-bottom:4px}
    th{background:#1e2d5a;color:#fff;padding:7px 10px;font-size:11px;font-weight:600;text-align:left;text-transform:uppercase;letter-spacing:.03em}
    tr:hover{background:#f8fafc}
    .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:0;margin-bottom:4px}
    .info-item{padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:12px}
    .info-label{color:#64748b;font-size:11px}
    .summary-box{display:inline-block;padding:8px 16px;border-radius:8px;margin-right:10px;margin-bottom:10px;font-size:13px}
    @media print{body{padding:16px}@page{size:A4;margin:15mm 12mm}}
  </style></head><body>
  <div style="background:#1e2d5a;padding:20px 24px;border-radius:10px;margin-bottom:20px;color:#fff">
    <div style="font-size:22px;font-weight:700">${student.firstName} ${student.lastName}</div>
    <div style="color:#93c5fd;font-size:13px;margin-top:2px">${student.id} · ${enrollments.map(e=>data.programs?.find(p=>p.id===e.programId)?.name||"").filter(Boolean).join(", ")||"—"}</div>
    <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
      <span style="background:rgba(255,255,255,0.15);padding:3px 10px;border-radius:20px;font-size:12px">${student.status}</span>
      ${agency?`<span style="background:rgba(255,255,255,0.15);padding:3px 10px;border-radius:20px;font-size:12px">Partner: ${agency.name}</span>`:""}
    </div>
  </div>
  <h3>Personal Information</h3>
  <div class="info-grid">
    ${[["Email",student.email],["Phone",student.phone],["Date of Birth",student.dob],["Gender",student.gender],["Nationality",student.nationality],["Passport No.",student.passportNumber||"—"],["Enrolled",student.enrollDate],["Address",student.address||"—"]].map(([l,v])=>`<div class="info-item"><div class="info-label">${l}</div><div>${v||"—"}</div></div>`).join("")}
  </div>
  <h3>Program Enrollments</h3>
  <table><thead><tr><th>Program</th><th>Intake</th><th>Status</th></tr></thead><tbody>${enrollRows||"<tr><td colspan='3' style='padding:10px;color:#94a3b8;text-align:center'>No enrollments</td></tr>"}</tbody></table>
  <h3>Fee Summary</h3>
  <div style="margin-bottom:12px">
    <span class="summary-box" style="background:#f0fdf4;border:1px solid #a7f3d0">Paid: <strong style="color:#16a34a">${fmtCur(totalPaid)}</strong></span>
    <span class="summary-box" style="background:${balance>0?"#fffbeb":"#f0fdf4"};border:1px solid ${balance>0?"#fde68a":"#a7f3d0"}">Balance: <strong style="color:${balance>0?"#d97706":"#16a34a"}">${fmtCur(balance)}</strong></span>
    <span class="summary-box" style="background:#f8fafc;border:1px solid #e2e8f0">Total: <strong>${fmtCur(totalFee)}</strong></span>
  </div>
  ${stuFees.length>0?`<table><thead><tr><th>Description</th><th style="text-align:right">Amount</th><th style="text-align:right">Paid</th><th style="text-align:right">Balance</th><th>Due Date</th><th>Status</th></tr></thead><tbody>${feeRows}</tbody></table>`:`<p style="color:#94a3b8;font-style:italic;font-size:12px;margin-bottom:12px">No fee records.</p>`}
  <h3>Document Checklist</h3>
  <table><thead><tr><th>Document</th><th>Award Body</th><th>Required?</th><th>Status</th></tr></thead><tbody>${docCheckRows}</tbody></table>
  <h3>Uploaded Documents (${(student.documents||[]).length})</h3>
  <table><thead><tr><th>File Name</th><th>Size</th><th>Uploaded</th><th>Status</th></tr></thead><tbody>${uploadedRows}</tbody></table>
  <div style="margin-top:20px;text-align:center;font-size:10px;color:#94a3b8">ADVEX IMS · Student Profile · Printed: ${printDate}</div>
  <script>window.onload=()=>window.print();</script>
  </body></html>`;

  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups to print the report."); return; }
  w.document.write(html); w.document.close();
};

/* ─────────────────────── TRANSCRIPT GENERATOR ─────────────────────── */
const generateTranscript = (student, enrollment, data) => {
  // Find program: prefer enrollment.programId, fall back to first result's programId
  let effectiveProgramId = enrollment?.programId;
  let program = data.programs?.find(p => p.id === effectiveProgramId);
  if (!program) {
    const fallback = (data.results||[]).find(r => r.studentId === student.id && data.programs?.find(p => p.id === r.programId));
    if (fallback) { effectiveProgramId = fallback.programId; program = data.programs?.find(p => p.id === effectiveProgramId); }
  }
  const awardBody = data.awardBodies?.find(a => a.id === program?.awardBodyId);
  const agency = data.agencies?.find(a => a.id === student.agencyId);
  const results = (data.results||[]).filter(r => r.studentId === student.id && r.programId === effectiveProgramId);

  const today = new Date();
  const printDate = today.toLocaleDateString("en-GB", { day:"numeric", month:"long", year:"numeric" });

  // Build one row per result — directly driven by actual results, not programUnits
  const unitRows = results.filter(r => r.unitId).map((r, i) => {
    const u = (data.units||[]).find(x => x.id === r.unitId);
    const pu = (program?.programUnits||[]).find(p => p.unitId === r.unitId);
    const name   = u?.name || r.unitId;
    const level  = pu?.level || u?.level || "";
    const credit = pu?.credit || u?.credit || "";
    const score  = r.score ? `${r.score}%` : "";
    const grade  = r.grade || "";
    const bg     = i % 2 !== 0 ? "#F4F6FA" : "#FFFFFF";
    return `<tr style="background:${bg}">
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px">${name}</td>
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px;text-align:center">${level}</td>
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px;text-align:center">${credit}</td>
      <td style="padding:8px 10px;border:0.5px solid #ddd;font-size:11px;text-align:center">${score}</td>
    </tr>`;
  }).join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Transcript — ${student.firstName} ${student.lastName}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#1a1a1a;padding:40px 50px 30px;max-width:760px;margin:0 auto;min-height:100vh;display:flex;flex-direction:column}
    @media print{
      body{padding:0;max-width:100%;min-height:auto}
      .no-print{display:none!important}
      @page{size:A4;margin:15mm 15mm 20mm}
    }
    .logo{text-align:center;margin-bottom:18px}
    .logo img{height:62px;object-fit:contain}
    .title{text-align:center;font-size:15px;font-weight:bold;letter-spacing:0.06em;margin-bottom:6px}
    .rule{border:none;border-top:1px solid #ccc;margin:0 0 24px}
    .name{text-align:center;font-size:30px;font-weight:bold;margin-bottom:6px}
    .sid{text-align:center;font-size:11px;color:#777;margin-bottom:14px}
    .program{text-align:center;font-size:15px;font-weight:bold;margin-bottom:3px}
    .ab{text-align:center;font-size:14px;color:#333;margin-bottom:22px}
    .intro{text-align:center;font-size:11px;color:#444;margin-bottom:14px}
    table{width:100%;border-collapse:collapse;margin-bottom:22px}
    thead tr{background:#1E2D5A}
    thead th{padding:8px 10px;font-size:11px;font-weight:bold;color:#fff;text-align:left}
    thead th.c{text-align:center}
    .date{text-align:center;font-size:11px;color:#444;margin-bottom:3px}
    .unofficial{text-align:center;font-size:10px;color:#666;margin-bottom:0}
    .rule2{border:none;border-top:1px solid #ccc;margin:28px 0 14px}
    .alt-site{font-size:10px;color:#555;margin-bottom:16px}
    .disclaimer{font-size:10px;color:#333;line-height:1.6}
    .disclaimer strong{font-weight:bold}
    .spacer{flex:1}
    .btn{display:inline-block;margin:0 5px 20px;padding:9px 22px;background:#1E2D5A;color:#fff;border:none;border-radius:6px;font-size:12px;cursor:pointer;font-family:Arial}
    .actions{text-align:center;margin-bottom:24px}
  </style>
</head>
<body>
  <div class="no-print actions">
    <button class="btn" onclick="window.print()">🖨 Print / Save as PDF</button>
    <button class="btn" style="background:#555" onclick="window.close()">Close</button>
  </div>

  <div class="logo"><img src="data:image/png;base64,${LOGO_B64}" alt="ADVEX Management School"/></div>

  <div class="title">TRANSCRIPT OF RECORDS</div>
  <hr class="rule"/>

  <div class="name">${student.firstName} ${student.lastName}</div>
  <div class="sid">${student.id}</div>
  <div class="program">Program: ${program?.name||""}</div>
  <div class="ab">${awardBody?.name||"Award Body"} &nbsp;·&nbsp; <span style="font-weight:400;font-size:13px">${program?.framework||"SCQF"}</span></div>

  <div class="intro">This learner is recommended to be awarded credit for the following units:</div>

  <table>
    <thead><tr>
      <th>Unit Title</th>
      <th class="c" style="width:65px">Level</th>
      <th class="c" style="width:65px">Credit</th>
      <th class="c" style="width:55px">%</th>
    </tr></thead>
    <tbody>${unitRows}</tbody>
  </table>

  <div class="date">This transcript was printed on [${printDate}]</div>
  <div class="unofficial">This is an unofficial, system-generated record of the learner's results.</div>

  <div class="spacer"></div>

  <hr class="rule2"/>
  <div class="alt-site">Alternative Assessment Site : ${agency?.name||"Partner"}</div>
  <div class="disclaimer">
    <strong>Disclaimer:</strong> ADVEX provides an online learning platform but does not confer degrees or grant academic credit.
    The awarding and transfer of any credit are strictly at the discretion of the receiving educational institution (award body).
    ADVEX reserves the right to share your learning records with recognized institutions without prior notice.
  </div>
</body>
</html>`;

  const w = window.open("", "_blank", "width=850,height=1100");
  if (!w) { alert("Please allow pop-ups for this site to open the transcript."); return; }
  w.document.write(html);
  w.document.close();
};



/* ─────────────────────── STUDENTS ─────────────────────── */
const StudentsModule = ({ data, setData, onLog, embedded }) => {
  const [search, setSearch] = useState(""); const [statusFilter, setStatusFilter] = useState("All");
  const [modal, setModal] = useState(null); const [selected, setSelected] = useState(null); const [form, setForm] = useState({});
  const [transcriptEnrollment, setTranscriptEnrollment] = useState(null); // for program picker
  const [sortKey, setSortKey] = useState("id"); const [sortDir, setSortDir] = useState("asc");
  const filtered = useMemo(() => {
    let list = data.students;
    if (statusFilter !== "All") list = list.filter(s => s.status === statusFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(s => { const allP = (s.enrollments||[{programId:s.programId}]).map(e=>data.programs?.find(p=>p.id===e.programId)?.name||"").join(" "); return `${s.firstName} ${s.lastName} ${s.id} ${s.email} ${allP}`.toLowerCase().includes(q); }); }
    return [...list].sort((a, b) => { let va = (a[sortKey]||"").toString().toLowerCase(), vb = (b[sortKey]||"").toString().toLowerCase(); return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va); });
  }, [data.students, statusFilter, search, sortKey, sortDir]);
  const openAdd = () => { setForm({ firstName:"",lastName:"",email:"",schoolEmail:"",phone:"",dob:"",gender:"Male",nationality:"",passportNumber:"",address:"",enrollments:[{id:genId("ENR"),programId:(data.programs||[])[0]?.id||"",intake:"",status:"Active",enrollDate:new Date().toISOString().slice(0,10),applicationFee:"",installments:[{amount:"",dueDate:""}]}],status:"Active",agencyId:"",photo:null,documents:[] }); setModal("add"); };
  const openEdit = (s) => {
    const enrollments = (s.enrollments && s.enrollments.length > 0)
      ? s.enrollments.map(e => ({ ...e, applicationFee: e.applicationFee !== undefined ? e.applicationFee : "", installments: (e.installments && e.installments.length > 0) ? e.installments : [{amount:"",dueDate:""}] }))
      : [{id:genId("ENR"),programId:s.programId||"",intake:s.intake||"",status:"Active",enrollDate:s.enrollDate||"",applicationFee:"",installments:[{amount:"",dueDate:""}]}];
    setForm({...s, enrollments}); setSelected(s); setModal("edit");
  };
  const openView = (s) => { setSelected(s); setModal("view"); };
  const save = () => {
    const { totalFee, applicationFee, installments, ...studentFields } = form;
    const enrollments = (form.enrollments||[]).filter(e => e.programId);
    const primaryEnr = enrollments[0] || {};
    const studentBase = { ...studentFields, enrollments, programId: primaryEnr.programId||"", intake: primaryEnr.intake||"" };
    if (modal === "add") {
      const studentId = genId("STU");
      const student = { ...studentBase, id: studentId, enrollDate: primaryEnr.enrollDate||new Date().toISOString().slice(0,10) };
      const newFees = [];
      enrollments.forEach(enr => {
        const progName = data.programs?.find(p=>p.id===enr.programId)?.name || enr.programId;
        if (Number(enr.applicationFee) > 0) {
          newFees.push({ id:genId("FEE"), studentId, enrollmentId:enr.id, programId:enr.programId, description:`Application Fee — ${progName}`, amount:Number(enr.applicationFee), paid:0, dueDate:enr.enrollDate||new Date().toISOString().slice(0,10), paidDate:null, status:"Pending", method:null, receipt:null });
        }
        (enr.installments||[]).forEach((inst,i) => {
          if (Number(inst.amount) > 0) {
            newFees.push({ id:genId("FEE"), studentId, enrollmentId:enr.id, programId:enr.programId, description:`Installment ${i+1} — ${progName}`, amount:Number(inst.amount), paid:0, dueDate:inst.dueDate||"", paidDate:null, status:"Pending", method:null, receipt:null });
          }
        });
      });
      setData(d => ({ ...d, students: [...d.students, student], fees: [...(d.fees||[]), ...newFees] }));
      if (onLog) onLog("Added student", `${studentBase.firstName} ${studentBase.lastName} (${studentId})`);
    } else {
      setData(d => ({ ...d, students: d.students.map(s => s.id === selected.id ? { ...s, ...studentBase } : s) }));
      if (onLog) onLog("Edited student", `${studentBase.firstName} ${studentBase.lastName} (${selected.id})`);
    }
    setModal(null);
  };
  const remove = (id) => {
    if (confirm("Delete this student?")) setData(d => ({
      ...d,
      students: d.students.filter(s => s.id !== id),
      fees: (d.fees||[]).filter(f => f.studentId !== id),
      applications: (d.applications||[]).map(a =>
        a.convertedStudentId === id
          ? { ...a, status: "reviewing", convertedStudentId: null }
          : a
      ),
    }));
  };
  const requestGraduation = (id) => {
    if (!confirm("Request graduation for this student?")) return;
    setData(d => ({ ...d, students: d.students.map(s => s.id === id ? { ...s, status: "Graduation Requested", graduationRequestedAt: new Date().toISOString().slice(0,10) } : s) }));
    const stu = data.students.find(s=>s.id===id);
    if (onLog) onLog("Graduation requested", `${stu?.firstName||""} ${stu?.lastName||""} (${id})`);
    setModal(null);
  };
  const toggleSort = (key) => { if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc"); else { setSortKey(key); setSortDir("asc"); } };
  const agency = (id) => data.agencies.find(a => a.id === id);
  const program = (id) => data.programs?.find(p => p.id === id);
  const programName = (id) => program(id)?.name || "—";
  return (
    <div>
      {!embedded&&(<div className="page-header"><h1>Students</h1><p>Manage student information and enrollment</p></div>)}
      {!modal && (<>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16} /><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)} /></div>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>All</option><option>Active</option><option>Pending</option><option>Graduation Requested</option><option>Graduated</option></select>
        <div style={{flex:1}} />
        <button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={16} />Add Student</button>
      </div>
      <div className="card"><div className="table-wrap"><table><thead><tr>
        <th className="sortable" onClick={()=>toggleSort("id")}>ID {sortKey==="id"&&<Icon name={sortDir==="asc"?"up":"down"} size={12}/>}</th>
        <th className="sortable" onClick={()=>toggleSort("firstName")}>Name {sortKey==="firstName"&&<Icon name={sortDir==="asc"?"up":"down"} size={12}/>}</th>
        <th>Program</th><th>Intake</th><th>Partner</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody>
        {filtered.length === 0 ? <tr><td colSpan={7} className="empty-state">No students found</td></tr> :
        filtered.map(s => (
          <tr key={s.id}>
            <td style={{fontWeight:600,color:"var(--text-primary)"}}>{s.id}</td>
            <td style={{color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</td>
            <td>
              {(() => { const enrs = s.enrollments && s.enrollments.length > 0 ? s.enrollments : [{programId:s.programId,intake:s.intake}]; const first = data.programs?.find(p=>p.id===enrs[0]?.programId)?.name||"—"; return <>{first}{enrs.length > 1 && <span style={{marginLeft:5,fontSize:11,background:"var(--accent-blue-soft,rgba(37,99,235,0.1))",color:"var(--accent-blue)",padding:"1px 6px",borderRadius:4}}>+{enrs.length-1}</span>}</>; })()}
            </td>
            <td>{(() => { const enrs = s.enrollments && s.enrollments.length > 0 ? s.enrollments : [{intake:s.intake}]; return enrs.map(e=>e.intake).filter(Boolean).join(", ")||"—"; })()}</td>
            <td>{agency(s.agencyId)?.name || "—"}</td>
            <td><Badge type={s.status.toLowerCase()}>{s.status}</Badge></td>
            <td><div style={{display:"flex",gap:4}}>
              <button className="btn-icon" title="View" onClick={()=>openView(s)}><Icon name="eye" size={14}/></button>
              <button className="btn-icon" title="Edit" onClick={()=>openEdit(s)}><Icon name="edit" size={14}/></button>
              <button className="btn-icon" title="Delete" onClick={()=>remove(s.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button>
            </div></td>
          </tr>
        ))}
      </tbody></table></div></div>
      </>)}
      {modal === "view" && selected && (
        <PagePanel title={`${selected.firstName} ${selected.lastName}`} onClose={()=>{ setModal(null); setTranscriptEnrollment(null); }} footer={
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",width:"100%"}}>
            {/* Print Student Profile PDF */}
            <button className="btn btn-sm btn-ghost" style={{fontSize:11,display:"flex",alignItems:"center",gap:5}}
              onClick={()=>generateStudentProfilePDF(selected, data)}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              Student Profile PDF
            </button>
            {/* Download docs */}
            {(selected.documents||[]).filter(f=>f.key||f.url).length > 0 && (
              <>
                <div style={{width:1,height:20,background:"var(--border)"}}/>
                <span style={{fontSize:11,color:"var(--text-muted)"}}>Documents:</span>
                {(selected.documents||[]).filter(f=>f.key||f.url).map((f,i)=>(
                  <a key={i} href={f.key?Netlify.getFileUrl(f.key):f.url} download={f.name} target="_blank" rel="noopener noreferrer"
                    className="btn btn-sm btn-ghost" style={{fontSize:11,display:"flex",alignItems:"center",gap:4,maxWidth:140,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}
                    title={`Download: ${f.name}`}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    {f.name.length>18?f.name.slice(0,16)+"…":f.name}
                  </a>
                ))}
                {(selected.documents||[]).filter(f=>f.key||f.url).length > 1 && (
                  <button className="btn btn-sm btn-primary" style={{fontSize:11,display:"flex",alignItems:"center",gap:4}}
                    onClick={async ()=>{
                      const keys = (selected.documents||[]).filter(f=>f.key).map(f=>f.key);
                      if (keys.length === 0) { alert("No Blobs files to zip"); return; }
                      try {
                        const res = await fetch("/api/download-docs",{ method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({keys, filename:`${selected.firstName}_${selected.lastName}_docs`}) });
                        if (!res.ok) throw new Error("ZIP failed");
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a"); a.href=url; a.download=`${selected.firstName}_${selected.lastName}_documents.zip`; a.click();
                        URL.revokeObjectURL(url);
                      } catch(e){ alert("Download failed: "+e.message); }
                    }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    ZIP All
                  </button>
                )}
              </>
            )}
            <div style={{flex:1}}/>
            <button className="btn btn-ghost" onClick={()=>{ setModal(null); setTranscriptEnrollment(null); }}>Close</button>
          </div>
        }>
          <div style={{display:"flex",gap:20,marginBottom:20,alignItems:"flex-start"}}>
            {(selected.photo?.key || selected.photo?.thumbnail || selected.photo?.url) ? <img src={selected.photo.key ? Netlify.getFileUrl(selected.photo.key) : (selected.photo.thumbnail||selected.photo.url)} className="photo-preview" alt="Student" /> : <div className="photo-placeholder" style={{cursor:"default"}}><Icon name="image" size={24}/></div>}
            <div style={{flex:1}}>
              <div style={{fontSize:18,fontWeight:600,color:"var(--text-primary)"}}>{selected.firstName} {selected.lastName}</div>
              <div style={{fontSize:13,color:"var(--text-muted)"}}>{selected.id} &bull; {(() => { const enrs = selected.enrollments && selected.enrollments.length > 0 ? selected.enrollments : [{programId:selected.programId}]; return enrs.map(e=>data.programs?.find(p=>p.id===e.programId)?.name||"").filter(Boolean).join(", ")||"—"; })()}</div>
              <div style={{marginTop:6,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <Badge type={selected.status.toLowerCase()}>{selected.status}</Badge>
                {selected.status === "Active" && <button className="btn btn-sm btn-ghost" onClick={()=>requestGraduation(selected.id)} style={{fontSize:11}}>Request Graduation</button>}
                {selected.status === "Graduation Requested" && <span style={{fontSize:11,color:"var(--accent-amber)"}}>Requested {selected.graduationRequestedAt}</span>}
              </div>
            </div>
          </div>
          <div className="detail-grid">
            {[["Personal Email",selected.email],["School Email",selected.schoolEmail||"—"],["Phone",selected.phone],["Date of Birth",selected.dob],["Gender",selected.gender],["Nationality",selected.nationality],["Passport No.",selected.passportNumber||"—"],["Enrolled",selected.enrollDate],["Partner",agency(selected.agencyId)?.name || "None"]].map(([dt,dd],i)=>(
              <div key={i} className="detail-item"><div className="dt">{dt}</div><div className="dd">{dd}</div></div>
            ))}
            <div className="detail-item" style={{gridColumn:"1/-1"}}><div className="dt">Address</div><div className="dd">{selected.address}</div></div>
          </div>
          <hr className="divider"/>
          <h4 style={{fontSize:14,marginBottom:10}}>Program Enrollments</h4>
          <table style={{width:"100%",marginBottom:8}}>
            <thead><tr><th>Program</th><th>Intake</th><th>Status</th></tr></thead>
            <tbody>
              {(selected.enrollments && selected.enrollments.length > 0 ? selected.enrollments : [{programId:selected.programId,intake:selected.intake,status:"Active"}]).map((e,i)=>(
                <tr key={i}>
                  <td style={{color:"var(--text-primary)",fontWeight:500}}>{data.programs?.find(p=>p.id===e.programId)?.name||"—"}</td>
                  <td>{e.intake||"—"}</td>
                  <td><Badge type={(e.status||"active").toLowerCase()}>{e.status||"Active"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr className="divider" />
          <h4 style={{fontSize:14,marginBottom:12,display:"flex",alignItems:"center",gap:8}}><Icon name="fees" size={16}/>Fee Records by Program</h4>
          {(()=>{
            const stuFees = data.fees.filter(f=>f.studentId===selected.id);
            const totalAmt = stuFees.reduce((s,f)=>s+f.amount,0);
            const totalPaid = stuFees.reduce((s,f)=>s+f.paid,0);
            const outstanding = totalAmt - totalPaid;
            return (
              <>
                {stuFees.length > 0 && (
                  <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap"}}>
                    <div style={{flex:1,minWidth:120,padding:"10px 14px",background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:10}}>
                      <div style={{fontSize:11,color:"var(--accent-amber)",fontWeight:600,marginBottom:2}}>ยอดค้างจ่าย (ลูกหนี้)</div>
                      <div style={{fontSize:20,fontWeight:700,color:outstanding>0?"var(--accent-amber)":"var(--accent-emerald)"}}>{formatCurrency(outstanding)}</div>
                    </div>
                    <div style={{flex:1,minWidth:120,padding:"10px 14px",background:"rgba(16,185,129,0.07)",border:"1px solid rgba(16,185,129,0.2)",borderRadius:10}}>
                      <div style={{fontSize:11,color:"var(--accent-emerald)",fontWeight:600,marginBottom:2}}>ชำระแล้ว</div>
                      <div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(totalPaid)}</div>
                    </div>
                    <div style={{flex:1,minWidth:120,padding:"10px 14px",background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:10}}>
                      <div style={{fontSize:11,color:"var(--text-muted)",fontWeight:600,marginBottom:2}}>ยอดรวมทั้งหมด</div>
                      <div style={{fontSize:20,fontWeight:700,color:"var(--text-primary)"}}>{formatCurrency(totalAmt)}</div>
                    </div>
                  </div>
                )}
                {stuFees.length === 0 && <p className="text-sm" style={{color:"var(--text-muted)"}}>No fee records yet</p>}
                {(()=>{
                  if (stuFees.length === 0) return null;
                  const groups = {};
                  stuFees.forEach(f => { const key = f.programId || "__general__"; if (!groups[key]) groups[key] = []; groups[key].push(f); });
                  return Object.entries(groups).map(([progId, gFees]) => {
                    const prog = data.programs?.find(p=>p.id===progId);
                    const gTotal = gFees.reduce((s,f)=>s+f.amount,0);
                    const gPaid  = gFees.reduce((s,f)=>s+f.paid,0);
                    return (
                      <div key={progId} style={{marginBottom:16}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                          <span style={{fontSize:13,fontWeight:600,color:"var(--text-primary)"}}>{prog?.name||"General"}</span>
                          <span style={{fontSize:12,color:gTotal-gPaid>0?"var(--accent-rose)":"var(--accent-emerald)"}}>Paid {formatCurrency(gPaid)} / {formatCurrency(gTotal)}</span>
                        </div>
                        <table style={{width:"100%"}}><thead><tr><th>Description</th><th>Amount</th><th>Paid</th><th>Due</th><th>Status</th></tr></thead><tbody>
                          {gFees.map(f=>(<tr key={f.id}><td>{f.description}</td><td>{formatCurrency(f.amount)}</td><td>{formatCurrency(f.paid)}</td><td style={{fontSize:12,color:f.status==="Overdue"?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate||"—"}</td><td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td></tr>))}
                        </tbody></table>
                      </div>
                    );
                  });
                })()}
              </>);
          })()}
          <hr className="divider" />
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <h4 style={{fontSize:14,display:"flex",alignItems:"center",gap:8}}><Icon name="file" size={16}/>Documents ({(selected.documents||[]).length})</h4>
            {(selected.documents||[]).filter(f=>f.url).length > 1 && (
              <button className="btn btn-sm btn-ghost" style={{fontSize:11,display:"flex",alignItems:"center",gap:5}}
                onClick={()=>{ selected.documents.filter(f=>f.key||f.url).forEach((f,i)=>setTimeout(()=>window.open(f.key?Netlify.getFileUrl(f.key):f.url,"_blank"),i*300)); }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Open All Files
              </button>
            )}
          </div>
          {(selected.documents||[]).length === 0 ? <p className="text-sm" style={{color:"var(--text-muted)"}}>No documents uploaded</p> :
          <div className="file-list">
            {selected.documents.map((f, i) => (
              <div key={i} className="file-item">
                {f.thumbnail ? <img src={f.thumbnail} className="file-thumb" alt="" /> : <div className="file-icon"><Icon name="file" size={20} /></div>}
                <div className="file-info">
                  <div className="file-name">{f.name}</div>
                  <div className="file-size">{formatFileSize(f.size)} &bull; {f.uploadedAt ? new Date(f.uploadedAt).toLocaleDateString() : "—"}</div>
                </div>
                <div className="file-actions" style={{display:"flex",gap:4}}>
                  {(f.key||f.url) && <a href={f.key?Netlify.getFileUrl(f.key):f.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View file"><Icon name="eye" size={14} /></a>}
                  {(f.key||f.url) && <a href={f.key?Netlify.getFileUrl(f.key):f.url} download={f.name} className="btn-icon" title="Download" style={{color:"var(--accent-blue)"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></a>}
                </div>
              </div>
            ))}
          </div>}
          <hr className="divider" />
          <h4 style={{fontSize:14,marginBottom:12}}>Results</h4>
          {data.results.filter(r=>r.studentId===selected.id).length === 0 ? <p className="text-sm" style={{color:"var(--text-muted)"}}>No results</p> :
          <table><thead><tr><th>Program</th><th>Unit</th><th>Type</th><th>Score</th><th>Grade</th><th>Date</th></tr></thead><tbody>
            {data.results.filter(r=>r.studentId===selected.id).map(r=>{ const prg=data.programs?.find(p=>p.id===r.programId); const unt=(data.units||[]).find(u=>u.id===r.unitId)||prg?.units?.find(u=>u.id===r.unitId); const role=(prg?.programUnits||[]).find(pu=>pu.unitId===r.unitId)?.role||unt?.type||""; return (<tr key={r.id}><td>{prg?.name||"—"}</td><td>{unt?.name||"—"}</td><td style={{fontSize:11,color:"var(--text-muted)"}}>{role}</td><td style={{fontWeight:600}}>{r.score?`${r.score}%`:"—"}</td><td><Badge type={r.grade.toLowerCase()}>{r.grade}</Badge></td><td>{r.date}</td></tr>); })}
          </tbody></table>}
        </PagePanel>
      )}
      {(modal === "add" || modal === "edit") && (
        <PagePanel title={modal === "add" ? "Add Student" : "Edit Student"} onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
          <div style={{display:"flex",gap:20,marginBottom:20,alignItems:"flex-start"}}>
            <PhotoUpload photo={form.photo||null} onChange={p=>setForm(f=>({...f,photo:p}))} />
            <div style={{flex:1}}>
              <div style={{fontSize:13,color:"var(--text-secondary)",marginBottom:4,fontWeight:500}}>Student Photo</div>
              <div style={{fontSize:12,color:"var(--text-muted)"}}>Upload a passport-style photo. Max 2MB, JPG/PNG.</div>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>First Name</label><input value={form.firstName||""} onChange={e=>setForm(f=>({...f,firstName:e.target.value}))} /></div>
            <div className="form-group"><label>Last Name</label><input value={form.lastName||""} onChange={e=>setForm(f=>({...f,lastName:e.target.value}))} /></div>
            <div className="form-group"><label>Personal Email</label><input value={form.email||""} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="e.g. student@gmail.com" /></div>
            <div className="form-group"><label>School Email <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(for Moodle)</span></label><input value={form.schoolEmail||""} onChange={e=>setForm(f=>({...f,schoolEmail:e.target.value}))} placeholder="e.g. name@campus.advex.ac.th" /></div>
            <div className="form-group"><label>Phone</label><input value={form.phone||""} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} /></div>
            <div className="form-group"><label>Date of Birth</label><input type="date" value={form.dob||""} onChange={e=>setForm(f=>({...f,dob:e.target.value}))} /></div>
            <div className="form-group"><label>Gender</label><select value={form.gender||"Male"} onChange={e=>setForm(f=>({...f,gender:e.target.value}))}><option>Male</option><option>Female</option><option>Other</option></select></div>
            <div className="form-group"><label>Nationality</label><input value={form.nationality||""} onChange={e=>setForm(f=>({...f,nationality:e.target.value}))} /></div>
            <div className="form-group"><label>Passport Number</label><input value={form.passportNumber||""} onChange={e=>setForm(f=>({...f,passportNumber:e.target.value}))} placeholder="e.g. AB1234567" /></div>
            <div className="form-group"><label>Status</label><select value={form.status||"Active"} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Active</option><option>Pending</option><option>Graduation Requested</option><option>Graduated</option><option>Withdrawn</option></select></div>
            <div className="form-group"><label>Partner</label><select value={form.agencyId||""} onChange={e=>setForm(f=>({...f,agencyId:e.target.value}))}><option value="">None</option>{data.agencies.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="form-group full"><label>Address</label><textarea value={form.address||""} onChange={e=>setForm(f=>({...f,address:e.target.value}))} /></div>
          </div>

          <hr className="divider"/>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <h4 style={{fontSize:14,margin:0}}>Program Enrollments & Fees</h4>
            <button className="btn btn-sm btn-ghost" onClick={()=>setForm(f=>({...f,enrollments:[...(f.enrollments||[]),{id:genId("ENR"),programId:"",intake:"",status:"Active",enrollDate:new Date().toISOString().slice(0,10),applicationFee:"",installments:[{amount:"",dueDate:""}]}]}))}><Icon name="plus" size={12}/>Add Program</button>
          </div>
          {(form.enrollments||[]).map((enr,i)=>{
            const progName = data.programs?.find(p=>p.id===enr.programId)?.name||`Program ${i+1}`;
            const updateEnr = (patch) => { const enrs=[...(form.enrollments||[])]; enrs[i]={...enrs[i],...patch}; setForm(f=>({...f,enrollments:enrs})); };
            const instTotal = (enr.installments||[]).reduce((s,ins)=>s+Number(ins.amount||0),0);
            const appFee = Number(enr.applicationFee||0);
            return (
              <div key={enr.id||i} style={{border:"0.5px solid var(--border2)",borderRadius:10,marginBottom:12,overflow:"hidden"}}>
                {/* Enrollment header row */}
                <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:8,padding:"10px 12px",background:"var(--bg-surface)",alignItems:"center"}}>
                  <select value={enr.programId||""} onChange={e=>updateEnr({programId:e.target.value})} style={{padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                    <option value="">Select program...</option>
                    {(data.programs||[]).filter(p => { const ab = (data.awardBodies||[]).find(a=>a.id===p.awardBodyId); return !ab || ab.status !== "Inactive"; }).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  {(()=>{
                    const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                    const curYear=new Date().getFullYear();
                    const years=Array.from({length:10},(_,i)=>(curYear-2+i));
                    const parts=(enr.intake||"").split("-");
                    const selYear=parts[0]||"";
                    const selMonth=parts[1]||"";
                    const selStyle={padding:"8px 6px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)",flex:1};
                    const setIntake=(y,m)=>updateEnr({intake:(y&&m)?`${y}-${m}`:y||m||""});
                    return (
                      <div style={{display:"flex",gap:4}}>
                        <select value={selMonth} onChange={e=>setIntake(selYear,e.target.value)} style={selStyle}>
                          <option value="">Month</option>
                          {months.map(m=><option key={m} value={m}>{m}</option>)}
                        </select>
                        <select value={selYear} onChange={e=>setIntake(e.target.value,selMonth)} style={selStyle}>
                          <option value="">Year</option>
                          {years.map(y=><option key={y} value={y}>{y}</option>)}
                        </select>
                      </div>
                    );
                  })()}
                  <select value={enr.status||"Active"} onChange={e=>updateEnr({status:e.target.value})} style={{padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                    <option>Active</option><option>Pending</option><option>Completed</option><option>Withdrawn</option>
                  </select>
                  {(form.enrollments||[]).length > 1
                    ? <button className="btn-icon" onClick={()=>setForm(f=>({...f,enrollments:(f.enrollments||[]).filter((_,j)=>j!==i)}))} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button>
                    : <div style={{width:24}}/>}
                </div>
                {/* Per-enrollment fee section */}
                <div style={{padding:"12px 14px",background:"var(--bg-raised,var(--raised))",borderTop:"0.5px solid var(--border)"}}>
                  <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.04em"}}>Fee Scheme — {progName}</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                    <div>
                      <label style={{fontSize:12,color:"var(--text-secondary)",display:"block",marginBottom:4}}>Application Fee (฿)</label>
                      <input type="number" value={enr.applicationFee||""} onChange={e=>updateEnr({applicationFee:e.target.value})} placeholder="0" style={{width:"100%",padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
                    </div>
                    <div style={{display:"flex",alignItems:"flex-end",paddingBottom:2}}>
                      <span style={{fontSize:12,color:"var(--text-muted)"}}>
                        {(appFee + instTotal) > 0 ? `Total: ฿${(appFee+instTotal).toLocaleString()}` : "Enter amounts below"}
                      </span>
                    </div>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                    <span style={{fontSize:12,color:"var(--text-secondary)",fontWeight:500}}>Installments</span>
                    <button className="btn btn-sm btn-ghost" onClick={()=>updateEnr({installments:[...(enr.installments||[]),{amount:"",dueDate:""}]})} style={{fontSize:11}}><Icon name="plus" size={11}/>Add</button>
                  </div>
                  {(enr.installments||[]).map((inst,j)=>(
                    <div key={j} style={{display:"flex",gap:8,marginBottom:6,alignItems:"center"}}>
                      <span style={{fontSize:11,color:"var(--text-muted)",minWidth:18,textAlign:"right"}}>{j+1}.</span>
                      <input type="number" placeholder="Amount ฿" value={inst.amount||""} onChange={e=>{const ins=[...(enr.installments||[])];ins[j]={...ins[j],amount:e.target.value};updateEnr({installments:ins});}} style={{flex:1,padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
                      <input type="date" value={inst.dueDate||""} onChange={e=>{const ins=[...(enr.installments||[])];ins[j]={...ins[j],dueDate:e.target.value};updateEnr({installments:ins});}} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
                      {(enr.installments||[]).length > 1 && <button className="btn-icon" onClick={()=>updateEnr({installments:(enr.installments||[]).filter((_,k)=>k!==j)})} style={{color:"var(--accent-rose)",flexShrink:0}}><Icon name="trash" size={13}/></button>}
                    </div>
                  ))}
                  {i===0 && <div style={{fontSize:11,color:"var(--text-muted)",marginTop:6}}>★ Primary program — fees above apply to billing reports.</div>}
                </div>
              </div>
            );
          })}
          {(form.enrollments||[]).length === 0 && <div style={{fontSize:12,color:"var(--accent-rose)",marginBottom:8}}>At least one program enrollment is required.</div>}

          <hr className="divider" />
          <FileUpload
            files={form.documents||[]}
            onChange={docs=>setForm(f=>({...f,documents:docs}))}
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            label="Documents (Passport, Visa, Certificates, etc.)"
            hint="PDF, Word, Images — up to 5MB each"
          />
        </PagePanel>
      )}
    </div>
  );
};

/* ─────────────────────── FEES ─────────────────────── */
/* ─────────────────────── TRANSCRIPT MODULE ─────────────────────── */
const TranscriptModule = ({ data, onBack }) => {
  const [programFilter, setProgramFilter] = useState("All");
  const [agencyFilter, setAgencyFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [downloading, setDownloading] = useState(null); // studentId being downloaded

  // Derive rows — one row per student×program combination (from enrollments + results)
  const rows = useMemo(() => {
    const rowsMap = new Map();
    data.students.forEach(s => {
      // From enrollments
      const enrs = (s.enrollments && s.enrollments.length > 0)
        ? s.enrollments
        : [{ programId: s.programId, intake: s.intake, status: s.status||"Active" }];
      enrs.filter(e => e.programId).forEach(e => {
        const key = `${s.id}::${e.programId}`;
        if (!rowsMap.has(key)) rowsMap.set(key, { student: s, enrollment: e });
      });
      // Also cover programs referenced in results (catches results entered without matching enrollment)
      const resultProgramIds = [...new Set((data.results||[]).filter(r=>r.studentId===s.id&&r.programId).map(r=>r.programId))];
      resultProgramIds.forEach(programId => {
        const key = `${s.id}::${programId}`;
        if (!rowsMap.has(key)) rowsMap.set(key, { student: s, enrollment: { programId, intake: s.intake, status: s.status||"Active" } });
      });
    });
    return [...rowsMap.values()].map(({ student: s, enrollment: e }) => {
      const prog = data.programs?.find(p => p.id === e.programId);
      const agency = data.agencies?.find(a => a.id === s.agencyId);
      const results = (data.results||[]).filter(r => r.studentId === s.id && r.programId === e.programId);
      return { student: s, enrollment: e, prog, agency, results };
    });
  }, [data]);

  const filtered = useMemo(() => {
    let list = rows;
    if (programFilter !== "All") list = list.filter(r => r.enrollment.programId === programFilter);
    if (agencyFilter !== "All")  list = list.filter(r => r.student.agencyId === agencyFilter);
    if (statusFilter !== "All")  list = list.filter(r => r.student.status === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(r => `${r.student.firstName} ${r.student.lastName} ${r.student.id}`.toLowerCase().includes(q));
    }
    return list;
  }, [rows, programFilter, agencyFilter, statusFilter, search]);

  const handleDownload = (row) => {
    const key = row.student.id + row.enrollment.programId;
    setDownloading(key);
    // generateTranscript now calls getBuffer with a callback — clear state after a short delay
    generateTranscript(row.student, row.enrollment, data);
    setTimeout(() => setDownloading(null), 2000);
  };

  const handleDownloadAll = () => {
    filtered.forEach((row, i) => {
      setTimeout(() => generateTranscript(row.student, row.enrollment, data), i * 600);
    });
  };

  return (
    <div>
      <div className="page-header">
        {onBack && <button className="btn btn-ghost btn-sm" onClick={onBack} style={{marginBottom:8,fontSize:12}}>← Back to Reports</button>}
        <h1>Transcript Report</h1>
        <p>Filter students and download transcripts as PDF</p>
      </div>

      <div className="stat-grid" style={{marginBottom:20}}>
        <div className="stat-card stat-blue"><div className="label">Showing</div><div className="value">{filtered.length}</div><div className="sub">of {rows.length} enrollments</div></div>
        <div className="stat-card stat-emerald"><div className="label">Programs</div><div className="value">{new Set(filtered.map(r=>r.enrollment.programId)).size}</div></div>
        <div className="stat-card stat-violet"><div className="label">Partners</div><div className="value">{new Set(filtered.map(r=>r.student.agencyId).filter(Boolean)).size}</div></div>
        <div className="stat-card stat-amber"><div className="label">With Results</div><div className="value">{filtered.filter(r=>r.results.length>0).length}</div></div>
      </div>

      {/* Filters */}
      <div className="toolbar" style={{flexWrap:"wrap",gap:8,marginBottom:16}}>
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search student name or ID..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={programFilter} onChange={e=>setProgramFilter(e.target.value)}>
          <option value="All">All Programs</option>
          {(data.programs||[]).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="filter-select" value={agencyFilter} onChange={e=>setAgencyFilter(e.target.value)}>
          <option value="All">All Partners</option>
          {(data.agencies||[]).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {["Active","Pending","Graduated","Withdrawn"].map(s=><option key={s}>{s}</option>)}
        </select>
        <div style={{flex:1}}/>
        {filtered.length > 0 && (
          <button className="btn btn-primary" onClick={handleDownloadAll}>
            <Icon name="download" size={15}/>
            Download All ({filtered.length}) PDFs
          </button>
        )}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Program</th>
                <th>Intake</th>
                <th>Partner</th>
                <th>Status</th>
                <th>Results</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="empty-state">No students match your filters</td></tr>
              ) : filtered.map((row, i) => {
                const key = row.student.id + row.enrollment.programId;
                const isLoading = downloading === key;
                return (
                  <tr key={i}>
                    <td>
                      <div style={{fontWeight:500,color:"var(--text-primary)"}}>{row.student.firstName} {row.student.lastName}</div>
                      <div style={{fontSize:11,color:"var(--text-muted)"}}>{row.student.id}</div>
                    </td>
                    <td style={{fontSize:13,color:"var(--text-secondary)"}}>{row.prog?.name||"—"}</td>
                    <td style={{fontSize:12,color:"var(--text-muted)"}}>{row.enrollment.intake||"—"}</td>
                    <td style={{fontSize:12,color:"var(--text-secondary)"}}>{row.agency?.name||"—"}</td>
                    <td><Badge type={row.student.status.toLowerCase()}>{row.student.status}</Badge></td>
                    <td style={{textAlign:"center",fontSize:12}}>
                      {row.results.length > 0
                        ? <span style={{color:"var(--accent-emerald)",fontWeight:600}}>{row.results.length} unit{row.results.length!==1?"s":""}</span>
                        : <span style={{color:"var(--text-muted)"}}>—</span>}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={()=>handleDownload(row)}
                        disabled={isLoading}
                        style={{fontSize:11,minWidth:80}}
                      >
                        {isLoading ? "Saving..." : "⬇ PDF"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────── REPORTS HUB ─────────────────────── */
const ReportsHub = ({ onNavigate }) => {
  const reports = [
    {
      key: "feeReport",
      title: "Fee Report",
      desc: "Outstanding balances, payment status and next due dates per student. Filter by program, partner and status.",
      icon: "fees",
      color: "var(--accent-emerald)",
      bg: "var(--accent-emerald-soft)",
    },
    {
      key: "transcripts",
      title: "Transcript",
      desc: "Generate and download student transcripts as PDF. Filter by student, program or partner.",
      icon: "award",
      color: "var(--accent-blue)",
      bg: "var(--accent-blue-soft)",
    },
    {
      key: "partnerPayment",
      title: "Partner Payment Schedule",
      desc: "Print a full PDF report of all partner payment schedules — outstanding balances, due dates, and status.",
      icon: "agency",
      color: "var(--accent-amber)",
      bg: "var(--accent-amber-soft)",
    },
    {
      key: "studentPayment",
      title: "Student Payment Detail",
      desc: "Per-student payment breakdown by program — installments, paid/outstanding amounts, and due dates. Print individual PDF reports.",
      icon: "fees",
      color: "var(--accent-violet)",
      bg: "rgba(139,92,246,0.1)",
    },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>Reports</h1>
        <p>Select a report to view or download</p>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:20,marginTop:8}}>
        {reports.map(r => (
          <button
            key={r.key}
            onClick={() => onNavigate(r.key)}
            style={{
              background:"var(--bg-card)",
              border:"1px solid var(--border)",
              borderRadius:12,
              padding:"28px 24px",
              textAlign:"left",
              cursor:"pointer",
              transition:"border-color 0.15s, box-shadow 0.15s",
              display:"flex",
              flexDirection:"column",
              gap:12,
              fontFamily:"var(--font-body)",
            }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor=r.color;e.currentTarget.style.boxShadow=`0 4px 16px rgba(0,0,0,0.08)`;}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor="var(--border)";e.currentTarget.style.boxShadow="none";}}
          >
            <div style={{width:44,height:44,borderRadius:10,background:r.bg,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Icon name={r.icon} size={22} style={{color:r.color}}/>
            </div>
            <div>
              <div style={{fontSize:16,fontWeight:600,color:"var(--text-primary)",marginBottom:6}}>{r.title}</div>
              <div style={{fontSize:13,color:"var(--text-secondary)",lineHeight:1.6}}>{r.desc}</div>
            </div>
            <div style={{fontSize:12,color:r.color,fontWeight:500,marginTop:4}}>Open report →</div>
          </button>
        ))}
      </div>
    </div>
  );
};

// ─── Moodle Sync Module ────────────────────────────────────────────────────
const MoodleSyncModule = ({ data, setData, embedded }) => {
  const [moodleUrl, setMoodleUrl] = useState(localStorage.getItem("moodleUrl")||"");
  const [moodleToken, setMoodleToken] = useState(localStorage.getItem("moodleToken")||"");
  const [configSaved, setConfigSaved] = useState(!!(localStorage.getItem("moodleUrl")&&localStorage.getItem("moodleToken")));
  const [pulling, setPulling] = useState(false);
  const [pullResults, setPullResults] = useState(null); // { unitId, unitName, rows:[{studentId,studentName,email,moodleScore,currentScore,match}] }
  const [selectedUnit, setSelectedUnit] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [editedScores, setEditedScores] = useState({}); // index → overridden score
  const [unitSearch, setUnitSearch] = useState("");
  const [unitDropdownOpen, setUnitDropdownOpen] = useState(false);
  const [pullMode, setPullMode] = useState("search"); // "search" | "courseId"
  const [manualCourseId, setManualCourseId] = useState("");
  const [manualUnitIds, setManualUnitIds] = useState(new Set()); // multi-select
  const [manualUnitSearch, setManualUnitSearch] = useState("");
  // --- Import Students from Moodle ---
  const [importCourseId, setImportCourseId] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importPreview, setImportPreview] = useState(null); // [{moodleId,fullname,firstname,lastname,email,alreadyInIMS,selected}]
  const [importError, setImportError] = useState("");
  const [importDone, setImportDone] = useState(false);
  // --- Import School Emails via CSV ---
  const [csvError, setCsvError] = useState("");
  const [csvPreview, setCsvPreview] = useState(null); // [{studentId,name,currentEmail,newEmail,found}]
  const [csvDone, setCsvDone] = useState(false);

  const linkedUnits = (data.units||[]).filter(u => u.moodleCourseId);

  const saveConfig = () => {
    if (!moodleUrl.trim()||!moodleToken.trim()) { setError("Please enter both Moodle URL and token."); return; }
    localStorage.setItem("moodleUrl", moodleUrl.trim().replace(/\/+$/,""));
    localStorage.setItem("moodleToken", moodleToken.trim());
    setConfigSaved(true);
    setError("");
  };

  const callMoodle = async (wsfunction, params={}) => {
    const base = localStorage.getItem("moodleUrl");
    const token = localStorage.getItem("moodleToken");
    const url = `${base}/webservice/rest/server.php`;
    const body = new URLSearchParams({ wstoken: token, moodlewsrestformat: "json", wsfunction, ...params });
    const res = await fetch(url, { method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"}, body });
    const json = await res.json();
    if (json.exception) throw new Error(json.message || json.exception);
    return json;
  };

  const pullGrades = async () => {
    let unit, moodleCourseIdToUse;
    if (pullMode === "courseId") {
      if (!manualCourseId.trim()) { setError("Please enter a Moodle Course ID."); return; }
      if (manualUnitIds.size === 0) { setError("Please select at least one IMS unit to save grades to."); return; }
      // Use first selected unit just for name/display; all unitIds saved in pullResults
      const firstUnitId = [...manualUnitIds][0];
      unit = (data.units||[]).find(u=>u.id===firstUnitId);
      if (!unit) { setError("Unit not found."); return; }
      moodleCourseIdToUse = manualCourseId.trim();
    } else {
      if (!selectedUnit) { setError("Please select a unit first."); return; }
      unit = (data.units||[]).find(u=>u.id===selectedUnit);
      if (!unit?.moodleCourseId) { setError("This unit has no Moodle Course ID set."); return; }
      moodleCourseIdToUse = unit.moodleCourseId;
    }
    setPulling(true); setError(""); setPullResults(null); setConfirmed(false);
    try {
      // Step 1: Get enrolled users to build userId → email map
      const enrolled = await callMoodle("core_enrol_get_enrolled_users", {
        courseid: moodleCourseIdToUse,
      });
      // enrolled = [{ id, fullname, email, ... }]
      const userEmailMap = {};
      (enrolled||[]).forEach(u => {
        if (u.id && u.email) userEmailMap[u.id] = u.email.toLowerCase();
      });

      // Step 2: Get grades for the course
      const grades = await callMoodle("gradereport_user_get_grade_items", {
        courseid: moodleCourseIdToUse,
      });
      const userGrades = grades.usergrades || [];

      const rows = userGrades.map(ug => {
        // Get email from our userId→email map (reliable source)
        const email = userEmailMap[ug.userid] || (ug.useremail||"").toLowerCase();

        // Guard: never match on empty email
        const student = email ? (data.students||[]).find(s => {
          const se = (s.schoolEmail||"").toLowerCase();
          const pe = (s.email||"").toLowerCase();
          // Only match if the IMS email field is non-empty
          return (se && se===email) || (pe && pe===email);
        }) : null;

        // Course total: find itemtype=course, fallback to last item (usually course total)
        const courseGrade = (ug.gradeitems||[]).find(g=>g.itemtype==="course")
          || [...(ug.gradeitems||[])].reverse().find(g=>g.gradeformatted&&g.gradeformatted!=="-");
        const raw = courseGrade?.gradeformatted;
        // gradeformatted can be "81.25", "-", or empty — parse safely
        const moodleScore = raw && raw!=="-" ? Math.round(parseFloat(raw)) : null;

        const existing = student ? (data.results||[]).find(r=>r.studentId===student.id&&r.unitId===unit.id) : null;
        return {
          moodleEmail: email,
          moodleName: ug.userfullname||"",
          studentId: student?.id||null,
          studentName: student ? `${student.firstName} ${student.lastName}` : null,
          matchedBy: student ? ((student.schoolEmail||"").toLowerCase()===email?"school email":"personal email") : null,
          moodleScore,
          currentScore: existing?.score||null,
          resultId: existing?.id||null,
        };
      }).filter(r=>r.moodleScore!==null);

      const unitIds = pullMode === "courseId" ? [...manualUnitIds] : [unit.id];
      setPullResults({ unitIds, unitId: unit.id, unitName: unit.name, moodleCourseId: moodleCourseIdToUse, rows });
      setEditedScores({});
    } catch(e) {
      setError("Moodle API error: "+e.message);
    }
    setPulling(false);
  };

  const confirmImport = () => {
    if (!pullResults) return;
    const matched = pullResults.rows.filter(r=>r.studentId&&r.moodleScore!==null);
    const unitIds = pullResults.unitIds || [pullResults.unitId];
    setData(d => {
      let results = [...(d.results||[])];
      unitIds.forEach(uid => {
        matched.forEach((r, i) => {
          const finalScore = editedScores[i] !== undefined ? Number(editedScores[i]) : r.moodleScore;
          const autoGrade = finalScore>=80?"Distinction":finalScore>=60?"Merit":finalScore>=50?"Pass":"Fail";
          const existingIdx = results.findIndex(res=>res.studentId===r.studentId&&res.unitId===uid);
          if (existingIdx>=0) {
            results[existingIdx] = {...results[existingIdx], score: finalScore, grade: autoGrade, moodleSynced: true, moodleSyncDate: new Date().toISOString().slice(0,10)};
          } else {
            results.push({ id: genId("RES"), studentId: r.studentId, unitId: uid, programId: "", grade: autoGrade, score: finalScore, moodleSynced: true, moodleSyncDate: new Date().toISOString().slice(0,10), date: new Date().toISOString().slice(0,10) });
          }
        });
      });
      return { ...d, results };
    });
    setConfirmed(true);
  };

  const cardStyle = { background:"var(--bg-surface)", border:"1px solid var(--border)", borderRadius:10, padding:"18px 20px", marginBottom:18 };
  const inputStyle = { padding:"9px 12px", background:"var(--bg-input)", border:"1px solid var(--border)", borderRadius:6, color:"var(--text-primary)", fontSize:13, width:"100%", boxSizing:"border-box" };

  return (
    <div>
{!embedded&&(<div className="page-header">
        <h1>Moodle Sync</h1>
        <p>Pull exam results from Moodle into IMS — review before saving</p>
      </div>)}
      

      {/* Config card */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:12,display:"flex",alignItems:"center",gap:8}}>
          <span>⚙️</span> Moodle Connection
          {configSaved && <span style={{fontSize:11,background:"rgba(34,197,94,0.12)",color:"var(--accent-green,#22c55e)",borderRadius:4,padding:"2px 8px",fontWeight:600}}>✓ Configured</span>}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr auto",gap:10,alignItems:"end"}}>
          <div>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>Moodle Site URL</div>
            <input style={inputStyle} value={moodleUrl} onChange={e=>setMoodleUrl(e.target.value)} placeholder="https://moodle.advex.ac.th" />
          </div>
          <div>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>API Token <span style={{fontSize:11}}>(from Moodle Admin)</span></div>
            <input style={inputStyle} type="password" value={moodleToken} onChange={e=>setMoodleToken(e.target.value)} placeholder="Paste token here..." />
          </div>
          <button className="btn btn-primary" onClick={saveConfig} style={{whiteSpace:"nowrap",height:38}}>Save Config</button>
        </div>
        <div style={{fontSize:11,color:"var(--text-muted)",marginTop:8}}>Token is stored locally in your browser only — never sent to any server except your Moodle site.</div>
      </div>



      {/* Pull grades card */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:12}}>📥 Pull Grades from Moodle</div>

        {/* Mode Toggle */}
        <div style={{display:"flex",gap:0,marginBottom:14,background:"var(--bg-input)",borderRadius:7,padding:3,width:"fit-content",border:"1px solid var(--border)"}}>
          {[["search","🔍 Search by Name"],["courseId","# Enter Course ID"]].map(([m,label])=>(
            <button key={m} onClick={()=>{setPullMode(m);setError("");setPullResults(null);setConfirmed(false);}}
              style={{padding:"5px 14px",fontSize:12,fontWeight:pullMode===m?600:400,borderRadius:5,border:"none",cursor:"pointer",
                background:pullMode===m?"var(--accent-blue)":"transparent",
                color:pullMode===m?"#fff":"var(--text-muted)",transition:"all 0.15s"}}>
              {label}
            </button>
          ))}
        </div>

        {pullMode === "search" && linkedUnits.length === 0 ? (
          <div style={{fontSize:13,color:"var(--text-muted)",padding:"12px 0"}}>
            No units have a Moodle Course ID set yet. Go to <strong>Programs → Manage Units</strong> and enter the Moodle Course ID for each unit.
          </div>
        ) : (
          <>
            <div style={{display:"flex",gap:10,alignItems:"flex-start",marginBottom:14}}>
              <div style={{flex:1,maxWidth:400,position:"relative"}}>
                <div style={{position:"relative"}}>
                  <input
                    style={{...inputStyle,paddingRight:32,cursor:"pointer"}}
                    placeholder="Search units..."
                    value={unitSearch}
                    onChange={e=>{setUnitSearch(e.target.value);setUnitDropdownOpen(true);}}
                    onFocus={()=>setUnitDropdownOpen(true)}
                    onBlur={()=>setTimeout(()=>setUnitDropdownOpen(false),150)}
                  />
                  <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",color:"var(--text-muted)",pointerEvents:"none",fontSize:11}}>▾</span>
                </div>
                {selectedUnit && !unitDropdownOpen && (
                  <div style={{fontSize:12,marginTop:4,color:"var(--accent-blue)",fontWeight:500}}>
                    ✓ {linkedUnits.find(u=>u.id===selectedUnit)?.name} (Moodle ID: {linkedUnits.find(u=>u.id===selectedUnit)?.moodleCourseId})
                    <button onClick={()=>{setSelectedUnit("");setUnitSearch("");setPullResults(null);setConfirmed(false);}} style={{marginLeft:6,fontSize:11,color:"var(--text-muted)",background:"none",border:"none",cursor:"pointer"}}>✕ clear</button>
                  </div>
                )}
                {unitDropdownOpen && (
                  <div style={{position:"absolute",top:"100%",left:0,right:0,background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:8,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",zIndex:200,maxHeight:240,overflowY:"auto",marginTop:2}}>
                    {linkedUnits.filter(u=>!unitSearch||u.name.toLowerCase().includes(unitSearch.toLowerCase())||String(u.moodleCourseId).includes(unitSearch)).length === 0 ? (
                      <div style={{padding:"10px 14px",fontSize:13,color:"var(--text-muted)"}}>No units match "{unitSearch}"</div>
                    ) : (
                      linkedUnits.filter(u=>!unitSearch||u.name.toLowerCase().includes(unitSearch.toLowerCase())||String(u.moodleCourseId).includes(unitSearch)).map(u=>(
                        <div key={u.id}
                          onMouseDown={()=>{setSelectedUnit(u.id);setUnitSearch(u.name);setUnitDropdownOpen(false);setPullResults(null);setConfirmed(false);setEditedScores({});}}
                          style={{padding:"9px 14px",cursor:"pointer",fontSize:13,borderBottom:"1px solid var(--border)",background:selectedUnit===u.id?"rgba(59,130,246,0.08)":"transparent",display:"flex",justifyContent:"space-between",alignItems:"center"}}
                          onMouseEnter={e=>e.currentTarget.style.background="var(--bg-hover,rgba(59,130,246,0.06))"}
                          onMouseLeave={e=>e.currentTarget.style.background=selectedUnit===u.id?"rgba(59,130,246,0.08)":"transparent"}
                        >
                          <span style={{fontWeight:500,color:"var(--text-primary)"}}>{u.name}</span>
                          <span style={{fontSize:11,color:"var(--text-muted)",marginLeft:8,whiteSpace:"nowrap"}}>ID: {u.moodleCourseId}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              <button className="btn btn-primary" onClick={pullGrades} disabled={!selectedUnit||pulling||!configSaved} style={{whiteSpace:"nowrap",marginTop:1}}>
                {pulling ? "Pulling…" : "Pull Grades"}
              </button>
            </div>
            {!configSaved && <div style={{fontSize:12,color:"var(--accent-amber)"}}>⚠ Please save Moodle connection config above first.</div>}
          </>
        )}

        {/* Course ID mode */}
        {pullMode === "courseId" && (
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {/* Course ID input + Pull button */}
            <div style={{display:"flex",gap:10,alignItems:"flex-end",flexWrap:"wrap"}}>
              <div style={{flex:"0 0 180px"}}>
                <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>Moodle Course ID</div>
                <input
                  style={{...inputStyle}}
                  type="number"
                  placeholder="e.g. 139"
                  value={manualCourseId}
                  onChange={e=>{setManualCourseId(e.target.value);setPullResults(null);setConfirmed(false);}}
                />
              </div>
              <button className="btn btn-primary" onClick={pullGrades}
                disabled={!manualCourseId.trim()||manualUnitIds.size===0||pulling||!configSaved}
                style={{whiteSpace:"nowrap",height:38,alignSelf:"flex-end"}}>
                {pulling ? "Pulling…" : `Pull Grades → ${manualUnitIds.size} unit${manualUnitIds.size!==1?"s":""}`}
              </button>
            </div>

            {/* Unit multi-select */}
            <div>
              <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:6}}>
                Save grades to IMS Units <span style={{color:"var(--accent-blue)",fontWeight:500}}>({manualUnitIds.size} selected)</span>
                {manualUnitIds.size > 0 && (
                  <button onClick={()=>setManualUnitIds(new Set())} style={{marginLeft:8,fontSize:11,color:"var(--text-muted)",background:"none",border:"none",cursor:"pointer"}}>clear all</button>
                )}
              </div>
              {/* Search box */}
              <div style={{position:"relative",marginBottom:6}}>
                <input
                  style={{...inputStyle,paddingLeft:30,fontSize:12}}
                  placeholder="Search units..."
                  value={manualUnitSearch}
                  onChange={e=>setManualUnitSearch(e.target.value)}
                />
                <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",fontSize:12,color:"var(--text-muted)",pointerEvents:"none"}}>🔍</span>
                {manualUnitSearch && (
                  <button onClick={()=>setManualUnitSearch("")} style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",fontSize:12,color:"var(--text-muted)"}}>✕</button>
                )}
              </div>
              <div style={{border:"1px solid var(--border)",borderRadius:8,maxHeight:220,overflowY:"auto",background:"var(--bg-input)"}}>
                {(()=>{
                  const filtered = (data.units||[]).filter(u=>!manualUnitSearch||u.name.toLowerCase().includes(manualUnitSearch.toLowerCase()));
                  if (filtered.length===0) return <div style={{padding:"12px 14px",fontSize:13,color:"var(--text-muted)"}}>No units match "{manualUnitSearch}"</div>;
                  return filtered.map(u=>{
                    const checked = manualUnitIds.has(u.id);
                    return (
                      <label key={u.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 14px",cursor:"pointer",borderBottom:"1px solid var(--border)",background:checked?"rgba(59,130,246,0.07)":"transparent",transition:"background 0.1s"}}>
                        <input type="checkbox" checked={checked}
                          onChange={()=>{
                            setManualUnitIds(prev=>{
                              const next = new Set(prev);
                              next.has(u.id) ? next.delete(u.id) : next.add(u.id);
                              return next;
                            });
                            setPullResults(null); setConfirmed(false);
                          }}
                          style={{accentColor:"var(--accent-blue)",width:15,height:15,cursor:"pointer"}}
                        />
                        <span style={{flex:1,fontSize:13,fontWeight:checked?500:400,color:"var(--text-primary)"}}>{u.name}</span>
                        {u.moodleCourseId && (
                          <span style={{fontSize:11,color:u.moodleCourseId===manualCourseId?"var(--accent-green)":"var(--text-muted)",whiteSpace:"nowrap"}}>
                            {u.moodleCourseId===manualCourseId?"✓ linked":"linked: "+u.moodleCourseId}
                          </span>
                        )}
                      </label>
                    );
                  });
                })()}
              </div>
            </div>

            {!configSaved && <div style={{fontSize:12,color:"var(--accent-amber)"}}>⚠ Please save Moodle connection config above first.</div>}
            <div style={{fontSize:12,color:"var(--text-muted)"}}>💡 Find Course ID in Moodle URL: <code>/course/view.php?id=<strong>139</strong></code></div>
          </div>
        )}

        {error && <div style={{fontSize:13,color:"var(--accent-rose)",marginTop:8,padding:"8px 12px",background:"rgba(239,68,68,0.08)",borderRadius:6}}>{error}</div>}
      </div>

      {/* Results preview + confirm */}
      {pullResults && !confirmed && (
        <div style={cardStyle}>
          <div style={{fontWeight:600,fontSize:14,marginBottom:4}}>
            📋 Review Grades — {pullResults.unitName}
            <span style={{fontSize:11,fontWeight:400,color:"var(--text-muted)",marginLeft:8}}>Moodle Course ID: {pullResults.moodleCourseId}</span>
          </div>
          <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:12}}>
            {pullResults.rows.filter(r=>r.studentId).length} of {pullResults.rows.length} Moodle students matched to IMS students.
            Review below, then click <strong>Confirm &amp; Save to IMS</strong>.
          </div>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
              <thead>
                <tr style={{background:"var(--bg-surface)"}}>
                  {["Moodle Email","IMS Student","Matched By","Moodle Score","Final Score (editable)","Current IMS Score","Status"].map(h=>(
                    <th key={h} style={{textAlign:"left",padding:"8px 10px",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pullResults.rows.map((r,i)=>(
                  <tr key={i} style={{borderBottom:"1px solid var(--border)",background:r.studentId?"":"rgba(239,68,68,0.04)"}}>
                    <td style={{padding:"9px 10px",color:"var(--text-muted)",fontSize:12}}>{r.moodleEmail}</td>
                    <td style={{padding:"9px 10px",fontWeight:r.studentId?500:400,color:r.studentId?"var(--text-primary)":"var(--accent-rose)"}}>
                      {r.studentId ? r.studentName : <span>⚠ No match</span>}
                    </td>
                    <td style={{padding:"9px 10px",fontSize:11,color:"var(--text-muted)"}}>{r.matchedBy||"—"}</td>
                    <td style={{padding:"9px 10px",fontWeight:600,color:"var(--accent-blue)"}}>{r.moodleScore !== null ? `${r.moodleScore}%` : "—"}</td>
                    <td style={{padding:"6px 10px"}}>
                      {r.studentId ? (
                        <div style={{display:"flex",alignItems:"center",gap:4}}>
                          <input
                            type="number" min="0" max="100"
                            value={editedScores[i] !== undefined ? editedScores[i] : (r.moodleScore ?? "")}
                            onChange={e=>setEditedScores(s=>({...s,[i]:e.target.value}))}
                            style={{width:64,padding:"4px 7px",fontSize:13,fontWeight:600,background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:5,color:editedScores[i]!==undefined?"var(--accent-amber)":"var(--text-primary)",textAlign:"center"}}
                            title="Edit score before saving"
                          />
                          <span style={{fontSize:12,color:"var(--text-muted)"}}>%</span>
                          {editedScores[i]!==undefined && (
                            <button onClick={()=>setEditedScores(s=>{const n={...s};delete n[i];return n;})}
                              style={{fontSize:10,color:"var(--text-muted)",background:"none",border:"none",cursor:"pointer",padding:"0 2px"}} title="Reset to Moodle score">↺</button>
                          )}
                        </div>
                      ) : <span style={{color:"var(--text-muted)"}}>—</span>}
                    </td>
                    <td style={{padding:"9px 10px",color:"var(--text-muted)"}}>{r.currentScore !== null ? `${r.currentScore}%` : "—"}</td>
                    <td style={{padding:"9px 10px"}}>
                      {!r.studentId ? <Badge type="withdrawn">Unmatched</Badge>
                        : editedScores[i]!==undefined ? <Badge type="partial">Edited ✏️</Badge>
                        : r.currentScore !== null ? <Badge type="partial">Update</Badge>
                        : <Badge type="active">New</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{marginTop:14,display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <button className="btn btn-primary" onClick={confirmImport}
              disabled={!pullResults.rows.some(r=>r.studentId&&r.moodleScore!==null)}>
              ✓ Confirm &amp; Save to IMS
              {" "}({pullResults.rows.filter(r=>r.studentId&&r.moodleScore!==null).length} students
              {(pullResults.unitIds||[pullResults.unitId]).length > 1 ? ` × ${(pullResults.unitIds||[pullResults.unitId]).length} units` : ""})
            </button>
            <button className="btn btn-ghost" onClick={()=>{setPullResults(null);setConfirmed(false);setEditedScores({})}}>Discard</button>
            <span style={{fontSize:12,color:"var(--text-muted)"}}>
              Unmatched students will be skipped.
              {(pullResults.unitIds||[pullResults.unitId]).length > 1 && (
                <span style={{marginLeft:6,color:"var(--accent-blue)"}}>
                  Saving to: {(pullResults.unitIds||[pullResults.unitId]).map(uid=>(data.units||[]).find(u=>u.id===uid)?.name).filter(Boolean).join(", ")}
                </span>
              )}
            </span>
          </div>
        </div>
      )}

      {confirmed && (
        <div style={{...cardStyle, background:"rgba(34,197,94,0.06)", borderColor:"var(--accent-green,#22c55e)"}}>
          <div style={{fontSize:14,fontWeight:600,color:"var(--accent-green,#22c55e)",marginBottom:4}}>✅ Scores saved to IMS successfully!</div>
          <div style={{fontSize:13,color:"var(--text-muted)"}}>Results are now visible in each student's profile and in Reports.</div>
          <button className="btn btn-ghost" style={{marginTop:10}} onClick={()=>{setPullResults(null);setConfirmed(false);setSelectedUnit("");}}>Pull Another Unit</button>
        </div>
      )}

      {/* ── Import Students from Moodle ── */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:12}}>👤 Import Students from Moodle</div>
        <div style={{fontSize:13,color:"var(--text-muted)",marginBottom:12}}>
          Enter a Moodle Course ID to fetch all enrolled students. New students will be created in IMS with their name and school email — you can fill in other details later.
        </div>
        <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:10}}>
          <div style={{flex:1,maxWidth:300}}>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>Moodle Course ID</div>
            <input style={inputStyle} value={importCourseId} onChange={e=>{setImportCourseId(e.target.value);setImportPreview(null);setImportDone(false);}} placeholder="e.g. 145" />
          </div>
          <button className="btn btn-primary" style={{marginTop:18,whiteSpace:"nowrap"}}
            disabled={!importCourseId.trim()||importLoading||!configSaved}
            onClick={async()=>{
              setImportLoading(true); setImportError(""); setImportPreview(null); setImportDone(false);
              try {
                const enrolled = await callMoodle("core_enrol_get_enrolled_users",{courseid:importCourseId.trim()});
                const rows = (enrolled||[])
                  .filter(u=>u.email&&!u.email.includes("@guest"))
                  .map(u=>{
                    const email=(u.email||"").toLowerCase();
                    const existing=(data.students||[]).find(s=>(s.schoolEmail||"").toLowerCase()===email||(s.email||"").toLowerCase()===email);
                    const parts=(u.fullname||"").trim().split(" ");
                    const firstname=parts[0]||"";
                    const lastname=parts.slice(1).join(" ")||"";
                    return {moodleId:u.id,fullname:u.fullname||"",firstname,lastname,email,alreadyInIMS:!!existing,existingId:existing?.id||null,selected:!existing};
                  });
                setImportPreview(rows);
              } catch(e){ setImportError("Moodle API error: "+e.message); }
              setImportLoading(false);
            }}>
            {importLoading?"Fetching…":"Fetch Students"}
          </button>
        </div>
        {importError && <div style={{fontSize:13,color:"var(--accent-rose)",padding:"8px 12px",background:"rgba(239,68,68,0.08)",borderRadius:6,marginBottom:8}}>{importError}</div>}
        {importPreview && !importDone && (
          <>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:8}}>
              Found <strong>{importPreview.length}</strong> students —&nbsp;
              <strong style={{color:"var(--accent-green,#22c55e)"}}>{importPreview.filter(r=>!r.alreadyInIMS).length} new</strong>,&nbsp;
              <strong style={{color:"var(--text-muted)"}}>{importPreview.filter(r=>r.alreadyInIMS).length} already in IMS</strong>.
              Tick the ones you want to import.
            </div>
            <div style={{overflowX:"auto",marginBottom:12}}>
              <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{background:"var(--bg-surface)"}}>
                    <th style={{padding:"7px 10px",textAlign:"left",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em",width:36}}>
                      <input type="checkbox" checked={importPreview.filter(r=>!r.alreadyInIMS).every(r=>r.selected)}
                        onChange={e=>setImportPreview(p=>p.map(r=>r.alreadyInIMS?r:{...r,selected:e.target.checked}))} />
                    </th>
                    {["Full Name","School Email","Status"].map(h=>(
                      <th key={h} style={{padding:"7px 10px",textAlign:"left",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {importPreview.map((r,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid var(--border)",opacity:r.alreadyInIMS?0.5:1}}>
                      <td style={{padding:"8px 10px"}}>
                        <input type="checkbox" checked={!!r.selected} disabled={r.alreadyInIMS}
                          onChange={e=>setImportPreview(p=>p.map((x,j)=>j===i?{...x,selected:e.target.checked}:x))} />
                      </td>
                      <td style={{padding:"8px 10px",fontWeight:500,color:"var(--text-primary)"}}>{r.fullname}</td>
                      <td style={{padding:"8px 10px",fontSize:12,color:"var(--text-muted)"}}>{r.email}</td>
                      <td style={{padding:"8px 10px"}}>
                        {r.alreadyInIMS
                          ? <Badge type="active">Already in IMS</Badge>
                          : r.selected ? <Badge type="partial">Will Import</Badge>
                          : <span style={{fontSize:11,color:"var(--text-muted)"}}>Skipped</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              <button className="btn btn-primary"
                disabled={!importPreview.some(r=>r.selected)}
                onClick={()=>{
                  const toImport=importPreview.filter(r=>r.selected&&!r.alreadyInIMS);
                  setData(d=>{
                    const newStudents=toImport.map(r=>({
                      id:genId("STU"),
                      firstName:r.firstname,
                      lastName:r.lastname,
                      email:"",
                      schoolEmail:r.email,
                      phone:"",dob:"",gender:"Male",nationality:"",passportNumber:"",address:"",
                      programId:"",intake:"",
                      enrollments:[],
                      status:"Pending",
                      agencyId:"",photo:null,documents:[],
                      enrollDate:new Date().toISOString().slice(0,10),
                    }));
                    return {...d,students:[...(d.students||[]),...newStudents]};
                  });
                  setImportDone(true);
                }}>
                ✓ Import {importPreview.filter(r=>r.selected).length} Students to IMS
              </button>
              <button className="btn btn-ghost" onClick={()=>{setImportPreview(null);setImportCourseId("");}}>Cancel</button>
            </div>
          </>
        )}
        {importDone && (
          <div style={{padding:"12px 14px",background:"rgba(34,197,94,0.06)",border:"1px solid rgba(34,197,94,0.2)",borderRadius:8,fontSize:13}}>
            <strong style={{color:"var(--accent-green,#22c55e)"}}>✅ Students imported!</strong> They are now in the Students list with status <strong>Pending</strong>. Go to Students to fill in program enrollment and other details.
            <div style={{marginTop:8}}><button className="btn btn-ghost" onClick={()=>{setImportPreview(null);setImportCourseId("");setImportDone(false);}}>Import More</button></div>
          </div>
        )}
      </div>

      {/* ── Import School Emails via CSV ── */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:8}}>📧 Import School Emails via CSV</div>
        <div style={{fontSize:13,color:"var(--text-muted)",marginBottom:12}}>
          Upload a CSV file with 2 columns: <code style={{background:"var(--bg-input)",padding:"1px 6px",borderRadius:4}}>Student ID</code> and <code style={{background:"var(--bg-input)",padding:"1px 6px",borderRadius:4}}>School Email</code> to bulk-assign school emails to existing students.
        </div>
        <div style={{marginBottom:10}}>
          <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:6}}>Example CSV format:</div>
          <pre style={{fontSize:11,background:"var(--bg-input)",padding:"8px 12px",borderRadius:6,color:"var(--text-muted)",margin:0}}>{"Student ID,School Email\nSTU-001,natthaphat.cha@campus.advex.ac.th\nSTU-002,chanjiraporn.kea@campus.advex.ac.th"}</pre>
        </div>
        <input type="file" accept=".csv"
          style={{fontSize:13,color:"var(--text-primary)",marginBottom:8}}
          onChange={e=>{
            setCsvError(""); setCsvPreview(null); setCsvDone(false);
            const file=e.target.files[0]; if(!file) return;
            const reader=new FileReader();
            reader.onload=ev=>{
              try {
                const lines=ev.target.result.trim().split("\n").map(l=>l.replace(/\r$/,""));
                const rows=[];
                for(let i=1;i<lines.length;i++){
                  const [id,email]=(lines[i]||"").split(",").map(s=>s.trim().replace(/^"|"$/g,""));
                  if(!id||!email) continue;
                  const student=(data.students||[]).find(s=>s.id===id);
                  rows.push({studentId:id,name:student?`${student.firstName} ${student.lastName}`:"—",currentEmail:student?.schoolEmail||"",newEmail:email.toLowerCase(),found:!!student});
                }
                if(rows.length===0){setCsvError("No valid rows found in CSV.");return;}
                setCsvPreview(rows);
              } catch(err){setCsvError("Could not parse CSV: "+err.message);}
            };
            reader.readAsText(file);
          }}
        />
        {csvError && <div style={{fontSize:13,color:"var(--accent-rose)",padding:"8px 12px",background:"rgba(239,68,68,0.08)",borderRadius:6,marginBottom:8}}>{csvError}</div>}
        {csvPreview && !csvDone && (
          <>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:8}}>
              <strong>{csvPreview.filter(r=>r.found).length}</strong> students found,&nbsp;
              <strong style={{color:"var(--accent-rose)"}}>{csvPreview.filter(r=>!r.found).length}</strong> IDs not found in IMS.
            </div>
            <div style={{overflowX:"auto",marginBottom:12,maxHeight:220,overflowY:"auto",border:"1px solid var(--border)",borderRadius:8}}>
              <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{background:"var(--bg-surface)",position:"sticky",top:0}}>
                    {["Student ID","Name","Current School Email","New School Email","Status"].map(h=>(
                      <th key={h} style={{padding:"7px 10px",textAlign:"left",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {csvPreview.map((r,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid var(--border)",opacity:r.found?1:0.5}}>
                      <td style={{padding:"7px 10px",fontFamily:"monospace",fontSize:12}}>{r.studentId}</td>
                      <td style={{padding:"7px 10px",fontWeight:500}}>{r.name}</td>
                      <td style={{padding:"7px 10px",fontSize:12,color:"var(--text-muted)"}}>{r.currentEmail||"—"}</td>
                      <td style={{padding:"7px 10px",fontSize:12,color:"var(--accent-blue)",fontWeight:500}}>{r.newEmail}</td>
                      <td style={{padding:"7px 10px"}}>
                        {r.found ? <Badge type="active">Ready</Badge> : <Badge type="withdrawn">ID not found</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              <button className="btn btn-primary"
                disabled={!csvPreview.some(r=>r.found)}
                onClick={()=>{
                  setData(d=>({...d,students:(d.students||[]).map(s=>{
                    const match=csvPreview.find(r=>r.studentId===s.id&&r.found);
                    return match?{...s,schoolEmail:match.newEmail}:s;
                  })}));
                  setCsvDone(true);
                }}>
                ✓ Apply {csvPreview.filter(r=>r.found).length} School Emails
              </button>
              <button className="btn btn-ghost" onClick={()=>setCsvPreview(null)}>Cancel</button>
            </div>
          </>
        )}
        {csvDone && (
          <div style={{padding:"12px 14px",background:"rgba(34,197,94,0.06)",border:"1px solid rgba(34,197,94,0.2)",borderRadius:8,fontSize:13}}>
            <strong style={{color:"var(--accent-green,#22c55e)"}}>✅ School emails updated!</strong> Students can now be matched when pulling grades from Moodle.
            <div style={{marginTop:8}}><button className="btn btn-ghost" onClick={()=>{setCsvPreview(null);setCsvDone(false);}}>Import Another CSV</button></div>
          </div>
        )}
      </div>

      {/* Help box */}
      <div style={{...cardStyle, background:"rgba(59,130,246,0.04)", borderColor:"rgba(59,130,246,0.2)"}}>
        <div style={{fontWeight:600,fontSize:13,marginBottom:8}}>ℹ️ How to set up Moodle for grade pulling</div>
        <ol style={{fontSize:12,color:"var(--text-muted)",lineHeight:1.8,paddingLeft:18,margin:0}}>
          <li>In Moodle Admin: <strong>Site Administration → Advanced Features</strong> → enable <em>Web Services</em></li>
          <li>Go to <strong>Plugins → Web Services → Manage Protocols</strong> → enable <em>REST</em></li>
          <li>Go to <strong>Web Services → External Services</strong> → Add service → enable it → add functions <code>gradereport_user_get_grade_items</code> and <code>core_enrol_get_enrolled_users</code></li>
          <li>Go to <strong>Web Services → Manage Tokens</strong> → create a token for an admin user → paste it above</li>
          <li>In <strong>Programs → Manage Units</strong>, enter the Moodle Course ID for each unit (find it in the course URL: <code>/course/view.php?id=<strong>42</strong></code>)</li>
        </ol>
      </div>
    </div>
  );
};
// ─── End Moodle Sync Module ────────────────────────────────────────────────


const ReportsPage = ({ data, user = {} }) => {
  const [subPage, setSubPage] = useState(null);
  const goBack = () => setSubPage(null);
  // Build allowed agency IDs for partnershipStaff
  const isPS = user.role === "partnershipStaff";
  const assignedIds = isPS && (user.assignedAgencyIds||[]).length > 0 ? new Set(user.assignedAgencyIds) : null;
  // Scope data: filter students to assigned agencies only (+ their sub-partners)
  const scopedAgencies = assignedIds ? data.agencies.filter(a => assignedIds.has(a.id) || (a.parentId && assignedIds.has(a.parentId))) : data.agencies;
  const scopedAgencyIds = new Set(scopedAgencies.map(a=>a.id));
  const scopedData = assignedIds ? { ...data, students: data.students.filter(s => scopedAgencyIds.has(s.agencyId)), agencies: scopedAgencies } : data;
  const goBackFn = goBack;
  if (subPage === "feeReport")   return <FeeReport data={scopedData} onBack={goBackFn} />;
  if (subPage === "transcripts") return <TranscriptModule data={scopedData} onBack={goBackFn} />;
  if (subPage === "partnerPayment") {
    const rows = scopedAgencies.map(agency => {
      const studs = scopedData.students.filter(s => s.agencyId === agency.id);
      const fees  = (scopedData.fees||[]).filter(f => studs.some(s => s.id === f.studentId));
      const upcoming = fees.filter(f => f.status !== "Paid").sort((a,b)=>(a.dueDate||"").localeCompare(b.dueDate||""));
      const totalOwed = fees.reduce((s,f)=>s+f.amount,0);
      const totalPaid = fees.reduce((s,f)=>s+f.paid,0);
      return { agency, studs, fees, upcoming, totalOwed, totalPaid, balance: totalOwed - totalPaid };
    });
    printPaymentSchedulePDF(rows, scopedData);
    goBack();
    return null;
  }
  if (subPage === "studentPayment") return <StudentPaymentReport data={scopedData} onBack={goBackFn} />;
  return <ReportsHub onNavigate={setSubPage} />;
};

/* ─────────────────────── FEE REPORT BY STUDENT ─────────────────────── */
const FeeReport = ({ data, onBack }) => {
  const [search, setSearch] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("All");
  const [programFilter, setProgramFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState("asc");

  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;

  const rows = useMemo(() => {
    return data.students.map(s => {
      const fees = (data.fees||[]).filter(f => f.studentId === s.id);
      const totalFee   = fees.reduce((a, f) => a + f.amount, 0);
      const totalPaid  = fees.reduce((a, f) => a + f.paid, 0);
      const balance    = totalFee - totalPaid;
      const overdueFees = fees.filter(f => f.status === "Overdue");
      const nextDueFee  = fees
        .filter(f => f.status !== "Paid" && f.dueDate)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] || null;
      const payStatus =
        balance === 0 && totalFee > 0 ? "Paid" :
        overdueFees.length > 0 ? "Overdue" :
        totalPaid > 0 ? "Partial" :
        fees.length > 0 ? "Pending" : "No Fees";
      const program = (s.enrollments && s.enrollments.length > 0)
        ? { name: s.enrollments.map(e => data.programs?.find(p=>p.id===e.programId)?.name||"").filter(Boolean).join(", ") }
        : data.programs?.find(p => p.id === s.programId);
      const agency  = data.agencies?.find(a => a.id === s.agencyId);
      return { ...s, fees, totalFee, totalPaid, balance, payStatus, nextDueFee, program, agency };
    });
  }, [data]);

  const filtered = useMemo(() => {
    let list = rows;
    if (agencyFilter !== "All")  list = list.filter(r => r.agency?.id === agencyFilter);
    if (programFilter !== "All") list = list.filter(r => r.programId === programFilter);
    if (statusFilter !== "All")  list = list.filter(r => r.payStatus === statusFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(r => `${r.firstName} ${r.lastName} ${r.id} ${r.program?.name||""}`.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => {
      let va, vb;
      if (sortKey === "name")       { va = `${a.firstName} ${a.lastName}`; vb = `${b.firstName} ${b.lastName}`; }
      else if (sortKey === "balance") { va = a.balance; vb = b.balance; return sortDir === "asc" ? va - vb : vb - va; }
      else if (sortKey === "nextDue") { va = a.nextDueFee?.dueDate||"9999"; vb = b.nextDueFee?.dueDate||"9999"; }
      else if (sortKey === "program") { va = a.program?.name||""; vb = b.program?.name||""; }
      else if (sortKey === "agency")  { va = a.agency?.name||""; vb = b.agency?.name||""; }
      else { va = ""; vb = ""; }
      return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }, [rows, agencyFilter, programFilter, statusFilter, search, sortKey, sortDir]);

  const toggleSort = (key) => { if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc"); else { setSortKey(key); setSortDir("asc"); } };
  const SortIcon = ({ k }) => sortKey === k ? <Icon name={sortDir === "asc" ? "up" : "down"} size={12}/> : null;

  const totalBalance   = filtered.reduce((a, r) => a + r.balance, 0);
  const totalCollected = filtered.reduce((a, r) => a + r.totalPaid, 0);
  const overdueCount   = filtered.filter(r => r.payStatus === "Overdue").length;
  const overdueBalance = filtered.filter(r => r.payStatus === "Overdue").reduce((a, r) => a + r.balance, 0);

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-ghost btn-sm" onClick={onBack} style={{marginBottom:8,fontSize:12}}>← Back to Reports</button>
        <h1>Fee Report by Student</h1>
        <p>Outstanding balances, next due dates and payment status per student</p>
      </div>

      <div className="stat-grid" style={{marginBottom:20}}>
        <div className="stat-card stat-emerald"><div className="label">Total Collected</div><div className="value">{fmtCur(totalCollected)}</div><div className="sub">{filtered.filter(r=>r.payStatus==="Paid").length} fully paid</div></div>
        <div className="stat-card stat-amber"><div className="label">Outstanding</div><div className="value">{fmtCur(totalBalance)}</div><div className="sub">{filtered.filter(r=>r.balance>0).length} students</div></div>
        <div className="stat-card stat-rose"><div className="label">Overdue Balance</div><div className="value">{fmtCur(overdueBalance)}</div><div className="sub">{overdueCount} overdue students</div></div>
        <div className="stat-card stat-blue"><div className="label">Showing</div><div className="value">{filtered.length}</div><div className="sub">of {rows.length} students</div></div>
      </div>

      <div className="toolbar" style={{flexWrap:"wrap",gap:8}}>
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={agencyFilter} onChange={e=>setAgencyFilter(e.target.value)}>
          <option value="All">All Partners</option>
          {data.agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className="filter-select" value={programFilter} onChange={e=>setProgramFilter(e.target.value)}>
          <option value="All">All Programs</option>
          {(data.programs||[]).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {["Paid","Partial","Pending","Overdue","No Fees"].map(s=><option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="sortable" onClick={()=>toggleSort("name")}>Student <SortIcon k="name"/></th>
                <th className="sortable" onClick={()=>toggleSort("program")}>Program <SortIcon k="program"/></th>
                <th className="sortable" onClick={()=>toggleSort("agency")}>Agency <SortIcon k="agency"/></th>
                <th className="text-right">Total Fee</th>
                <th className="text-right">Paid</th>
                <th className="text-right sortable" onClick={()=>toggleSort("balance")}>Balance <SortIcon k="balance"/></th>
                <th>Pay Status</th>
                <th className="sortable" onClick={()=>toggleSort("nextDue")}>Next Due <SortIcon k="nextDue"/></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="empty-state">No students match your filters</td></tr>
              ) : (
                <>
                  {filtered.map(r => (
                    <tr key={r.id}>
                      <td>
                        <div style={{fontWeight:500,color:"var(--text-primary)"}}>{r.firstName} {r.lastName}</div>
                        <div style={{fontSize:11,color:"var(--text-muted)"}}>{r.id}</div>
                      </td>
                      <td style={{fontSize:13,color:"var(--text-secondary)",maxWidth:160,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.program?.name||"—"}</td>
                      <td style={{fontSize:13,color:"var(--text-secondary)"}}>{r.agency?.name||"—"}</td>
                      <td className="text-right" style={{fontWeight:500}}>{r.totalFee > 0 ? fmtCur(r.totalFee) : "—"}</td>
                      <td className="text-right" style={{color:"var(--accent-emerald)"}}>{r.totalPaid > 0 ? fmtCur(r.totalPaid) : "—"}</td>
                      <td className="text-right" style={{fontWeight:600,color:r.balance>0?"var(--accent-rose)":r.balance===0&&r.totalFee>0?"var(--accent-emerald)":"var(--text-muted)"}}>
                        {r.balance > 0 ? fmtCur(r.balance) : r.totalFee > 0 ? "✓" : "—"}
                      </td>
                      <td><Badge type={r.payStatus==="Paid"?"active":r.payStatus==="Overdue"?"danger":r.payStatus==="Partial"?"partial":r.payStatus==="Pending"?"pending":""}>{r.payStatus}</Badge></td>
                      <td style={{fontSize:12,fontWeight:r.nextDueFee?.status==="Overdue"?600:400,color:r.nextDueFee?.status==="Overdue"?"var(--accent-rose)":r.nextDueFee?"var(--accent-amber)":"var(--text-muted)"}}>
                        {r.nextDueFee ? (
                          <>
                            <div>{r.nextDueFee.dueDate}</div>
                            <div style={{fontSize:11,color:"var(--text-muted)"}}>{fmtCur(r.nextDueFee.amount - r.nextDueFee.paid)}</div>
                          </>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                  {/* Totals row */}
                  <tr style={{borderTop:"2px solid var(--border)",background:"var(--bg-surface)"}}>
                    <td colSpan={3} style={{fontWeight:600,color:"var(--text-secondary)",fontSize:13}}>Totals ({filtered.length} students)</td>
                    <td className="text-right" style={{fontWeight:700}}>{fmtCur(filtered.reduce((a,r)=>a+r.totalFee,0))}</td>
                    <td className="text-right" style={{fontWeight:700,color:"var(--accent-emerald)"}}>{fmtCur(totalCollected)}</td>
                    <td className="text-right" style={{fontWeight:700,color:"var(--accent-rose)"}}>{fmtCur(totalBalance)}</td>
                    <td colSpan={2}/>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const FeesModule = ({ data, setData, onLog, embedded }) => {
  const [search, setSearch] = useState(""); const [statusFilter, setStatusFilter] = useState("All");
  const [modal, setModal] = useState(null); const [form, setForm] = useState({});
  const [studentSearch, setStudentSearch] = useState("");
  const [editFee, setEditFee] = useState(null);
  const [fxRates, setFxRates] = useState({}); // { "THB_USD": 0.0278, ... }
  const [fxLoading, setFxLoading] = useState(false);

  const fetchFxRate = async (from, to) => {
    const key = `${from}_${to}`;
    if (fxRates[key] || from === to) return;
    setFxLoading(true);
    try {
      const res = await fetch(`/.netlify/functions/get-fx-rate?from=${from}&to=${to}`);
      if (res.ok) { const d = await res.json(); setFxRates(r => ({ ...r, [key]: d.rate })); }
    } catch(e) {}
    setFxLoading(false);
  };

  const getBillingEntity = (fee) => (data.billingEntities||[]).find(be => be.id === fee.billingEntityId);
  const getStudentBillingEntity = (studentId) => {
    const stu = data.students?.find(s => s.id === studentId);
    if (!stu) return null;
    const primEnr = (stu.enrollments||[])[0];
    const prog = primEnr ? data.programs?.find(p => p.id === primEnr.programId) : data.programs?.find(p => p.id === stu.programId);
    return prog ? (data.billingEntities||[]).find(be => be.id === prog.billingEntityId) : null;
  };

  const filtered = useMemo(() => {
    let list = data.fees.map(f => ({ ...f, student: data.students.find(s => s.id === f.studentId) }));
    if (statusFilter !== "All") list = list.filter(f => f.status === statusFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(f => `${f.student?.firstName||""} ${f.student?.lastName||""} ${f.studentId} ${f.description}`.toLowerCase().includes(q)); }
    return list;
  }, [data.fees, data.students, statusFilter, search]);

  // Filtered student list for search-in-add
  const filteredStudents = useMemo(() => {
    if (!studentSearch) return data.students;
    const q = studentSearch.toLowerCase();
    return data.students.filter(s => `${s.id} ${s.firstName} ${s.lastName}`.toLowerCase().includes(q));
  }, [data.students, studentSearch]);

  const openAdd = () => { setForm({ studentId:"",description:"",amount:"",currency:"THB",billingEntityId:"",localAmount:"",fxRate:"",paid:"0",dueDate:"",paidDate:"",status:"Pending",method:"",receipt:null }); setStudentSearch(""); setModal("add"); };

  const openEdit = (fee) => {
    setEditFee(fee);
    const be = getBillingEntity(fee) || getStudentBillingEntity(fee.studentId);
    setForm({ studentId: fee.studentId, description: fee.description, amount: String(fee.amount), paid: String(fee.paid),
      dueDate: fee.dueDate||"", paidDate: fee.paidDate||"", status: fee.status, method: fee.method||"", receipt: fee.receipt||null,
      currency: fee.currency || be?.currency || "THB", billingEntityId: fee.billingEntityId || be?.id || "",
      localAmount: fee.localAmount ? String(fee.localAmount) : "", fxRate: fee.fxRate ? String(fee.fxRate) : "" });
    if (be) fetchFxRate(be.currency, "USD");
    setModal("edit");
  };

  const save = () => {
    const fee = { ...form, id: genId("FEE"), amount: Number(form.amount), paid: Number(form.paid),
      currency: form.currency || "THB", billingEntityId: form.billingEntityId || "",
      localAmount: form.localAmount ? Number(form.localAmount) : undefined,
      fxRate: form.fxRate ? Number(form.fxRate) : undefined };
    setData(d => ({ ...d, fees: [...d.fees, fee] }));
    if (Number(form.paid) > 0) {
      const txn = { id: genId("TXN"), date: form.paidDate || new Date().toISOString().slice(0,10), type: "Income", category: "Tuition", description: `${form.studentId} - ${form.description}`, amount: Number(form.paid), account: "Main Account" };
      setData(d => ({ ...d, transactions: [...d.transactions, txn] }));
    }
    setModal(null);
  };

  const saveEdit = () => {
    setData(d => ({
      ...d,
      fees: d.fees.map(f => f.id === editFee.id ? { ...f, description: form.description, amount: Number(form.amount), paid: Number(form.paid),
        dueDate: form.dueDate, paidDate: form.paidDate, status: form.status, method: form.method, receipt: form.receipt,
        currency: form.currency||"THB", billingEntityId: form.billingEntityId||"",
        localAmount: form.localAmount ? Number(form.localAmount) : undefined, fxRate: form.fxRate ? Number(form.fxRate) : undefined } : f),
    }));
    setModal(null); setEditFee(null);
  };

  const reverseFee = (fee) => {
    if (!confirm(`Reverse payment for "${fee.description}"? This will reset the paid amount to 0 and status to Pending.`)) return;
    setData(d => ({
      ...d,
      fees: d.fees.map(f => f.id === fee.id ? { ...f, paid: 0, status: "Pending", paidDate: null, method: null } : f),
      transactions: [...d.transactions, { id: genId("TXN"), date: new Date().toISOString().slice(0,10), type: "Expense", category: "Reversal", description: `[REVERSED] ${fee.studentId} - ${fee.description}`, amount: fee.paid, account: "Main Account" }],
    }));
    if (onLog) onLog("Reversed payment", `${fee.id} — ${fee.description} — ฿${fee.paid.toLocaleString()} reversed`);
  };

  const markPaid = (fee) => {
    setData(d => ({
      ...d,
      fees: d.fees.map(f => f.id === fee.id ? { ...f, paid: f.amount, status: "Paid", paidDate: new Date().toISOString().slice(0,10), method: "Bank Transfer" } : f),
      transactions: [...d.transactions, { id: genId("TXN"), date: new Date().toISOString().slice(0,10), type: "Income", category: "Tuition", description: `${fee.studentId} - ${fee.description}`, amount: fee.amount - fee.paid, account: "Main Account" }],
    }));
    if (onLog) onLog("Marked fee as Paid", `${fee.id} — ${fee.description} — ฿${fee.amount.toLocaleString()}`);
  };

  const totalDue = data.fees.reduce((s,f) => s + f.amount, 0);
  const totalPaid = data.fees.reduce((s,f) => s + f.paid, 0);



  return (
    <div>
      {!embedded&&(<div className="page-header"><h1>Fee Management</h1><p>Track student fees and payments</p></div>)}
      {!modal && (<>
      <div className="stat-grid">
        <div className="stat-card stat-emerald"><div className="label">Total Collected</div><div className="value">{formatCurrency(totalPaid)}</div></div>
        <div className="stat-card stat-amber"><div className="label">Outstanding</div><div className="value">{formatCurrency(totalDue - totalPaid)}</div></div>
        <div className="stat-card stat-rose"><div className="label">Overdue</div><div className="value">{data.fees.filter(f=>f.status==="Overdue").length}</div></div>
        <div className="stat-card stat-blue"><div className="label">Collection Rate</div><div className="value">{totalDue > 0 ? Math.round((totalPaid/totalDue)*100) : 0}%</div></div>
      </div>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search fees..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>All</option><option>Paid</option><option>Pending</option><option>Overdue</option><option>Partial</option></select>
        <div style={{flex:1}}/><button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={16}/>Add Fee</button>
      </div>
      <div className="card"><div className="table-wrap"><table><thead><tr><th>ID</th><th>Student</th><th>Program</th><th>Description</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th>Due Date</th><th>Status</th><th>Receipt</th><th>Actions</th></tr></thead><tbody>
        {filtered.length === 0 ? <tr><td colSpan={10} className="empty-state">No fees found</td></tr> :
        filtered.map(f => (
          <tr key={f.id}>
            <td style={{fontWeight:600,color:"var(--text-primary)"}}>{f.id}</td>
            <td>{f.student ? `${f.student.firstName} ${f.student.lastName}` : f.studentId}</td>
            <td style={{fontSize:12,color:"var(--text-secondary)"}}>{data.programs?.find(p=>p.id===f.programId)?.name||"—"}</td>
            <td>{f.description}</td>
            <td className="text-right" style={{fontWeight:600}}>
              {f.currency && f.currency !== "THB" ? <><span style={{fontSize:11,color:"var(--text-muted)",marginRight:3}}>{f.currency}</span>{Number(f.amount).toLocaleString()}</> : formatCurrency(f.amount)}
              {f.localAmount && f.currency !== "USD" ? <div style={{fontSize:10,color:"var(--text-muted)"}}>≈ USD {Number(f.localAmount).toLocaleString()}</div> : null}
            </td>
            <td className="text-right">
              {f.currency && f.currency !== "THB" ? <><span style={{fontSize:11,color:"var(--text-muted)",marginRight:3}}>{f.currency}</span>{Number(f.paid).toLocaleString()}</> : formatCurrency(f.paid)}
            </td>
            <td>{f.dueDate}</td>
            <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
            <td>{f.receipt ? <a href={f.receipt.key?Netlify.getFileUrl(f.receipt.key):f.receipt.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View receipt" style={{color:"var(--accent-emerald)"}}><Icon name="file" size={14}/></a> : <span style={{color:"var(--text-muted)",fontSize:12}}>&mdash;</span>}</td>
            <td>
              <div style={{display:"flex",gap:4,alignItems:"center"}}>
{f.status !== "Paid" && (() => {
                  const be = getBillingEntity(f);
                  
                  return <button className="btn btn-sm btn-primary" onClick={()=>markPaid(f)} title="Mark as Paid"><Icon name="check" size={12}/>Mark Paid</button>;
                })()}
                <button className="btn-icon" title="Edit" onClick={()=>openEdit(f)}><Icon name="edit" size={14}/></button>
                {f.status === "Paid" && <button className="btn-icon" title="Reverse payment" onClick={()=>reverseFee(f)} style={{color:"var(--accent-rose)"}}><Icon name="sync" size={14}/></button>}
              </div>
            </td>
          </tr>
        ))}
      </tbody></table></div></div>
      </>)}
      {modal === "add" && (
        <PagePanel title="Add Fee Record" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full">
              <label>Student Search</label>
              <input placeholder="Type name or ID to filter..." value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Student</label>
              <select value={form.studentId} onChange={e=>{
                const sid = e.target.value;
                const be = getStudentBillingEntity(sid);
                if (be) fetchFxRate(be.currency, "USD");
                setForm(f=>({...f, studentId:sid, billingEntityId:be?.id||"", currency:be?.currency||"THB"}));
              }}>
                <option value="">Select student...</option>
                {filteredStudents.map(s=><option key={s.id} value={s.id}>{s.id} — {s.firstName} {s.lastName}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Status</label><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Pending</option><option>Paid</option><option>Partial</option><option>Overdue</option></select></div>
            <div className="form-group full" style={{background:"rgba(59,130,246,0.04)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:8,padding:"10px 14px"}}>
              <label style={{fontSize:12,color:"var(--accent-blue)",fontWeight:600,marginBottom:6,display:"block"}}>🏦 Billing Entity &amp; Currency</label>
              <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
                <select value={form.billingEntityId||""} onChange={e=>{
                  const be = (data.billingEntities||[]).find(b=>b.id===e.target.value);
                  if (be) fetchFxRate(be.currency,"USD");
                  setForm(f=>({...f,billingEntityId:e.target.value,currency:be?.currency||f.currency}));
                }} style={{flex:2,minWidth:200,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="">— Not assigned —</option>
                  {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency})</option>)}
                </select>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
                  <span style={{fontSize:12,color:"var(--text-muted)"}}>Currency:</span>
                  <span style={{fontWeight:700,fontSize:14,color:"var(--text-primary)"}}>{form.currency||"THB"}</span>
                  {form.billingEntityId && (()=>{ const be=(data.billingEntities||[]).find(b=>b.id===form.billingEntityId); return be ? <span style={{fontSize:11,padding:"2px 8px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontWeight:600,marginLeft:4}}>{be.gateway==="stripe_th"?"💳 Stripe TH":be.gateway==="ksher"?"🔗 PromptPay":be.gateway==="stripe"?"💳 Stripe":be.gateway==="airwallex"?"🌐 Airwallex":"🏦 Manual"}</span> : null; })()}
                </div>
              </div>
            </div>
            <div className="form-group full"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="e.g. Tuition Fee - Term 1" /></div>
            <div className="form-group">
              <label>Amount ({form.currency||"THB"})</label>
              <input type="number" value={form.amount} onChange={e=>{
                const amt = e.target.value; const rate = fxRates[`${form.currency||"THB"}_USD`];
                setForm(f=>({...f, amount:amt, localAmount: rate&&amt ? (Number(amt)*rate).toFixed(2) : f.localAmount, fxRate: rate||f.fxRate}));
              }} placeholder="e.g. 45000" />
            </div>
            <div className="form-group">
              <label>≈ USD Reference {fxLoading && <span style={{fontSize:11,color:"var(--text-muted)"}}>⟳ fetching…</span>}</label>
              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                <input type="number" value={form.localAmount||""} onChange={e=>setForm(f=>({...f,localAmount:e.target.value}))} placeholder="auto-calculated" style={{flex:1}} />
                {form.currency&&form.currency!=="USD"&&fxRates[`${form.currency}_USD`] && (
                  <span style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap",flexShrink:0}}>@ {fxRates[`${form.currency}_USD`].toFixed(4)}</span>
                )}
              </div>
            </div>
            <div className="form-group"><label>Paid Amount ({form.currency||"THB"})</label><input type="number" value={form.paid} onChange={e=>setForm(f=>({...f,paid:e.target.value}))} /></div>
            <div className="form-group"><label>Due Date</label><input type="date" value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))} /></div>
            <div className="form-group"><label>Paid Date</label><input type="date" value={form.paidDate} onChange={e=>setForm(f=>({...f,paidDate:e.target.value}))} /></div>
            <div className="form-group"><label>Payment Method</label><select value={form.method||""} onChange={e=>setForm(f=>({...f,method:e.target.value}))}><option value="">N/A</option><option>Bank Transfer</option><option>PromptPay</option><option>Credit Card</option><option>Cash</option><option>Wire Transfer</option></select></div>
            <div className="form-group full">
              <FileUpload files={form.receipt ? [form.receipt] : []} onChange={files=>setForm(f=>({...f,receipt:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png" multiple={false} label="Payment Receipt / Slip (optional)" hint="Upload receipt — PDF or Image, max 5MB" />
            </div>
          </div>
        </PagePanel>
      )}
      {modal === "edit" && editFee && (
        <PagePanel title={`Edit Fee — ${editFee.description}`} onClose={()=>{setModal(null);setEditFee(null);}} footer={
          <div style={{display:"flex",gap:8,width:"100%"}}>
            <button className="btn" style={{background:"var(--accent-rose-soft)",color:"var(--accent-rose)",border:"1px solid rgba(244,63,94,0.3)"}} onClick={()=>reverseFee(editFee)}>↩ Reverse Payment</button>
            <div style={{flex:1}}/>
            <button className="btn btn-ghost" onClick={()=>{setModal(null);setEditFee(null);}}>Cancel</button>
            <button className="btn btn-primary" onClick={saveEdit}>Save Changes</button>
          </div>
        }>
          <div style={{padding:"8px 12px",background:"rgba(59,130,246,0.07)",border:"1px solid rgba(59,130,246,0.2)",borderRadius:7,marginBottom:14,fontSize:13,color:"var(--accent-blue)"}}>
            <strong>Editing:</strong> {editFee.id} · Use "Reverse Payment" to reset a mistaken payment to Pending.
          </div>
          <div className="form-grid">
            <div className="form-group full">
              <label>Student Search</label>
              <input placeholder="Type name or ID to filter..." value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Student</label>
              <select value={form.studentId} onChange={e=>{
                const sid = e.target.value;
                const be = getStudentBillingEntity(sid);
                if (be) fetchFxRate(be.currency, "USD");
                setForm(f=>({...f, studentId:sid, billingEntityId:be?.id||"", currency:be?.currency||"THB"}));
              }}>
                <option value="">Select student...</option>
                {filteredStudents.map(s=><option key={s.id} value={s.id}>{s.id} — {s.firstName} {s.lastName}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Status</label><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Pending</option><option>Paid</option><option>Partial</option><option>Overdue</option></select></div>
            <div className="form-group full" style={{background:"rgba(59,130,246,0.04)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:8,padding:"10px 14px"}}>
              <label style={{fontSize:12,color:"var(--accent-blue)",fontWeight:600,marginBottom:6,display:"block"}}>🏦 Billing Entity &amp; Currency</label>
              <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
                <select value={form.billingEntityId||""} onChange={e=>{
                  const be = (data.billingEntities||[]).find(b=>b.id===e.target.value);
                  if (be) fetchFxRate(be.currency,"USD");
                  setForm(f=>({...f,billingEntityId:e.target.value,currency:be?.currency||f.currency}));
                }} style={{flex:2,minWidth:200,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="">— Not assigned —</option>
                  {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency})</option>)}
                </select>
                <div style={{display:"flex",alignItems:"center",gap:6,flex:1}}>
                  <span style={{fontSize:12,color:"var(--text-muted)"}}>Currency:</span>
                  <span style={{fontWeight:700,fontSize:14,color:"var(--text-primary)"}}>{form.currency||"THB"}</span>
                  {form.billingEntityId && (()=>{ const be=(data.billingEntities||[]).find(b=>b.id===form.billingEntityId); return be ? <span style={{fontSize:11,padding:"2px 8px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontWeight:600,marginLeft:4}}>{be.gateway==="stripe_th"?"💳 Stripe TH":be.gateway==="ksher"?"🔗 PromptPay":be.gateway==="stripe"?"💳 Stripe":be.gateway==="airwallex"?"🌐 Airwallex":"🏦 Manual"}</span> : null; })()}
                </div>
              </div>
            </div>
            <div className="form-group full"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="e.g. Tuition Fee - Term 1" /></div>
            <div className="form-group">
              <label>Amount ({form.currency||"THB"})</label>
              <input type="number" value={form.amount} onChange={e=>{
                const amt = e.target.value; const rate = fxRates[`${form.currency||"THB"}_USD`];
                setForm(f=>({...f, amount:amt, localAmount: rate&&amt ? (Number(amt)*rate).toFixed(2) : f.localAmount, fxRate: rate||f.fxRate}));
              }} placeholder="e.g. 45000" />
            </div>
            <div className="form-group">
              <label>≈ USD Reference {fxLoading && <span style={{fontSize:11,color:"var(--text-muted)"}}>⟳ fetching…</span>}</label>
              <div style={{display:"flex",gap:6,alignItems:"center"}}>
                <input type="number" value={form.localAmount||""} onChange={e=>setForm(f=>({...f,localAmount:e.target.value}))} placeholder="auto-calculated" style={{flex:1}} />
                {form.currency&&form.currency!=="USD"&&fxRates[`${form.currency}_USD`] && (
                  <span style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap",flexShrink:0}}>@ {fxRates[`${form.currency}_USD`].toFixed(4)}</span>
                )}
              </div>
            </div>
            <div className="form-group"><label>Paid Amount ({form.currency||"THB"})</label><input type="number" value={form.paid} onChange={e=>setForm(f=>({...f,paid:e.target.value}))} /></div>
            <div className="form-group"><label>Due Date</label><input type="date" value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))} /></div>
            <div className="form-group"><label>Paid Date</label><input type="date" value={form.paidDate} onChange={e=>setForm(f=>({...f,paidDate:e.target.value}))} /></div>
            <div className="form-group"><label>Payment Method</label><select value={form.method||""} onChange={e=>setForm(f=>({...f,method:e.target.value}))}><option value="">N/A</option><option>Bank Transfer</option><option>PromptPay</option><option>Credit Card</option><option>Cash</option><option>Wire Transfer</option></select></div>
            <div className="form-group full">
              <FileUpload files={form.receipt ? [form.receipt] : []} onChange={files=>setForm(f=>({...f,receipt:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png" multiple={false} label="Payment Receipt / Slip (optional)" hint="Upload receipt — PDF or Image, max 5MB" />
            </div>
          </div>
        </PagePanel>
      )}
    </div>
  );
};

/* ─────────────────────── FINANCE ─────────────────────── */
const COA_TYPES = ["Asset", "Liability", "Equity", "Revenue", "Expense"];

const FinanceModule = ({ data, setData, embedded }) => {
  const [tab, setTab] = useState("transactions");
  const [entityFilter, setEntityFilter] = useState("all"); // "all" or billingEntityId
  const [stripePk, setStripePk] = useState(localStorage.getItem("stripePk")||"");
  const [stripeSaved, setStripeSaved] = useState(!!localStorage.getItem("stripePk"));
  const [txnFilter, setTxnFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [coaForm, setCoaForm] = useState({});

  const transactions = data.transactions || [];
  const fees = data.fees || [];
  const coa = data.chartOfAccounts || [];
  const students = data.students || [];
  const programs = data.programs || [];
  const billingEntities = data.billingEntities || [];

  // ── Entity-scoped helpers ──
  const scopedTxns = entityFilter === "all" ? transactions : transactions.filter(t => t.billingEntityId === entityFilter);
  const scopedFees = entityFilter === "all" ? fees : fees.filter(f => {
    const prog = programs.find(p => p.id === f.programId);
    return prog?.billingEntityId === entityFilter;
  });

  const totalIncome = scopedTxns.filter(t => t.type === "Income").reduce((s, t) => s + t.amount, 0);
  const totalExpense = scopedTxns.filter(t => t.type === "Expense").reduce((s, t) => s + t.amount, 0);

  // Revenue from fees collected (scoped)
  const feeRevenue = scopedFees.reduce((s, f) => s + (f.paid || 0), 0);

  // AR = unpaid student fees (scoped)
  const arItems = scopedFees.filter(f => (f.paid || 0) < f.amount).map(f => {
    const stu = students.find(s => s.id === f.studentId);
    return { ...f, studentName: stu ? `${stu.firstName} ${stu.lastName}` : f.studentId, outstanding: f.amount - (f.paid || 0) };
  });
  const totalAR = arItems.reduce((s, f) => s + f.outstanding, 0);

  // AP = partner commissions owed
  const apItems = (data.agencies || []).map(a => {
    const agencyStudents = students.filter(s => s.agencyId === a.id);
    const paidByProg = {};
    agencyStudents.forEach(stu => { scopedFees.filter(f=>f.studentId===stu.id).forEach(f=>{ const k=f.programId||"__none__"; paidByProg[k]=(paidByProg[k]||0)+(f.paid||0); }); });
    const paidFees = Object.values(paidByProg).reduce((s,v)=>s+v,0);
    let commissionDue = 0;
    if ((a.programCommissions||[]).length > 0) {
      Object.entries(paidByProg).forEach(([progId, paid]) => {
        const override = (a.programCommissions||[]).find(pc=>pc.programId===progId);
        const rate = override || a;
        commissionDue += rate.commissionType==="fixed" ? Number(rate.commission||0) : Math.round(paid * Number(rate.commission||0) / 100);
      });
    } else {
      commissionDue = a.commissionType==="fixed" ? Number(a.commission||0) * agencyStudents.length : Math.round(paidFees * Number(a.commission||0) / 100);
    }
    const commissionPaid = scopedTxns.filter(t => t.type === "Expense" && t.category === "Commission" && t.description?.includes(a.id)).reduce((s, t) => s + t.amount, 0);
    return { agencyId: a.id, agencyName: a.name, commission: a.commission, commissionType: a.commissionType||"percent", paidFees, commissionDue, commissionPaid, outstanding: commissionDue - commissionPaid };
  }).filter(a => a.paidFees > 0 || a.commissionDue > 0);
  const totalAP = apItems.reduce((s, a) => s + Math.max(0, a.outstanding), 0);

  // Transactions filtered by type
  const filteredTxn = txnFilter === "all" ? scopedTxns : scopedTxns.filter(t => t.type.toLowerCase() === txnFilter);

  // CRUD
  const openAddTxn = () => { setForm({ date: new Date().toISOString().slice(0, 10), type: "Expense", category: "", description: "", amount: "", account: coa[0]?.name || "Main Account", billingEntityId: entityFilter !== "all" ? entityFilter : (billingEntities[0]?.id || ""), attachment: null }); setModal("addTxn"); };
  const saveTxn = () => { const { attachment, ...rest } = form; setData(d => ({ ...d, transactions: [{ ...rest, id: genId("TXN"), amount: Number(rest.amount), attachment: attachment || null }, ...(d.transactions || [])] })); setModal(null); };
  const removeTxn = (id) => { if (confirm("Delete?")) setData(d => ({ ...d, transactions: (d.transactions || []).filter(t => t.id !== id) })); };
  const reverseTxn = (t) => {
    if (t.category === "Reversal") { alert("Cannot reverse a reversal entry."); return; }
    if (t.description?.startsWith("[REVERSED]")) { alert("This transaction has already been reversed."); return; }
    if (!confirm(`Reverse "${t.description}"?

This will create a counter-entry to cancel this transaction.`)) return;
    const reversal = {
      id: genId("TXN"),
      date: new Date().toISOString().slice(0, 10),
      type: t.type === "Income" ? "Expense" : "Income",
      category: "Reversal",
      description: `[REVERSED] ${t.description}`,
      amount: t.amount,
      account: t.account,
      billingEntityId: t.billingEntityId || "",
      reversedFrom: t.id,
      attachment: null,
    };
    setData(d => ({ ...d, transactions: [reversal, ...(d.transactions || [])] }));
  };
  const openAddCOA = () => { setCoaForm({ code: "", name: "", type: "Asset", billingEntityId: entityFilter !== "all" ? entityFilter : "" }); setModal("addCOA"); };
  const saveCOA = () => { setData(d => ({ ...d, chartOfAccounts: [...(d.chartOfAccounts || []), { ...coaForm, id: genId("COA"), status: "Active" }] })); setModal(null); };
  const removeCOA = (id) => { if (confirm("Remove this account?")) setData(d => ({ ...d, chartOfAccounts: (d.chartOfAccounts || []).filter(c => c.id !== id) })); };

  // Scoped COA
  const scopedCOA = entityFilter === "all" ? coa : coa.filter(c => !c.billingEntityId || c.billingEntityId === entityFilter);

  // P&L per entity builder
  const buildPL = (eid) => {
    const etxns = eid === "all" ? transactions : transactions.filter(t => t.billingEntityId === eid);
    const efees = eid === "all" ? fees : fees.filter(f => { const p = programs.find(pr=>pr.id===f.programId); return p?.billingEntityId === eid; });
    const revenue = efees.reduce((s,f)=>s+(f.paid||0),0);
    const otherIncome = etxns.filter(t=>t.type==="Income").reduce((s,t)=>s+t.amount,0);
    const expenses = etxns.filter(t=>t.type==="Expense").reduce((s,t)=>s+t.amount,0);
    const byExpCat = {};
    etxns.filter(t=>t.type==="Expense").forEach(t=>{ byExpCat[t.category||"Other"]=(byExpCat[t.category||"Other"]||0)+t.amount; });
    const grossProfit = revenue - expenses;
    const netProfit = revenue + otherIncome - expenses;
    return { revenue, otherIncome, expenses, byExpCat, grossProfit, netProfit };
  };

  // Category breakdowns for reports
  const incomeByCategory = {};
  const expenseByCategory = {};
  scopedTxns.forEach(t => {
    const cat = t.category || "Other";
    if (t.type === "Income") incomeByCategory[cat] = (incomeByCategory[cat] || 0) + t.amount;
    else expenseByCategory[cat] = (expenseByCategory[cat] || 0) + t.amount;
  });

  const entityName = entityFilter === "all" ? "All Entities" : (billingEntities.find(e=>e.id===entityFilter)?.name || entityFilter);

  // ── Entity Selector Bar ──
  const EntityBar = () => (
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:20,padding:"10px 14px",background:"var(--bg-surface)",borderRadius:8,border:"1px solid var(--border)"}}>
      <span style={{fontSize:12,fontWeight:600,color:"var(--text-muted)",whiteSpace:"nowrap"}}>🏦 Entity:</span>
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        <button className={`btn btn-sm ${entityFilter==="all"?"btn-primary":"btn-ghost"}`} onClick={()=>setEntityFilter("all")}>All Entities</button>
        {billingEntities.filter(e=>e.active!==false).map(e=>(
          <button key={e.id} className={`btn btn-sm ${entityFilter===e.id?"btn-primary":"btn-ghost"}`} onClick={()=>setEntityFilter(e.id)}>{e.name}</button>
        ))}
      </div>
      {entityFilter !== "all" && (
        <span style={{marginLeft:"auto",fontSize:11,color:"var(--accent-blue)",fontWeight:600,background:"rgba(59,130,246,0.1)",padding:"2px 8px",borderRadius:4}}>{entityName}</span>
      )}
    </div>
  );

  return (
    <div>
      {!modal && (<>
      {!embedded&&<div className="page-header"><h1>Finance & Accounting</h1><p>Track income, expenses, AR/AP, and chart of accounts by entity</p></div>}

      <EntityBar />

      <div className="stat-grid">
        <div className="stat-card stat-emerald"><div className="label">Fee Revenue</div><div className="value">{formatCurrency(feeRevenue)}</div></div>
        <div className="stat-card stat-blue"><div className="label">Other Income</div><div className="value">{formatCurrency(totalIncome)}</div></div>
        <div className="stat-card stat-rose"><div className="label">Total Expenses</div><div className="value">{formatCurrency(totalExpense)}</div></div>
        <div className="stat-card stat-amber"><div className="label">AR Outstanding</div><div className="value">{formatCurrency(totalAR)}</div></div>
      </div>

      <div className="toolbar" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {[["transactions","Transactions"],["ar","Receivables (AR)"],["ap","Payables (AP)"],["coa","Chart of Accounts"],["pl","P&L Statement"],["reports","Reports"],["settings","⚙ Settings"]].map(([k,label]) => (
            <button key={k} className={`btn btn-sm ${tab===k?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(k)}>{label}</button>
          ))}
        </div>
      </div>

      {/* ── Transactions ── */}
      {tab === "transactions" && (
        <div>
          <div className="toolbar">
            <div style={{display:"flex",gap:4}}>{["all","income","expense"].map(t=>(<button key={t} className={`btn btn-sm ${txnFilter===t?"btn-primary":"btn-ghost"}`} onClick={()=>setTxnFilter(t)} style={{textTransform:"capitalize"}}>{t}</button>))}</div>
            <div style={{flex:1}}/><button className="btn btn-primary" onClick={openAddTxn}><Icon name="plus" size={16}/>Add Transaction</button>
          </div>
          <div className="card"><div className="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Entity</th><th>Account</th><th className="text-right">Amount</th><th></th></tr></thead><tbody>
            {filteredTxn.length===0 ? <tr><td colSpan={8} className="empty-state">No transactions</td></tr> :
            filteredTxn.sort((a,b)=>b.date.localeCompare(a.date)).map(t => {
              const ent = billingEntities.find(e=>e.id===t.billingEntityId);
              return (
                <tr key={t.id} style={{opacity:t.category==="Reversal"||t.description?.startsWith("[REVERSED]")?0.65:1,background:t.category==="Reversal"?"rgba(244,63,94,0.03)":""}}>
                  <td>{t.date}</td>
                  <td style={{color:"var(--text-primary)"}}>
                    {t.category==="Reversal"&&<span style={{fontSize:10,background:"rgba(244,63,94,0.12)",color:"var(--accent-rose)",borderRadius:4,padding:"1px 5px",marginRight:5,fontWeight:600}}>REVERSAL</span>}
                    {t.description}
                  </td>
                  <td>{t.category}</td>
                  <td><Badge type={t.type.toLowerCase()}>{t.type}</Badge></td>
                  <td style={{fontSize:11,color:"var(--text-muted)"}}>{ent?.name||"—"}</td>
                  <td>{t.account}</td>
                  <td className="text-right" style={{fontWeight:600,color:t.type==="Income"?"var(--accent-emerald)":"var(--accent-rose)"}}>{t.type==="Income"?"+":"-"}{formatCurrency(t.amount)}</td>
                  <td>
                    <div style={{display:"flex",gap:4,justifyContent:"flex-end",alignItems:"center"}}>
                      {t.category!=="Reversal"&&!t.description?.startsWith("[REVERSED]")&&(
                        <button className="btn-icon" title="Reverse transaction" onClick={()=>reverseTxn(t)} style={{color:"var(--accent-amber)"}}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.41"/></svg>
                        </button>
                      )}
                      {t.category==="Reversal"&&(
                        <button className="btn btn-sm" title="Undo this reversal" onClick={()=>{ if(confirm("Undo this reversal? The reversal entry will be deleted.")) removeTxn(t.id); }}
                          style={{fontSize:11,padding:"2px 8px",background:"rgba(245,158,11,0.12)",color:"var(--accent-amber)",border:"1px solid rgba(245,158,11,0.3)",borderRadius:4,fontWeight:600,cursor:"pointer"}}>
                          ↩ Undo
                        </button>
                      )}
                      <button className="btn-icon" onClick={()=>removeTxn(t.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── AR ── */}
      {tab === "ar" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-amber"><div className="label">Total Receivable</div><div className="value">{formatCurrency(totalAR)}</div></div>
            <div className="stat-card stat-rose"><div className="label">Overdue</div><div className="value">{arItems.filter(f=>f.status==="Overdue").length}</div></div>
            <div className="stat-card stat-blue"><div className="label">Pending</div><div className="value">{arItems.filter(f=>f.status==="Pending").length}</div></div>
          </div>
          <div className="card"><div className="card-header"><h3>Accounts Receivable — Unpaid Student Fees {entityFilter!=="all"&&`(${entityName})`}</h3></div><div className="table-wrap"><table><thead><tr><th>Student</th><th>Description</th><th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th><th>Due Date</th><th>Status</th></tr></thead><tbody>
            {arItems.length===0 ? <tr><td colSpan={7} className="empty-state">All fees collected</td></tr> :
            arItems.map(f=>(
              <tr key={f.id}>
                <td style={{color:"var(--text-primary)"}}>{f.studentName}</td><td>{f.description}</td>
                <td className="text-right">{formatCurrency(f.amount)}</td><td className="text-right">{formatCurrency(f.paid||0)}</td>
                <td className="text-right" style={{fontWeight:600,color:"var(--accent-amber)"}}>{formatCurrency(f.outstanding)}</td>
                <td>{f.dueDate}</td><td><Badge type={f.status?.toLowerCase()||"pending"}>{f.status||"Pending"}</Badge></td>
              </tr>
            ))}
            {arItems.length>0&&<tr><td colSpan={4} style={{fontWeight:600,textAlign:"right"}}>Total Outstanding</td><td className="text-right" style={{fontWeight:700,color:"var(--accent-amber)",fontSize:15}}>{formatCurrency(totalAR)}</td><td colSpan={2}/></tr>}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── AP ── */}
      {tab === "ap" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-rose"><div className="label">Total Payable</div><div className="value">{formatCurrency(totalAP)}</div></div>
            <div className="stat-card stat-violet"><div className="label">Partners</div><div className="value">{apItems.length}</div></div>
          </div>
          <div className="card"><div className="card-header"><h3>Accounts Payable — Partner Commissions</h3></div><div className="table-wrap"><table><thead><tr><th>Partner</th><th>Commission</th><th className="text-right">Fees Collected</th><th className="text-right">Due</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th></tr></thead><tbody>
            {apItems.length===0?<tr><td colSpan={6} className="empty-state">No payables</td></tr>:
            apItems.map(a=>(
              <tr key={a.agencyId}>
                <td style={{color:"var(--text-primary)",fontWeight:500}}>{a.agencyName}</td>
                <td style={{fontSize:12}}>{a.commissionType==="fixed"?`฿${Number(a.commission||0).toLocaleString()}`:`${a.commission||0}%`}</td>
                <td className="text-right">{formatCurrency(a.paidFees)}</td>
                <td className="text-right">{formatCurrency(a.commissionDue)}</td>
                <td className="text-right">{formatCurrency(a.commissionPaid)}</td>
                <td className="text-right" style={{fontWeight:600,color:a.outstanding>0?"var(--accent-rose)":"var(--accent-emerald)"}}>{formatCurrency(Math.max(0,a.outstanding))}</td>
              </tr>
            ))}
            {apItems.length>0&&<tr><td colSpan={5} style={{fontWeight:600,textAlign:"right"}}>Total Payable</td><td className="text-right" style={{fontWeight:700,color:"var(--accent-rose)",fontSize:15}}>{formatCurrency(totalAP)}</td></tr>}
          </tbody></table></div></div>
        </div>
      )}

      {/* ── Chart of Accounts ── */}
      {tab === "coa" && (
        <div>
          <div style={{display:"flex",justifyContent:"flex-end",marginBottom:16}}>
            <button className="btn btn-primary" onClick={openAddCOA}><Icon name="plus" size={16}/>Add Account</button>
          </div>
          {COA_TYPES.map(type => {
            const accounts = scopedCOA.filter(c=>c.type===type);
            if (accounts.length===0) return null;
            return (
              <div key={type} className="card" style={{marginBottom:16}}>
                <div className="card-header"><h3>{type}</h3><span style={{fontSize:12,color:"var(--text-muted)"}}>{accounts.length} account(s)</span></div>
                <div className="table-wrap"><table><thead><tr><th>Code</th><th>Account Name</th><th>Entity</th><th>Status</th><th></th></tr></thead><tbody>
                  {accounts.sort((a,b)=>a.code.localeCompare(b.code)).map(c=>{
                    const ent = billingEntities.find(e=>e.id===c.billingEntityId);
                    return (
                      <tr key={c.id}>
                        <td style={{fontWeight:600,color:"var(--accent-blue)"}}>{c.code}</td>
                        <td style={{color:"var(--text-primary)"}}>{c.name}</td>
                        <td style={{fontSize:11,color:"var(--text-muted)"}}>{ent?.name||"Shared"}</td>
                        <td><Badge type={c.status?.toLowerCase()||"active"}>{c.status||"Active"}</Badge></td>
                        <td><button className="btn-icon" onClick={()=>removeCOA(c.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button></td>
                      </tr>
                    );
                  })}
                </tbody></table></div>
              </div>
            );
          })}
          {scopedCOA.length===0&&<div className="card"><div className="card-body"><div className="empty-state">No accounts yet — add your first account</div></div></div>}
        </div>
      )}

      {/* ── P&L Statement ── */}
      {tab === "pl" && (
        <div>
          {/* Consolidated P&L if "All" selected */}
          {entityFilter === "all" ? (
            <div>
              {/* Summary across all entities */}
              {(() => {
                const pl = buildPL("all");
                return (
                  <div className="card" style={{marginBottom:24}}>
                    <div className="card-header"><h3>📊 Consolidated P&L — All Entities</h3></div>
                    <div className="card-body">
                      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:16,marginBottom:20}}>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Fee Revenue</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Other Income</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-blue)"}}>{formatCurrency(pl.otherIncome)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Total Expenses</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-rose)"}}>{formatCurrency(pl.expenses)}</div></div>
                        <div style={{textAlign:"center",padding:16,background:pl.netProfit>=0?"rgba(34,197,94,0.08)":"rgba(239,68,68,0.08)",borderRadius:8,border:`1px solid ${pl.netProfit>=0?"rgba(34,197,94,0.3)":"rgba(239,68,68,0.3)"}`}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Net Profit</div><div style={{fontSize:20,fontWeight:700,color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{formatCurrency(pl.netProfit)}</div></div>
                      </div>
                    </div>
                  </div>
                );
              })()}
              {/* Per-entity breakdown */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                {billingEntities.filter(e=>e.active!==false).map(e=>{
                  const pl = buildPL(e.id);
                  return (
                    <div key={e.id} className="card">
                      <div className="card-header">
                        <h3>{e.name}</h3>
                        <span style={{fontSize:11,padding:"2px 8px",borderRadius:4,fontWeight:600,background:pl.netProfit>=0?"rgba(34,197,94,0.1)":"rgba(239,68,68,0.1)",color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{pl.netProfit>=0?"Profit":"Loss"}: {formatCurrency(Math.abs(pl.netProfit))}</span>
                      </div>
                      <div className="card-body" style={{padding:"12px 16px"}}>
                        <div style={{fontSize:13,display:"flex",flexDirection:"column",gap:6}}>
                          <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Fee Revenue</span><span style={{fontWeight:600,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue)}</span></div>
                          {pl.otherIncome>0&&<div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Other Income</span><span style={{fontWeight:600,color:"var(--accent-blue)"}}>{formatCurrency(pl.otherIncome)}</span></div>}
                          <div style={{borderTop:"1px solid var(--border)",margin:"4px 0"}}/>
                          <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"var(--text-secondary)"}}>Expenses</span><span style={{fontWeight:600,color:"var(--accent-rose)"}}>({formatCurrency(pl.expenses)})</span></div>
                          {Object.entries(pl.byExpCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                            <div key={cat} style={{display:"flex",justifyContent:"space-between",paddingLeft:12,fontSize:12}}><span style={{color:"var(--text-muted)"}}>{cat}</span><span style={{color:"var(--text-secondary)"}}>({formatCurrency(amt)})</span></div>
                          ))}
                          <div style={{borderTop:"1px solid var(--border)",margin:"4px 0"}}/>
                          <div style={{display:"flex",justifyContent:"space-between",fontWeight:700}}><span>Net Profit / Loss</span><span style={{color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{formatCurrency(pl.netProfit)}</span></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {billingEntities.length===0&&<div className="card"><div className="card-body"><div className="empty-state">No billing entities — create one in Billing Entities</div></div></div>}
              </div>
            </div>
          ) : (
            /* Single entity P&L */
            (() => {
              const pl = buildPL(entityFilter);
              return (
                <div className="card">
                  <div className="card-header"><h3>📊 P&L Statement — {entityName}</h3></div>
                  <div className="card-body">
                    <table style={{width:"100%",borderCollapse:"collapse",fontSize:14}}>
                      <tbody>
                        <tr style={{background:"var(--bg-surface)"}}><td colSpan={2} style={{padding:"8px 12px",fontWeight:700,color:"var(--text-primary)",fontSize:13,letterSpacing:".04em",textTransform:"uppercase"}}>Revenue</td></tr>
                        <tr><td style={{padding:"8px 12px 4px 24px",color:"var(--text-secondary)"}}>Fee Revenue (collected)</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:600,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue)}</td></tr>
                        {pl.otherIncome>0&&<tr><td style={{padding:"4px 12px 8px 24px",color:"var(--text-secondary)"}}>Other Income</td><td style={{padding:"4px 12px",textAlign:"right",fontWeight:600,color:"var(--accent-blue)"}}>{formatCurrency(pl.otherIncome)}</td></tr>}
                        <tr style={{borderTop:"1px solid var(--border)"}}><td style={{padding:"8px 12px",fontWeight:700}}>Total Revenue</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(pl.revenue+pl.otherIncome)}</td></tr>
                        <tr style={{background:"var(--bg-surface)"}}><td colSpan={2} style={{padding:"8px 12px",fontWeight:700,color:"var(--text-primary)",fontSize:13,letterSpacing:".04em",textTransform:"uppercase",marginTop:8}}>Expenses</td></tr>
                        {Object.entries(pl.byExpCat).length===0
                          ? <tr><td colSpan={2} style={{padding:"8px 12px 8px 24px",color:"var(--text-muted)",fontSize:12}}>No expenses recorded</td></tr>
                          : Object.entries(pl.byExpCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                            <tr key={cat}><td style={{padding:"6px 12px 6px 24px",color:"var(--text-secondary)"}}>{cat}</td><td style={{padding:"6px 12px",textAlign:"right",color:"var(--accent-rose)"}}>({formatCurrency(amt)})</td></tr>
                          ))
                        }
                        <tr style={{borderTop:"1px solid var(--border)"}}><td style={{padding:"8px 12px",fontWeight:700}}>Total Expenses</td><td style={{padding:"8px 12px",textAlign:"right",fontWeight:700,color:"var(--accent-rose)"}}>({formatCurrency(pl.expenses)})</td></tr>
                        <tr style={{borderTop:"2px solid var(--border)",background:pl.netProfit>=0?"rgba(34,197,94,0.05)":"rgba(239,68,68,0.05)"}}><td style={{padding:"14px 12px",fontWeight:800,fontSize:16}}>Net Profit / Loss</td><td style={{padding:"14px 12px",textAlign:"right",fontWeight:800,fontSize:16,color:pl.netProfit>=0?"var(--accent-emerald)":"var(--accent-rose)"}}>{formatCurrency(pl.netProfit)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* ── Reports ── */}
      {tab === "reports" && (
        <div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
            <div className="card">
              <div className="card-header"><h3>Income by Category</h3></div>
              <div className="card-body">
                {Object.keys(incomeByCategory).length===0?<div className="empty-state">No income recorded</div>:
                Object.entries(incomeByCategory).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                  <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <span style={{color:"var(--text-primary)",fontWeight:500}}>{cat}</span>
                    <span style={{fontWeight:600,color:"var(--accent-emerald)"}}>{formatCurrency(amt)}</span>
                  </div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",padding:"12px 0 0",fontWeight:700}}><span>Total Income</span><span style={{color:"var(--accent-emerald)"}}>{formatCurrency(totalIncome)}</span></div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3>Expense by Category</h3></div>
              <div className="card-body">
                {Object.keys(expenseByCategory).length===0?<div className="empty-state">No expenses recorded</div>:
                Object.entries(expenseByCategory).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                  <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
                    <span style={{color:"var(--text-primary)",fontWeight:500}}>{cat}</span>
                    <span style={{fontWeight:600,color:"var(--accent-rose)"}}>{formatCurrency(amt)}</span>
                  </div>
                ))}
                <div style={{display:"flex",justifyContent:"space-between",padding:"12px 0 0",fontWeight:700}}><span>Total Expenses</span><span style={{color:"var(--accent-rose)"}}>{formatCurrency(totalExpense)}</span></div>
              </div>
            </div>
          </div>
          <div className="card" style={{marginTop:16}}>
            <div className="card-header"><h3>Summary {entityFilter!=="all"&&`— ${entityName}`}</h3></div>
            <div className="card-body">
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:16}}>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Fee Revenue</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-emerald)"}}>{formatCurrency(feeRevenue)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Expenses</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-rose)"}}>{formatCurrency(totalExpense)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Receivables</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-amber)"}}>{formatCurrency(totalAR)}</div></div>
                <div style={{textAlign:"center",padding:16,background:"var(--bg-surface)",borderRadius:8}}><div style={{fontSize:11,color:"var(--text-muted)",marginBottom:4}}>Payables</div><div style={{fontSize:20,fontWeight:700,color:"var(--accent-violet)"}}>{formatCurrency(totalAP)}</div></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Settings ── */}
      {tab === "settings" && (
        <div>
          <div style={{background:"var(--bg-card)",border:"1px solid var(--border)",borderRadius:12,padding:"24px",maxWidth:600}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:4,display:"flex",alignItems:"center",gap:8}}>
              💳 Stripe Payment Integration
              {stripeSaved&&<span style={{fontSize:11,background:"rgba(34,197,94,0.12)",color:"var(--accent-emerald)",borderRadius:4,padding:"2px 8px",fontWeight:600}}>✓ Configured</span>}
            </div>
            <p style={{fontSize:13,color:"var(--text-muted)",marginBottom:20}}>Set your Stripe Publishable Key to enable card payments on the student application form.</p>
            <div style={{display:"flex",gap:10,alignItems:"flex-end",marginBottom:12}}>
              <div style={{flex:1}}>
                <label style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",display:"block",marginBottom:4}}>Publishable Key <span style={{fontWeight:400,color:"var(--text-muted)"}}>(pk_live_... or pk_test_...)</span></label>
                <input value={stripePk} onChange={e=>setStripePk(e.target.value)} placeholder="pk_live_..." style={{width:"100%",padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)",fontFamily:"monospace",boxSizing:"border-box"}}/>
              </div>
              <button className="btn btn-primary" style={{flexShrink:0}} onClick={()=>{ if(!stripePk.trim()){alert("Please paste your Stripe Publishable Key");return;} if(!stripePk.startsWith("pk_")){alert("Must start with pk_live_ or pk_test_");return;} localStorage.setItem("stripePk",stripePk.trim()); setStripeSaved(true); }}>Save</button>
              {stripeSaved&&<button className="btn btn-ghost" style={{flexShrink:0,color:"var(--accent-rose)"}} onClick={()=>{localStorage.removeItem("stripePk");setStripePk("");setStripeSaved(false);}}>Clear</button>}
            </div>
            <div style={{fontSize:11,color:"var(--text-muted)",lineHeight:1.6}}>✅ Publishable key is safe to store here — visible only in your browser.<br/>🔒 Secret key must be in <strong>Netlify → Environment Variables → STRIPE_SECRET_KEY</strong></div>
          </div>
        </div>
      )}

      </>)}
      {modal === "addTxn" && (
        <PagePanel title="Add Transaction" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveTxn}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Date</label><input type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></div>
            <div className="form-group"><label>Type</label><select value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))}><option>Income</option><option>Expense</option></select></div>
            <div className="form-group full"><label>Description</label><input value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/></div>
            <div className="form-group"><label>Category</label><select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}><option value="">Select...</option><option>Tuition</option><option>Registration</option><option>Commission</option><option>Salary</option><option>Rent</option><option>Utilities</option><option>Marketing</option><option>Supplies</option><option>Other</option></select></div>
            <div className="form-group"><label>Billing Entity</label><select value={form.billingEntityId||""} onChange={e=>setForm(f=>({...f,billingEntityId:e.target.value}))}><option value="">— Unassigned —</option>{billingEntities.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
            <div className="form-group"><label>Account</label><select value={form.account} onChange={e=>setForm(f=>({...f,account:e.target.value}))}>{coa.length>0?coa.map(c=><option key={c.id} value={c.name}>{c.code} - {c.name}</option>):<option>Main Account</option>}</select></div>
            <div className="form-group"><label>Amount</label><input type="number" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))}/></div>
            <div className="form-group full">
              <FileUpload files={form.attachment?[form.attachment]:[]} onChange={files=>setForm(f=>({...f,attachment:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png,.xlsx,.csv" multiple={false} label="Attachment / Receipt (optional)" hint="Invoice, receipt, or supporting document — max 5MB"/>
            </div>
          </div>
        </PagePanel>
      )}
      {modal === "addCOA" && (
        <PagePanel title="Add Account" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveCOA} disabled={!coaForm.code||!coaForm.name}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Account Code</label><input value={coaForm.code} onChange={e=>setCoaForm(f=>({...f,code:e.target.value}))} placeholder="e.g. 6000"/></div>
            <div className="form-group"><label>Account Type</label><select value={coaForm.type} onChange={e=>setCoaForm(f=>({...f,type:e.target.value}))}>{COA_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
            <div className="form-group full"><label>Account Name</label><input value={coaForm.name} onChange={e=>setCoaForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Insurance Expense"/></div>
            <div className="form-group full"><label>Billing Entity <span style={{fontWeight:400,color:"var(--text-muted)"}}>optional — leave blank for shared accounts</span></label><select value={coaForm.billingEntityId||""} onChange={e=>setCoaForm(f=>({...f,billingEntityId:e.target.value}))}><option value="">Shared (all entities)</option>{billingEntities.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
          </div>
        </PagePanel>
      )}
    </div>
  );
};

/* ─────────────────────── PARTNER PORTAL (agency role users) ─────────────────────── */
const AgencyPortalUser = ({ data, setData, user }) => {
  const agency = data.agencies.find(a => a.id === user.agencyId);
  // Sub-partners: agencies whose parentId = this agency
  const subPartners = (data.agencies||[]).filter(a => a.parentId === user.agencyId);
  const allAgencyIds = [user.agencyId, ...subPartners.map(a=>a.id)];
  const myStudents = data.students.filter(s => allAgencyIds.includes(s.agencyId));
  const [tab, setTab] = useState("students");
  const [actingAsSubId, setActingAsSubId] = useState(null);
  const [modal, setModal] = useState(null);
  const [studentForm, setStudentForm] = useState({});
  const [evidenceForm, setEvidenceForm] = useState({});

  const openAddStudent = () => {
    setStudentForm({ firstName:"",lastName:"",email:"",phone:"",dob:"",gender:"Male",nationality:"",passportNumber:"",programId:(data.programs||[])[0]?.id||"",intake:"",notes:"",documents:[] });
    setModal("addStudent");
  };

  const submitStudent = () => {
    if (!studentForm.firstName || !studentForm.lastName || !studentForm.programId) { alert("Please fill in First Name, Last Name and Program."); return; }
    const item = { id: genId("AQ"), type: "student", agencyId: user.agencyId, agencyName: agency?.name||"", studentData: { ...studentForm }, submittedAt: new Date().toISOString().slice(0,10), status: "pending", reviewNotes: "" };
    setData(d => ({ ...d, approvalQueue: [...(d.approvalQueue||[]), item] }));
    setModal(null);
    alert("Student submitted for school approval.");
  };

  const openEvidence = () => {
    setEvidenceForm({ studentId: myStudents[0]?.id||"", amount:"", payDate: new Date().toISOString().slice(0,10), ref:"", notes:"", receipt: null });
    setModal("evidence");
  };

  const submitEvidence = () => {
    if (!evidenceForm.studentId || !evidenceForm.amount) { alert("Please select a student and enter an amount."); return; }
    const stu = data.students.find(s => s.id === evidenceForm.studentId);
    const item = { id: genId("AQ"), type: "payment", agencyId: user.agencyId, agencyName: agency?.name||"", studentId: evidenceForm.studentId, studentName: stu ? `${stu.firstName} ${stu.lastName}` : evidenceForm.studentId, paymentData: { ...evidenceForm }, submittedAt: new Date().toISOString().slice(0,10), status: "pending", reviewNotes: "" };
    setData(d => ({ ...d, approvalQueue: [...(d.approvalQueue||[]), item] }));
    setModal(null);
    alert("Payment evidence submitted for review.");
  };

  const myQueue = (data.approvalQueue||[]).filter(q => q.agencyId === user.agencyId);
  const fmtCur = n => `฿${Number(n).toLocaleString()}`;

  return (
    <div>
      {!modal && (<>
      <div className="page-header"><h1>{agency?.name||"Partner Portal"}</h1><p>Manage your students and payment submissions</p></div>
      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">My Students</div><div className="value">{myStudents.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Approved</div><div className="value">{myStudents.filter(s=>s.status==="Active"||s.status==="Graduated").length}</div></div>
        <div className="stat-card stat-amber"><div className="label">Pending Approval</div><div className="value">{myQueue.filter(q=>q.status==="pending").length}</div></div>
        <div className="stat-card stat-rose"><div className="label">Outstanding Fees</div><div className="value">{myStudents.filter(s=>(data.fees||[]).some(f=>f.studentId===s.id&&f.status!=="Paid"&&f.status!=="")).length}</div></div>
      </div>
      {subPartners.length > 0 && (
        <div style={{background:"rgba(59,130,246,0.06)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:9,padding:"12px 16px",marginBottom:16,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <span style={{fontSize:13,fontWeight:600,color:"var(--accent-blue)"}}>Sub-Partners ({subPartners.length})</span>
          <select value={actingAsSubId||""} onChange={e=>setActingAsSubId(e.target.value||null)} style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:13,color:"var(--text-primary)",fontFamily:"var(--font-body)",minWidth:200}}>
            <option value="">— View all / select sub-partner —</option>
            {subPartners.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {actingAsSubId && <span style={{fontSize:12,color:"var(--accent-blue)",fontWeight:600}}>Viewing: {subPartners.find(a=>a.id===actingAsSubId)?.name}</span>}
        </div>
      )}
      {actingAsSubId ? (
        <AgencyPortalUser data={data} setData={setData} user={{...user, role:"agency", agencyId:actingAsSubId, name:subPartners.find(a=>a.id===actingAsSubId)?.name||""}} />
      ) : (
      <>
      <div className="toolbar" style={{marginBottom:20}}>
        {["students","payments","submissions"].map(t=>(
          <button key={t} className={`btn btn-sm ${tab===t?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(t)} style={{textTransform:"capitalize"}}>
            {t==="submissions"?"My Submissions":t==="payments"?"Payment Status":"My Students"}
          </button>
        ))}
      </div>

      {tab === "students" && (
        <div>
          <div className="toolbar"><div style={{flex:1}}/><button className="btn btn-primary" onClick={openAddStudent}><Icon name="plus" size={16}/>Add Student</button></div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>ID</th><th>Name</th><th>Program</th><th>Intake</th><th>Status</th></tr></thead>
            <tbody>
              {myStudents.length === 0 ? <tr><td colSpan={5} className="empty-state">No students yet. Add your first student above.</td></tr> :
              myStudents.map(s => (<tr key={s.id}>
                <td style={{fontWeight:600,color:"var(--text-primary)"}}>{s.id}</td>
                <td style={{color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</td>
                <td>{data.programs?.find(p=>p.id===s.programId)?.name||"—"}</td>
                <td>{s.intake}</td>
                <td><Badge type={s.status.toLowerCase()}>{s.status}</Badge></td>
              </tr>))}
            </tbody>
          </table></div></div>
        </div>
      )}

      {tab === "payments" && (
        <div>
          <div className="toolbar"><div style={{flex:1}}/><button className="btn btn-primary" onClick={openEvidence}><Icon name="upload" size={16}/>Submit Evidence</button></div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>Student</th><th>Description</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th>Due Date</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {myStudents.flatMap(s => (data.fees||[]).filter(f=>f.studentId===s.id).map(f=>({...f,studentName:`${s.firstName} ${s.lastName}`}))).length === 0
                ? <tr><td colSpan={7} className="empty-state">No fee records for your students</td></tr>
                : myStudents.flatMap(s => (data.fees||[]).filter(f=>f.studentId===s.id).map(f=>({...f,studentName:`${s.firstName} ${s.lastName}`}))).map(f => (
                  <tr key={f.id}>
                    <td style={{color:"var(--text-primary)",fontWeight:500}}>{f.studentName}</td>
                    <td>{f.description}</td>
                    <td className="text-right" style={{fontWeight:600}}>{fmtCur(f.amount)}</td>
                    <td className="text-right">{fmtCur(f.paid)}</td>
                    <td style={{color:f.status==="Overdue"?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate}</td>
                    <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
                    <td>{f.status !== "Paid" && <button className="btn btn-sm btn-ghost" onClick={openEvidence}><Icon name="upload" size={12}/>Evidence</button>}</td>
                  </tr>
                ))
              }
            </tbody>
          </table></div></div>
        </div>
      )}

      {tab === "submissions" && (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>Type</th><th>Student / Details</th><th>Submitted</th><th>Status</th><th>Review Notes</th></tr></thead>
          <tbody>
            {myQueue.length === 0 ? <tr><td colSpan={5} className="empty-state">No submissions yet</td></tr> :
            [...myQueue].reverse().map(q => (<tr key={q.id}>
              <td><Badge type={q.type==="student"?"info":"partial"}>{q.type==="student"?"New Student":"Payment Evidence"}</Badge></td>
              <td style={{color:"var(--text-primary)"}}>{q.type==="student"?`${q.studentData.firstName} ${q.studentData.lastName}`:`${q.studentName} — ฿${Number(q.paymentData.amount).toLocaleString()}`}</td>
              <td style={{color:"var(--text-secondary)"}}>{q.submittedAt}</td>
              <td><Badge type={q.status==="approved"?"active":q.status==="rejected"?"danger":"pending"}>{q.status}</Badge></td>
              <td style={{color:"var(--text-muted)",fontSize:12}}>{q.reviewNotes||"—"}</td>
            </tr>))}
          </tbody>
        </table></div></div>
      )}

      </>
      )}
      </>)}

      {/* Add Student Modal */}
      {modal === "addStudent" && (
        <PagePanel title="Add New Student" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={submitStudent}>Submit for Approval</button></>}>
          <div style={{background:"var(--accent-amber-soft)",padding:"10px 14px",borderRadius:8,marginBottom:16,fontSize:13,color:"var(--accent-amber)"}}>
            This submission will be reviewed by school staff before the student is enrolled.
          </div>
          <div className="form-grid">
            <div className="form-group"><label>First Name *</label><input value={studentForm.firstName||""} onChange={e=>setStudentForm(f=>({...f,firstName:e.target.value}))}/></div>
            <div className="form-group"><label>Last Name *</label><input value={studentForm.lastName||""} onChange={e=>setStudentForm(f=>({...f,lastName:e.target.value}))}/></div>
            <div className="form-group"><label>Email</label><input value={studentForm.email||""} onChange={e=>setStudentForm(f=>({...f,email:e.target.value}))}/></div>
            <div className="form-group"><label>Phone</label><input value={studentForm.phone||""} onChange={e=>setStudentForm(f=>({...f,phone:e.target.value}))}/></div>
            <div className="form-group"><label>Date of Birth</label><input type="date" value={studentForm.dob||""} onChange={e=>setStudentForm(f=>({...f,dob:e.target.value}))}/></div>
            <div className="form-group"><label>Gender</label><select value={studentForm.gender||"Male"} onChange={e=>setStudentForm(f=>({...f,gender:e.target.value}))}><option>Male</option><option>Female</option><option>Other</option></select></div>
            <div className="form-group"><label>Nationality</label><input value={studentForm.nationality||""} onChange={e=>setStudentForm(f=>({...f,nationality:e.target.value}))}/></div>
            <div className="form-group"><label>Passport Number</label><input value={studentForm.passportNumber||""} onChange={e=>setStudentForm(f=>({...f,passportNumber:e.target.value}))}/></div>
            <div className="form-group"><label>Program *</label>
              <select value={studentForm.programId||""} onChange={e=>setStudentForm(f=>({...f,programId:e.target.value}))}>
                <option value="">Select program...</option>
                {(data.programs||[]).filter(p => { const ab = (data.awardBodies||[]).find(a=>a.id===p.awardBodyId); return !ab || ab.status !== "Inactive"; }).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Intake</label>
              <div style={{display:"flex",gap:6}}>
                {(()=>{
                  const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                  const curYear=new Date().getFullYear();
                  const years=Array.from({length:10},(_,i)=>(curYear-2+i));
                  const parts=(studentForm.intake||"").split("-");
                  const selYear=parts[0]||""; const selMonth=parts[1]||"";
                  const setIntake=(y,m)=>setStudentForm(f=>({...f,intake:(y&&m)?`${y}-${m}`:y||m||""}));
                  return (<>
                    <select value={selMonth} onChange={e=>setIntake(selYear,e.target.value)} style={{flex:1,padding:"9px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13}}>
                      <option value="">Month</option>
                      {months.map(m=><option key={m} value={m}>{m}</option>)}
                    </select>
                    <select value={selYear} onChange={e=>setIntake(e.target.value,selMonth)} style={{flex:1,padding:"9px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13}}>
                      <option value="">Year</option>
                      {years.map(y=><option key={y} value={y}>{y}</option>)}
                    </select>
                  </>);
                })()}
              </div>
            </div>
            <div className="form-group full"><label>Notes</label><textarea value={studentForm.notes||""} onChange={e=>setStudentForm(f=>({...f,notes:e.target.value}))} placeholder="Any additional notes for the school..."/></div>
          </div>
          <hr className="divider"/>
          <FileUpload files={studentForm.documents||[]} onChange={docs=>setStudentForm(f=>({...f,documents:docs}))} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" label="Supporting Documents (Passport, Certificates, etc.)" hint="PDF, Word, Images — up to 5MB each"/>
        </PagePanel>
      )}

      {/* Payment Evidence Modal */}
      {modal === "evidence" && (
        <PagePanel title="Submit Payment Evidence" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={submitEvidence}>Submit Evidence</button></>}>
          <div style={{background:"var(--accent-blue-soft,var(--accent-amber-soft))",padding:"10px 14px",borderRadius:8,marginBottom:16,fontSize:13,color:"var(--accent-blue,var(--accent-amber))"}}>
            Evidence will be reviewed by school staff before payment status is updated.
          </div>
          <div className="form-grid">
            <div className="form-group full"><label>Student *</label>
              <select value={evidenceForm.studentId||""} onChange={e=>setEvidenceForm(f=>({...f,studentId:e.target.value}))}>
                <option value="">Select student...</option>
                {myStudents.map(s=><option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Amount (฿) *</label><input type="number" value={evidenceForm.amount||""} onChange={e=>setEvidenceForm(f=>({...f,amount:e.target.value}))}/></div>
            <div className="form-group"><label>Payment Date</label><input type="date" value={evidenceForm.payDate||""} onChange={e=>setEvidenceForm(f=>({...f,payDate:e.target.value}))}/></div>
            <div className="form-group full"><label>Payment Reference</label><input value={evidenceForm.ref||""} onChange={e=>setEvidenceForm(f=>({...f,ref:e.target.value}))} placeholder="e.g. TXN-20260328"/></div>
            <div className="form-group full"><label>Notes</label><textarea value={evidenceForm.notes||""} onChange={e=>setEvidenceForm(f=>({...f,notes:e.target.value}))} placeholder="e.g. Partial payment for semester 1"/></div>
          </div>
          <hr className="divider"/>
          <FileUpload files={evidenceForm.receipt?[evidenceForm.receipt]:[]} onChange={files=>setEvidenceForm(f=>({...f,receipt:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png" multiple={false} label="Payment Receipt / Slip" hint="Upload receipt — PDF or Image, max 5MB"/>
        </PagePanel>
      )}
    </div>
  );
};

/* ─────────────────────── APPROVAL QUEUE (admin only) ─────────────────────── */
const ApprovalQueue = ({ data, setData, onLog, embedded }) => {
  const queue = data.approvalQueue || [];
  const pending = queue.filter(q => q.status === "pending");
  const reviewed = queue.filter(q => q.status !== "pending");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [rejectNote, setRejectNote] = useState("");

  const openReview = (item, action) => { setSelected({...item, action}); setRejectNote(""); setModal("review"); };

  const confirm = (action) => {
    const now = new Date().toISOString().slice(0,10);
    setData(d => {
      let newQueue = (d.approvalQueue||[]).map(q => q.id === selected.id ? { ...q, status: action, reviewNotes: rejectNote, reviewedAt: now } : q);
      let newStudents = d.students;
      let newFees = d.fees;
      if (action === "approved") {
        if (selected.type === "student") {
          const sd = selected.studentData;
          const newStu = { id: genId("STU"), firstName: sd.firstName, lastName: sd.lastName, email: sd.email||"", phone: sd.phone||"", dob: sd.dob||"", gender: sd.gender||"Male", nationality: sd.nationality||"", passportNumber: sd.passportNumber||"", address: "", programId: sd.programId, intake: sd.intake||"", status: "Active", agencyId: selected.agencyId, enrollDate: now, photo: null, documents: sd.documents||[] };
          newStudents = [...d.students, newStu];
        } else if (selected.type === "payment") {
          const pd = selected.paymentData;
          newFees = (d.fees||[]).map(f => {
            if (f.studentId === selected.studentId && f.status !== "Paid") {
              const paidAmt = Math.min(Number(pd.amount), f.amount - f.paid);
              const newPaid = f.paid + paidAmt;
              return { ...f, paid: newPaid, status: newPaid >= f.amount ? "Paid" : "Partial", paidDate: pd.payDate||now, method: "Partner Evidence" };
            }
            return f;
          });
        }
      }
      return { ...d, approvalQueue: newQueue, students: newStudents, fees: newFees };
    });
    if (onLog) {
      const label = selected.type==="student"
        ? `${selected.studentData?.firstName} ${selected.studentData?.lastName}`
        : `${selected.studentName} — ฿${Number(selected.paymentData?.amount||0).toLocaleString()}`;
      onLog(`Approval Queue: ${action}`, `${selected.type} submission from ${selected.agencyName} — ${label}${rejectNote?` — Reason: ${rejectNote}`:""}`);
    }
    setModal(null);
  };

  return (
    <div>
      {!modal && (<>
      {!embedded&&<div className="page-header"><h1>Approval Queue</h1><p>Review and approve partner submissions</p></div>}
      <div className="stat-grid">
        <div className="stat-card stat-amber"><div className="label">Pending Review</div><div className="value">{pending.length}</div></div>
        <div className="stat-card stat-blue"><div className="label">New Students</div><div className="value">{pending.filter(q=>q.type==="student").length}</div></div>
        <div className="stat-card stat-violet"><div className="label">Payment Evidence</div><div className="value">{pending.filter(q=>q.type==="payment").length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Approved Today</div><div className="value">{reviewed.filter(q=>q.status==="approved"&&q.reviewedAt===new Date().toISOString().slice(0,10)).length}</div></div>
      </div>

      {pending.length === 0 ? (
        <div className="card"><div className="empty-state" style={{padding:"3rem"}}><Icon name="check" size={32}/><p style={{marginTop:12,color:"var(--text-muted)"}}>All caught up — no pending submissions</p></div></div>
      ) : (
        <div style={{marginBottom:24}}>
          <div style={{fontSize:13,fontWeight:600,color:"var(--text-secondary)",marginBottom:12}}>Pending ({pending.length})</div>
          {pending.map(q => (
            <div key={q.id} className="card" style={{marginBottom:12}}>
              <div className="card-body" style={{padding:"1rem 1.25rem"}}>
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:16}}>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                      <Badge type={q.type==="student"?"info":"partial"}>{q.type==="student"?"New Student":"Payment Evidence"}</Badge>
                      <span style={{fontSize:12,color:"var(--text-muted)"}}>from {q.partnerName||q.agencyName}</span>
                    </div>
                    <div style={{fontSize:15,fontWeight:500,marginBottom:6}}>
                      {q.type==="student"?`${q.studentData.firstName} ${q.studentData.lastName}`:q.studentName}
                    </div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:16,fontSize:12,color:"var(--text-secondary)"}}>
                      {q.type==="student"?(
                        <>
                          <span>Program: <strong style={{color:"var(--text-primary)"}}>{data.programs?.find(p=>p.id===q.studentData.programId)?.name||q.studentData.programId}</strong></span>
                          {q.studentData.nationality && <span>Nationality: <strong style={{color:"var(--text-primary)"}}>{q.studentData.nationality}</strong></span>}
                          {q.studentData.email && <span>Email: <strong style={{color:"var(--text-primary)"}}>{q.studentData.email}</strong></span>}
                        </>
                      ):(
                        <>
                          <span>Amount: <strong style={{color:"var(--text-primary)"}}>฿{Number(q.paymentData.amount).toLocaleString()}</strong></span>
                          {q.paymentData.ref && <span>Ref: <strong style={{color:"var(--text-primary)"}}>{q.paymentData.ref}</strong></span>}
                          <span>Date: <strong style={{color:"var(--text-primary)"}}>{q.paymentData.payDate}</strong></span>
                        </>
                      )}
                      <span>Submitted: <strong style={{color:"var(--text-primary)"}}>{q.submittedAt}</strong></span>
                    </div>
                    {(q.type==="student"?q.studentData.notes:q.paymentData.notes) && (
                      <div style={{marginTop:8,fontSize:12,color:"var(--text-secondary)"}}>Notes: <span style={{color:"var(--text-primary)"}}>{q.type==="student"?q.studentData.notes:q.paymentData.notes}</span></div>
                    )}
                  </div>
                  <div style={{display:"flex",gap:8,flexShrink:0}}>
                    <button className="btn btn-sm" style={{color:"var(--accent-rose)",borderColor:"rgba(220,38,38,.25)"}} onClick={()=>openReview(q,"rejected")}>Reject</button>
                    <button className="btn btn-sm btn-primary" onClick={()=>openReview(q,"approved")}>Approve</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {reviewed.length > 0 && (
        <div>
          <div style={{fontSize:13,fontWeight:600,color:"var(--text-secondary)",marginBottom:12}}>Reviewed ({reviewed.length})</div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>Type</th><th>Student</th><th>Partner</th><th>Status</th><th>Reviewed</th><th>Notes</th></tr></thead>
            <tbody>{[...reviewed].reverse().map(q=>(
              <tr key={q.id}>
                <td><Badge type={q.type==="student"?"info":"partial"}>{q.type==="student"?"New Student":"Payment"}</Badge></td>
                <td style={{color:"var(--text-primary)",fontWeight:500}}>{q.type==="student"?`${q.studentData.firstName} ${q.studentData.lastName}`:q.studentName}</td>
                <td style={{color:"var(--text-secondary)"}}>{q.agencyName}</td>
                <td><Badge type={q.status==="approved"?"active":"danger"}>{q.status}</Badge></td>
                <td style={{color:"var(--text-muted)",fontSize:12}}>{q.reviewedAt||"—"}</td>
                <td style={{color:"var(--text-muted)",fontSize:12}}>{q.reviewNotes||"—"}</td>
              </tr>
            ))}</tbody>
          </table></div></div>
        </div>
      )}

      </>)}
      {modal === "review" && selected && (
        <PagePanel title={selected.action==="approved"?"Approve Submission":"Reject Submission"} onClose={()=>setModal(null)} footer={<>
          <button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button>
          {selected.action==="approved"
            ? <button className="btn btn-primary" onClick={()=>confirm("approved")}>Confirm Approve</button>
            : <button className="btn" style={{background:"var(--accent-rose)",color:"#fff",border:"none"}} onClick={()=>confirm("rejected")}>Confirm Reject</button>}
        </>}>
          <div style={{background:"var(--bg-surface)",borderRadius:8,padding:"12px 14px",marginBottom:16}}>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>{selected.type==="student"?"New student":"Payment evidence"} from {selected.agencyName}</div>
            <div style={{fontWeight:500}}>{selected.type==="student"?`${selected.studentData.firstName} ${selected.studentData.lastName}`:`${selected.studentName} — ฿${Number(selected.paymentData?.amount||0).toLocaleString()}`}</div>
          </div>
          {selected.action==="rejected" && (
            <div className="form-group"><label>Rejection Reason (optional)</label><textarea value={rejectNote} onChange={e=>setRejectNote(e.target.value)} placeholder="e.g. Missing passport copy, incorrect amount..."/></div>
          )}
          {selected.action==="approved" && selected.type==="student" && (
            <div style={{fontSize:13,color:"var(--text-secondary)"}}>Approving will create a new student record with Active status and auto-assign to {selected.agencyName}.</div>
          )}
          {selected.action==="approved" && selected.type==="payment" && (
            <div style={{fontSize:13,color:"var(--text-secondary)"}}>Approving will update the student's fee payment status to reflect ฿{Number(selected.paymentData?.amount||0).toLocaleString()} received.</div>
          )}
        </PagePanel>
      )}
    </div>
  );
};

/* ─────────────────────── PARTNER PORTAL (Partnership Staff wrapper — act on behalf) ─────────────────────── */
const AgencyPortalWithBehalf = ({ data, setData, user }) => {
  const [selectedAgencyId, setSelectedAgencyId] = useState("");
  // Filter agencies based on assignedAgencyIds — empty = all
  const agencies = (() => {
    const all = data.agencies || [];
    if ((user.assignedAgencyIds||[]).length > 0) {
      const assigned = new Set(user.assignedAgencyIds);
      return all.filter(a => assigned.has(a.id) || (a.parentId && assigned.has(a.parentId)));
    }
    return all;
  })();

  return (
    <div>
      <div className="page-header">
        <h1>Partner Portal</h1>
        <p>View portal as any partner — select a partner below to act on their behalf</p>
      </div>
      <div style={{background:"rgba(139,92,246,0.08)",border:"1px solid rgba(139,92,246,0.25)",borderRadius:10,padding:"14px 18px",marginBottom:24,display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent-violet)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        <span style={{fontSize:13,color:"var(--text-secondary)",fontWeight:500}}>Act on behalf of:</span>
        <select
          value={selectedAgencyId}
          onChange={e => setSelectedAgencyId(e.target.value)}
          style={{padding:"7px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:7,fontSize:13,color:"var(--text-primary)",fontFamily:"var(--font-body)",minWidth:220}}
        >
          <option value="">— Select a partner —</option>
          {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        {selectedAgencyId && (
          <span style={{fontSize:12,color:"var(--accent-violet)",fontWeight:600,padding:"4px 10px",background:"rgba(139,92,246,0.1)",borderRadius:6}}>
            Viewing as: {agencies.find(a=>a.id===selectedAgencyId)?.name}
          </span>
        )}
      </div>
      {selectedAgencyId ? (
        <AgencyPortalUser
          data={data}
          setData={setData}
          user={{ ...user, role: "agency", agencyId: selectedAgencyId, name: agencies.find(a=>a.id===selectedAgencyId)?.name || "" }}
        />
      ) : (
        <div style={{textAlign:"center",padding:"48px",color:"var(--text-muted)",fontSize:14}}>
          <div style={{fontSize:32,marginBottom:12}}>🏢</div>
          Select a partner above to view their portal, students, and payment details.
        </div>
      )}
    </div>
  );
};

/* ─────────────────────── PARTNER PORTAL (admin view of all agencies) ─────────────────────── */
/* ─────────────────────── STUDENT PAYMENT PDF ─────────────────────── */
const printStudentPaymentPDF = (student, fees, programs, agencyName) => {
  const fmtCur = n => `฿${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  const fullName = `${student.firstName} ${student.lastName}`;
  const progIds = [...new Set(fees.map(f=>f.programId).filter(Boolean))];
  const grandTotal = fees.reduce((s,f)=>s+f.amount,0);
  const grandPaid  = fees.reduce((s,f)=>s+f.paid,0);
  const grandBal   = grandTotal - grandPaid;

  const bodyRows = (progIds.length>0?progIds:[null]).map(pid => {
    const pf = pid ? fees.filter(f=>f.programId===pid) : fees;
    const prog = programs?.find(p=>p.id===pid);
    const pTotal = pf.reduce((s,f)=>s+f.amount,0);
    const pPaid  = pf.reduce((s,f)=>s+f.paid,0);
    const pBal   = pTotal - pPaid;
    const rows = pf.map((f,i) => {
      const bal = f.amount-f.paid;
      const over = f.status==="Overdue";
      return `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
        <td style="padding:7px 10px;font-size:12px">${f.description}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px">${fmtCur(f.amount)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;color:#16a34a">${fmtCur(f.paid)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:600;color:${bal>0?"#d97706":"#16a34a"}">${fmtCur(bal)}</td>
        <td style="padding:7px 10px;font-size:12px;color:${over?"#dc2626":"#555"}">${f.dueDate||"—"}</td>
        <td style="padding:7px 10px;font-size:12px;font-weight:600;color:${f.status==="Paid"?"#16a34a":over?"#dc2626":"#d97706"}">${f.status}</td>
      </tr>`;
    }).join("");
    return `
      <tr><td colspan="6" style="padding:10px 10px 4px;font-weight:700;font-size:13px;color:#1e293b;background:#eff6ff;border-top:2px solid #bfdbfe">${prog?.name||"General"}<span style="float:right;font-weight:600;color:${pBal>0?"#d97706":"#16a34a"}">Balance: ${fmtCur(pBal)}</span></td></tr>
      ${rows}
      <tr style="background:#f0fdf4"><td style="padding:7px 10px;font-size:12px;font-weight:600">Subtotal</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:600">${fmtCur(pTotal)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:600;color:#16a34a">${fmtCur(pPaid)}</td>
        <td style="padding:7px 10px;text-align:right;font-size:12px;font-weight:700;color:${pBal>0?"#d97706":"#16a34a"}">${fmtCur(pBal)}</td>
        <td colspan="2"></td></tr>`;
  }).join("");

  const outstanding = fees.filter(f=>f.status!=="Paid");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payment Details — ${fullName}</title>
  <style>body{font-family:Arial,sans-serif;margin:0;padding:28px 32px;color:#333}h1{font-size:20px;margin:0 0 2px;color:#1e293b}.sub{font-size:12px;color:#64748b;margin:0 0 20px}table{width:100%;border-collapse:collapse}th{background:#1e2d5a;color:#fff;padding:8px 10px;font-size:11px;font-weight:600;text-transform:uppercase;text-align:left}.r{text-align:right}.grand{margin-top:16px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;display:flex;justify-content:space-between}.grand-val{font-size:18px;font-weight:700;color:${grandBal>0?"#d97706":"#16a34a"}}@media print{body{padding:16px}}</style>
  </head><body>
  <h1>Payment Details — ${fullName}</h1>
  <div class="sub">ID: ${student.id} &nbsp;·&nbsp; Partner: ${agencyName||"—"} &nbsp;·&nbsp; Printed: ${printDate}</div>
  <table><thead><tr><th>Description</th><th class="r">Amount</th><th class="r">Paid</th><th class="r">Balance</th><th>Due Date</th><th>Status</th></tr></thead>
  <tbody>${bodyRows}</tbody></table>
  <div class="grand"><span style="font-size:14px;font-weight:600;color:#475569">Total Outstanding</span><span class="grand-val">${fmtCur(grandBal)}</span></div>
  ${outstanding.length>0?`<p style="font-size:11px;color:#64748b;margin-top:8px">⚠ ${outstanding.length} installment(s) pending/overdue</p>`:`<p style="font-size:11px;color:#16a34a;margin-top:8px">✓ All fees paid</p>`}
  <script>window.onload=()=>window.print();</script></body></html>`;
  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups to print the report."); return; }
  w.document.write(html); w.document.close();
};

/* ─────────────────────── STUDENT PAYMENT REPORT PAGE ─────────────────────── */
const StudentPaymentReport = ({ data, onBack }) => {
  const [search, setSearch] = useState("");
  const [agencyFilter, setAgencyFilter] = useState("All");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;

  const students = useMemo(() => {
    let list = data.students || [];
    if (agencyFilter !== "All") list = list.filter(s => s.agencyId === agencyFilter);
    if (search) { const q = search.toLowerCase(); list = list.filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(q)); }
    return list.map(s => {
      const fees = (data.fees||[]).filter(f=>f.studentId===s.id);
      const total = fees.reduce((sum,f)=>sum+f.amount,0);
      const paid  = fees.reduce((sum,f)=>sum+f.paid,0);
      const bal   = total - paid;
      const overdue = fees.some(f=>f.status==="Overdue");
      const agency = data.agencies?.find(a=>a.id===s.agencyId);
      return {...s, fees, total, paid, bal, overdue, agencyName: agency?.name||"—"};
    });
  }, [data, search, agencyFilter]);

  const PayDetailBody = ({ s }) => {
    const progIds = [...new Set(s.fees.map(f=>f.programId).filter(Boolean))];
    const grandTotal = s.fees.reduce((sum,f)=>sum+f.amount,0);
    const grandPaid  = s.fees.reduce((sum,f)=>sum+f.paid,0);
    const grandBal   = grandTotal - grandPaid;
    return (
      <>
        <div style={{marginBottom:14,display:"flex",gap:12,flexWrap:"wrap"}}>
          {[["Total Fees",fmtCur(grandTotal),"var(--bg-surface)","var(--text-primary)"],["Paid",fmtCur(grandPaid),"rgba(16,185,129,0.08)","var(--accent-emerald)"],["Outstanding",fmtCur(grandBal),grandBal>0?"rgba(245,158,11,0.08)":"rgba(16,185,129,0.08)",grandBal>0?"var(--accent-amber)":"var(--accent-emerald)"]].map(([lbl,val,bg,col])=>(
            <div key={lbl} style={{background:bg,borderRadius:8,padding:"8px 14px",flex:1,minWidth:100}}>
              <div style={{fontSize:11,color:"var(--text-muted)",marginBottom:2}}>{lbl}</div>
              <div style={{fontWeight:700,fontSize:16,color:col}}>{val}</div>
            </div>
          ))}
        </div>
        {(progIds.length>0?progIds:[null]).map(pid => {
          const pf = pid ? s.fees.filter(f=>f.programId===pid) : s.fees;
          const prog = data.programs?.find(p=>p.id===pid);
          const pBal = pf.reduce((sum,f)=>sum+(f.amount-f.paid),0);
          return (
            <div key={pid||"g"} style={{marginBottom:14}}>
              <div style={{display:"flex",justifyContent:"space-between",padding:"7px 12px",background:"rgba(59,130,246,0.07)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:"8px 8px 0 0"}}>
                <span style={{fontWeight:700,fontSize:13,color:"var(--accent-blue)"}}>{prog?.name||"General"}</span>
                <span style={{fontSize:12,fontWeight:600,color:pBal>0?"var(--accent-amber)":"var(--accent-emerald)"}}>Balance: {fmtCur(pBal)}</span>
              </div>
              <div style={{border:"1px solid rgba(59,130,246,0.15)",borderTop:"none",borderRadius:"0 0 8px 8px",overflow:"hidden"}}>
                <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                  <thead><tr style={{background:"var(--bg-surface)"}}>
                    {["Installment","Amount","Paid","Balance","Due Date","Status"].map((h,i)=>(
                      <th key={h} style={{padding:"6px 10px",fontWeight:600,color:"var(--text-secondary)",textAlign:i>0&&i<4?"right":"left",fontSize:11}}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {pf.map((f,i) => {
                      const bal=f.amount-f.paid; const over=f.status==="Overdue";
                      return (<tr key={f.id} style={{background:i%2===0?"transparent":"var(--bg-surface)",borderTop:"1px solid var(--border)"}}>
                        <td style={{padding:"7px 10px",color:"var(--text-primary)"}}>{f.description}</td>
                        <td style={{padding:"7px 10px",textAlign:"right"}}>{fmtCur(f.amount)}</td>
                        <td style={{padding:"7px 10px",textAlign:"right",color:"var(--accent-emerald)"}}>{fmtCur(f.paid)}</td>
                        <td style={{padding:"7px 10px",textAlign:"right",fontWeight:600,color:bal>0?"var(--accent-amber)":"var(--accent-emerald)"}}>{fmtCur(bal)}</td>
                        <td style={{padding:"7px 10px",fontSize:11,color:over?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate||"—"}</td>
                        <td style={{padding:"7px 10px"}}><Badge type={f.status==="Paid"?"active":over?"danger":"pending"}>{f.status}</Badge></td>
                      </tr>);
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
        {s.fees.length===0 && <div style={{textAlign:"center",padding:"24px",color:"var(--text-muted)"}}>No fee records found.</div>}
      </>
    );
  };

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-ghost btn-sm" onClick={onBack} style={{marginBottom:8,fontSize:12}}>← Back to Reports</button>
        <h1>Student Payment Detail</h1>
        <p>Per-student payment breakdown by program and installment</p>
      </div>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="filter-select" value={agencyFilter} onChange={e=>setAgencyFilter(e.target.value)}>
          <option value="All">All Partners</option>
          {(data.agencies||[]).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div className="card"><div className="table-wrap"><table>
        <thead><tr><th>Student</th><th>Partner</th><th>Program(s)</th><th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th><th>Actions</th></tr></thead>
        <tbody>
          {students.length===0 ? <tr><td colSpan={7} className="empty-state">No students found</td></tr> :
          students.map(s => {
            const progNames = [...new Set(s.fees.map(f=>f.programId).filter(Boolean))].map(pid=>data.programs?.find(p=>p.id===pid)?.name||pid).join(", ")||"—";
            return (<tr key={s.id}>
              <td><div style={{fontWeight:600,color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</div><div style={{fontSize:11,color:"var(--text-muted)"}}>{s.id}</div></td>
              <td style={{fontSize:12,color:"var(--text-secondary)"}}>{s.agencyName}</td>
              <td style={{fontSize:12,color:"var(--text-secondary)",maxWidth:180}}>{progNames}</td>
              <td className="text-right" style={{fontWeight:500}}>{fmtCur(s.total)}</td>
              <td className="text-right" style={{color:"var(--accent-emerald)"}}>{fmtCur(s.paid)}</td>
              <td className="text-right" style={{fontWeight:600,color:s.bal>0?(s.overdue?"var(--accent-rose)":"var(--accent-amber)"):"var(--accent-emerald)"}}>{fmtCur(s.bal)}{s.overdue?" ⚠":""}</td>
              <td><div style={{display:"flex",gap:6}}>
                <button className="btn btn-sm btn-ghost" onClick={()=>setSelectedStudent(s)} style={{fontSize:11}}>Details</button>
                <button className="btn btn-sm btn-primary" onClick={()=>printStudentPaymentPDF(s,s.fees,data.programs,s.agencyName)} style={{fontSize:11}}>⬇ PDF</button>
              </div></td>
            </tr>);
          })}
        </tbody>
      </table></div></div>
      {selectedStudent && (
        <PagePanel title={`Payment Details — ${selectedStudent.firstName} ${selectedStudent.lastName}`} onClose={()=>setSelectedStudent(null)}
          footer={<div style={{display:"flex",gap:8,width:"100%"}}><button className="btn btn-primary" onClick={()=>printStudentPaymentPDF(selectedStudent,selectedStudent.fees,data.programs,selectedStudent.agencyName)}>⬇ PDF Report</button><div style={{flex:1}}/><button className="btn btn-ghost" onClick={()=>setSelectedStudent(null)}>Close</button></div>}>
          <PayDetailBody s={selectedStudent} />
        </PagePanel>
      )}
    </div>
  );
};

const printPaymentSchedulePDF = (rows, data) => {
  const fmtCur = n => `฿${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
  const rowsHtml = rows.map(row => {
    const fees = row.upcoming;
    if (fees.length === 0) return `<tr><td colspan="8" style="padding:10px;color:#888;font-style:italic">${row.agency.name} — all fees paid</td></tr>`;
    return fees.map((f,i) => {
      const stu = row.studs.find(s=>s.id===f.studentId);
      const prog = data.programs?.find(p=>p.id===f.programId);
      const bal = f.amount-f.paid;
      const isFirst = i===0;
      return `<tr style="border-bottom:0.5px solid #eee">
        ${isFirst?`<td rowspan="${fees.length}" style="padding:8px 10px;font-weight:600;color:#333;vertical-align:top;border-right:1px solid #eee">${row.agency.name}</td>`:""}
        <td style="padding:6px 10px;color:#333">${stu?`${stu.firstName} ${stu.lastName}`:f.studentId}</td>
        <td style="padding:6px 10px;color:#666;font-size:12px">${prog?.name||"—"}</td>
        <td style="padding:6px 10px">${f.description}</td>
        <td style="padding:6px 10px;text-align:right">${fmtCur(f.amount)}</td>
        <td style="padding:6px 10px;text-align:right;color:#16a34a">${fmtCur(f.paid)}</td>
        <td style="padding:6px 10px;text-align:right;font-weight:600;color:${bal>0?"#d97706":"#16a34a"}">${fmtCur(bal)}</td>
        <td style="padding:6px 10px;font-size:12px;color:${f.status==="Overdue"?"#dc2626":"#666"}">${f.dueDate||"—"} <span style="font-weight:600">${f.status}</span></td>
      </tr>`;
    }).join("");
  }).join("");
  const totalBal = rows.reduce((s,r)=>s+r.balance,0);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Partner Payment Schedule</title>
  <style>body{font-family:Arial,sans-serif;margin:0;padding:24px;color:#333}h1{font-size:20px;margin:0 0 4px}p{font-size:12px;color:#666;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f3f4f6;padding:8px 10px;text-align:left;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #ddd}tr:hover{background:#fafafa}.total{margin-top:16px;text-align:right;font-size:14px;font-weight:600}@media print{body{padding:12px}}</style>
  </head><body>
  <h1>Partner Payment Schedule</h1>
  <p>Generated: ${printDate}</p>
  <table><thead><tr><th>Partner</th><th>Student</th><th>Program</th><th>Description</th><th style="text-align:right">Amount</th><th style="text-align:right">Paid</th><th style="text-align:right">Balance</th><th>Due / Status</th></tr></thead>
  <tbody>${rowsHtml}</tbody></table>
  <div class="total">Total Outstanding: ${fmtCur(totalBal)}</div>
  <script>window.onload=()=>{window.print();}</script></body></html>`;
  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups for this site to print the report."); return; }
  w.document.write(html); w.document.close();
};

const AgencyPortal = ({ data, setData, user }) => {
  const isAdmin = user.role === "admin";
  const isPartnership = user.role === "partnershipStaff";
  const canManage = isAdmin || isPartnership;
  // partnershipStaff: filter by assignedAgencyIds; if empty = all; also include sub-agencies of assigned parents
  const agencies = (() => {
    if (!canManage) return data.agencies.filter(a => a.id === user.agencyId);
    if (isPartnership && (user.assignedAgencyIds||[]).length > 0) {
      const assigned = new Set(user.assignedAgencyIds);
      return data.agencies.filter(a => assigned.has(a.id) || (a.parentId && assigned.has(a.parentId)));
    }
    return data.agencies;
  })();
  const agencyIds = agencies.map(a => a.id);
  const myStudents = data.students.filter(s => agencyIds.includes(s.agencyId));
  const [tab, setTab] = useState("agencies");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [selected, setSelected] = useState(null);
  const [actingAsAgencyId, setActingAsAgencyId] = useState(null);
  const filtered = search ? myStudents.filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(search.toLowerCase())) : myStudents;
  const fmtCur = n => `฿${Number(n||0).toLocaleString()}`;

  const openAddAgency = () => { setForm({ name:"",contact:"",email:"",phone:"",country:"",address:"",authorizedSignatory:"",bankAccount:"",commission:"",commissionType:"percent",programCommissions:[],status:"Active",documents:[],parentId:"" }); setModal("addAgency"); };
  const openEditAgency = (a) => { setForm({...a, commissionType: a.commissionType||"percent", programCommissions: a.programCommissions||[] }); setSelected(a); setModal("editAgency"); };
  const saveAgency = () => {
    if (modal === "addAgency") {
      setData(d => ({ ...d, agencies: [...d.agencies, { ...form, id: genId("AGY"), commission: Number(form.commission), commissionType: form.commissionType||"percent", programCommissions: form.programCommissions||[], parentId: form.parentId||null }] }));
    } else {
      setData(d => ({ ...d, agencies: d.agencies.map(a => a.id === selected.id ? { ...a, ...form, commission: Number(form.commission), commissionType: form.commissionType||"percent", programCommissions: form.programCommissions||[], parentId: form.parentId||null } : a) }));
    }
    setModal(null);
  };
  const removeAgency = (id) => {
    const count = data.students?.filter(s => s.agencyId === id).length || 0;
    if (count > 0 && !confirm(`${count} student(s) linked to this partner. Remove anyway?`)) return;
    if (!count && !confirm("Remove this partner?")) return;
    setData(d => ({ ...d, agencies: d.agencies.filter(a => a.id !== id) }));
  };
  const openViewAgency = (a) => { setSelected(a); setModal("viewAgency"); };

  const [partnerSearch, setPartnerSearch] = useState("");
  const paymentScheduleRows = agencies.map(agency => {
    const studs = data.students.filter(s => s.agencyId === agency.id);
    const fees  = (data.fees||[]).filter(f => studs.some(s => s.id === f.studentId));
    const upcoming = fees.filter(f => f.status !== "Paid").sort((a,b) => (a.dueDate||"").localeCompare(b.dueDate||""));
    const totalOwed = fees.reduce((s,f)=>s+f.amount,0);
    const totalPaid = fees.reduce((s,f)=>s+f.paid,0);
    return { agency, studs, fees, upcoming, totalOwed, totalPaid, balance: totalOwed - totalPaid };
  });

  const overdueRows = (data.fees||[])
    .filter(f => f.status === "Overdue")
    .map(f => {
      const stu = data.students.find(s => s.id === f.studentId);
      const agency = stu ? data.agencies.find(a => a.id === stu.agencyId) : null;
      if (!agencyIds.includes(agency?.id)) return null;
      const prog = data.programs?.find(p => p.id === f.programId);
      return { ...f, student: stu, agency, program: prog };
    })
    .filter(Boolean)
    .sort((a,b) => (a.dueDate||"").localeCompare(b.dueDate||""));
  const totalOverdue = overdueRows.reduce((s,f)=>s+(f.amount-f.paid),0);

  const tabList = [
    { key:"agencies", label:"Agencies" },
    { key:"students", label:"Students" },
    { key:"paymentSchedule", label:"Payment Schedule" },
    { key:"overdueReport", label:`Overdue${overdueRows.length>0?` (${overdueRows.length})`:""}` },
  ];

  return (
    <div>
      <div className="page-header">
        <h1>Commercial Partners</h1>
        <p>{canManage ? "Manage partners, payment schedules and overdue tracking" : `Welcome, ${user.name}`}</p>
      </div>
      {!modal && (<>

      {isPartnership && (
        <div style={{background:"rgba(139,92,246,0.08)",border:"0.5px solid rgba(139,92,246,0.25)",borderRadius:8,padding:"10px 14px",marginBottom:16,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <span style={{fontSize:13,color:"var(--text-secondary)"}}>Act on behalf of:</span>
          <select value={actingAsAgencyId||""} onChange={e=>setActingAsAgencyId(e.target.value||null)} style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:13,color:"var(--text-primary)",fontFamily:"var(--font-body)"}}>
            <option value="">— Select partner —</option>
            {agencies.map(a=><option key={a.id} value={a.id}>{a.parentId?"↳ ":""}{a.name}</option>)}
          </select>
          {actingAsAgencyId && (
            <button className="btn btn-sm btn-primary" onClick={()=>window.open(`/?partner=${actingAsAgencyId}`,"_blank")}>🔗 Open Agency Portal</button>
          )}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total Agencies</div><div className="value">{agencies.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Students</div><div className="value">{myStudents.length}</div></div>
        <div className="stat-card stat-rose"><div className="label">Overdue Fees</div><div className="value">{overdueRows.length}</div><div className="sub">{fmtCur(totalOverdue)}</div></div>
        <div className="stat-card stat-amber"><div className="label">Total Outstanding</div><div className="value">{fmtCur(paymentScheduleRows.reduce((s,r)=>s+r.balance,0))}</div></div>
      </div>

      <div className="toolbar" style={{marginBottom:20}}>
        {tabList.map(t=>(
          <button key={t.key} className={`btn btn-sm ${tab===t.key?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {tab === "agencies" && <>
        {canManage && <div className="toolbar"><div style={{flex:1}}/><button className="btn btn-primary" onClick={openAddAgency}><Icon name="plus" size={14}/>Add Partner</button></div>}
        <div className="card"><div className="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Contact</th><th>Country</th><th>Commission</th><th>Students</th><th>Outstanding</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {agencies.map(a => {
            const studs = data.students.filter(s=>s.agencyId===a.id);
            const agFees = (data.fees||[]).filter(f=>studs.some(s=>s.id===f.studentId));
            const balance = agFees.reduce((s,f)=>s+f.amount,0) - agFees.reduce((s,f)=>s+f.paid,0);
            return (<tr key={a.id}>
              <td style={{fontWeight:600,color:"var(--text-primary)"}}>{a.id}</td>
              <td style={{color:"var(--text-primary)"}}>{a.name}</td>
              <td>{a.contact}</td><td>{a.country}</td><td>{a.commissionType==="fixed"?`฿${Number(a.commission||0).toLocaleString()} fixed`:`${a.commission||0}%`}</td><td>{studs.length}</td>
              <td style={{fontWeight:600,color:balance>0?"var(--accent-amber)":"var(--text-muted)"}}>{balance>0?fmtCur(balance):"—"}</td>
              <td><Badge type={a.status.toLowerCase()}>{a.status}</Badge></td>
              <td><div style={{display:"flex",gap:4}}>
                <button className="btn-icon" title="View" onClick={()=>openViewAgency(a)}><Icon name="eye" size={14}/></button>
                {canManage && <><button className="btn-icon" title="Edit" onClick={()=>openEditAgency(a)}><Icon name="edit" size={14}/></button>
                <button className="btn-icon" title="Delete" onClick={()=>removeAgency(a.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={14}/></button></>}
              </div></td>
            </tr>);
          })}
        </tbody></table></div></div>
      </>}

      {tab === "students" && <>
        <div className="toolbar"><div className="search-box"><Icon name="search" size={16}/><input placeholder="Search students..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
        <div className="card"><div className="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Program</th><th>Intake</th>{canManage&&<th>Partner</th>}<th>Status</th></tr></thead><tbody>
          {filtered.length === 0 ? <tr><td colSpan={canManage?6:5} className="empty-state">No students found</td></tr> :
          filtered.map(s => (<tr key={s.id}>
            <td style={{fontWeight:600,color:"var(--text-primary)"}}>{s.id}</td>
            <td style={{color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</td>
            <td>{data.programs?.find(p=>p.id===s.programId)?.name||"—"}</td>
            <td>{s.intake}</td>
            {canManage&&<td>{data.agencies.find(a=>a.id===s.agencyId)?.name||"—"}</td>}
            <td><Badge type={s.status.toLowerCase()}>{s.status}</Badge></td>
          </tr>))}
        </tbody></table></div></div>
      </>}

      {tab === "paymentSchedule" && <>
        <div className="toolbar" style={{marginBottom:16}}>
          <div className="search-box" style={{minWidth:240}}><Icon name="search" size={16}/><input placeholder="Search partner..." value={partnerSearch} onChange={e=>setPartnerSearch(e.target.value)}/></div>
          <div style={{flex:1}}/>
          <button className="btn btn-ghost" onClick={()=>printPaymentSchedulePDF(paymentScheduleRows.filter(r=>!partnerSearch||r.agency.name.toLowerCase().includes(partnerSearch.toLowerCase())), data)} style={{fontSize:12}}>⬇ PDF Report</button>
        </div>
        {paymentScheduleRows.filter(r=>!partnerSearch||r.agency.name.toLowerCase().includes(partnerSearch.toLowerCase())).map(row => (
          <div key={row.agency.id} className="card" style={{marginBottom:16}}>
            <div className="card-header">
              <div><h3>{row.agency.name}</h3><div style={{fontSize:12,color:"var(--text-muted)",marginTop:2}}>{row.studs.length} student(s) — Commission: {row.agency.commissionType==="fixed"?`฿${Number(row.agency.commission||0).toLocaleString()} fixed`:`${row.agency.commission||0}%`}</div></div>
              <div style={{display:"flex",gap:20,fontSize:13}}>
                <span>Collected: <strong style={{color:"var(--accent-emerald)"}}>{fmtCur(row.totalPaid)}</strong></span>
                <span>Outstanding: <strong style={{color:row.balance>0?"var(--accent-amber)":"var(--text-muted)"}}>{fmtCur(row.balance)}</strong></span>
              </div>
            </div>
            {row.upcoming.length === 0
              ? <div className="empty-state" style={{padding:"1.5rem"}}>All fees paid</div>
              : <div className="table-wrap"><table>
                  <thead><tr><th>Student</th><th>Program</th><th>Description</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th className="text-right">Balance</th><th>Due Date</th><th>Status</th></tr></thead>
                  <tbody>
                    {row.upcoming.map(f => {
                      const stu = row.studs.find(s=>s.id===f.studentId);
                      const prog = data.programs?.find(p=>p.id===f.programId);
                      return (<tr key={f.id}>
                        <td style={{color:"var(--text-primary)",fontWeight:500}}>{stu?`${stu.firstName} ${stu.lastName}`:f.studentId}</td>
                        <td style={{fontSize:12,color:"var(--text-secondary)"}}>{prog?.name||"—"}</td>
                        <td>{f.description}</td>
                        <td className="text-right">{fmtCur(f.amount)}</td>
                        <td className="text-right" style={{color:"var(--accent-emerald)"}}>{fmtCur(f.paid)}</td>
                        <td className="text-right" style={{fontWeight:600,color:"var(--accent-amber)"}}>{fmtCur(f.amount-f.paid)}</td>
                        <td style={{fontSize:12,color:f.status==="Overdue"?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate||"—"}</td>
                        <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
                      </tr>);
                    })}
                  </tbody>
                </table></div>
            }
          </div>
        ))}
      </>}

      {tab === "overdueReport" && <>
        <div className="stat-grid" style={{marginBottom:16}}>
          <div className="stat-card stat-rose"><div className="label">Overdue Items</div><div className="value">{overdueRows.length}</div></div>
          <div className="stat-card stat-amber"><div className="label">Total Overdue</div><div className="value">{fmtCur(totalOverdue)}</div></div>
          <div className="stat-card stat-blue"><div className="label">Affected Students</div><div className="value">{new Set(overdueRows.map(f=>f.studentId)).size}</div></div>
          <div className="stat-card stat-violet"><div className="label">Affected Agencies</div><div className="value">{new Set(overdueRows.map(f=>f.agency?.id).filter(Boolean)).size}</div></div>
        </div>
        {overdueRows.length === 0
          ? <div className="card"><div className="empty-state" style={{padding:"3rem"}}>No overdue fees — all up to date!</div></div>
          : <div className="card"><div className="table-wrap"><table>
              <thead><tr><th>Partner</th><th>Student</th><th>Program</th><th>Description</th><th className="text-right">Owed</th><th>Due Date</th><th>Days Overdue</th></tr></thead>
              <tbody>
                {overdueRows.map(f => {
                  const days = f.dueDate ? Math.floor((Date.now()-new Date(f.dueDate).getTime())/86400000) : null;
                  return (<tr key={f.id}>
                    <td style={{fontWeight:500,color:"var(--text-primary)"}}>{f.agency?.name||"—"}</td>
                    <td>{f.student?`${f.student.firstName} ${f.student.lastName}`:f.studentId}</td>
                    <td style={{fontSize:12,color:"var(--text-secondary)"}}>{f.program?.name||"—"}</td>
                    <td>{f.description}</td>
                    <td className="text-right" style={{fontWeight:600,color:"var(--accent-rose)"}}>{fmtCur(f.amount-f.paid)}</td>
                    <td style={{color:"var(--accent-rose)",fontSize:12}}>{f.dueDate||"—"}</td>
                    <td style={{fontSize:12,fontWeight:600,color:days&&days>30?"var(--accent-rose)":"var(--accent-amber)"}}>{days!=null?`${days}d`:"—"}</td>
                  </tr>);
                })}
              </tbody>
            </table></div></div>
        }
      </>}

      </>)}
      {modal === "viewAgency" && selected && (
        <PagePanel title={selected.name} onClose={()=>setModal(null)}>
          <div className="detail-grid">
            {[["ID",selected.id],["Contact Person",selected.contact],["Email",selected.email],["Phone",selected.phone],["Country",selected.country],["Commission", selected.commissionType==="fixed" ? `฿${Number(selected.commission||0).toLocaleString()} (fixed)` : `${selected.commission||0}%`],["Status",<Badge type={selected.status?.toLowerCase()||"active"}>{selected.status}</Badge>],["Authorized Signatory",selected.authorizedSignatory||"—"]].map(([dt,dd],i)=>(
              <div key={i} className="detail-item"><div className="dt">{dt}</div><div className="dd">{dd}</div></div>
            ))}
            <div className="detail-item" style={{gridColumn:"1/-1"}}><div className="dt">Address</div><div className="dd">{selected.address||"—"}</div></div>
            <div className="detail-item" style={{gridColumn:"1/-1"}}><div className="dt">Bank Account</div><div className="dd">{selected.bankAccount||"—"}</div></div>
          </div>
          <hr className="divider"/>
          <h4 style={{fontSize:14,marginBottom:12,display:"flex",alignItems:"center",gap:8}}><Icon name="file" size={16}/>Documents ({(selected.documents||[]).length})</h4>
          {(selected.documents||[]).length === 0 ? <p className="text-sm" style={{color:"var(--text-muted)"}}>No documents uploaded</p> :
          <div className="file-list">
            {(selected.documents||[]).map((f,i) => (
              <div key={i} className="file-item">
                {f.thumbnail ? <img src={f.thumbnail} className="file-thumb" alt="" /> : <div className="file-icon"><Icon name="file" size={20} /></div>}
                <div className="file-info"><div className="file-name">{f.name}</div><div className="file-size">{formatFileSize(f.size)} &bull; {f.uploadedAt}</div></div>
                {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="btn-icon" title="View in Drive"><Icon name="eye" size={14} /></a>}
              </div>
            ))}
          </div>}
        </PagePanel>
      )}

      {(modal === "addAgency" || modal === "editAgency") && (
        <PagePanel title={modal === "addAgency" ? "Add Partner" : "Edit Partner"} onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveAgency}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Partner Name</label><input value={form.name||""} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/></div>
            <div className="form-group"><label>Contact Person</label><input value={form.contact||""} onChange={e=>setForm(f=>({...f,contact:e.target.value}))}/></div>
            <div className="form-group"><label>Authorized Signatory</label><input value={form.authorizedSignatory||""} onChange={e=>setForm(f=>({...f,authorizedSignatory:e.target.value}))} placeholder="Name of authorized person"/></div>
            <div className="form-group"><label>Email</label><input value={form.email||""} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/></div>
            <div className="form-group"><label>Phone</label><input value={form.phone||""} onChange={e=>setForm(f=>({...f,phone:e.target.value}))}/></div>
            <div className="form-group"><label>Country</label><input value={form.country||""} onChange={e=>setForm(f=>({...f,country:e.target.value}))}/></div>
            <div className="form-group full"><label>Address</label><textarea value={form.address||""} onChange={e=>setForm(f=>({...f,address:e.target.value}))} placeholder="Full address"/></div>
            <div className="form-group full"><label>Bank Account Details</label><textarea value={form.bankAccount||""} onChange={e=>setForm(f=>({...f,bankAccount:e.target.value}))} placeholder="Bank name, account number, branch, SWIFT code..." style={{minHeight:60}}/></div>
            {modal === "editAgency" && <div className="form-group"><label>Status</label><select value={form.status||"Active"} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option>Active</option><option>Inactive</option></select></div>}
            <div className="form-group full">
              <label>Parent Partner <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(leave blank if this is a top-level partner)</span></label>
              <select value={form.parentId||""} onChange={e=>setForm(f=>({...f,parentId:e.target.value||null}))}>
                <option value="">— None (top-level partner) —</option>
                {data.agencies.filter(a=>a.id!==(selected?.id||"")&&!a.parentId).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <hr className="divider"/>
          <h4 style={{fontSize:14,marginBottom:12}}>Commission Structure</h4>
          <div className="form-grid" style={{marginBottom:12}}>
            <div className="form-group"><label>Default Commission Type</label>
              <select value={form.commissionType||"percent"} onChange={e=>setForm(f=>({...f,commissionType:e.target.value}))}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount (฿)</option>
              </select>
            </div>
            <div className="form-group"><label>{form.commissionType==="fixed"?"Default Commission (฿)":"Default Commission (%)"}</label>
              <input type="number" value={form.commission||""} onChange={e=>setForm(f=>({...f,commission:e.target.value}))} placeholder={form.commissionType==="fixed"?"e.g. 5000":"e.g. 15"}/>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:13,color:"var(--text-secondary)",fontWeight:500}}>Per-Program Overrides <span style={{fontSize:11,color:"var(--text-muted)"}}>(leave blank to use default above)</span></span>
            <button className="btn btn-sm btn-ghost" onClick={()=>setForm(f=>({...f,programCommissions:[...(f.programCommissions||[]),{programId:"",commission:"",commissionType:f.commissionType||"percent"}]}))}><Icon name="plus" size={12}/>Add Override</button>
          </div>
          {(form.programCommissions||[]).map((pc,i)=>(
            <div key={i} style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:8,marginBottom:6,alignItems:"center"}}>
              <select value={pc.programId||""} onChange={e=>{const pcs=[...(form.programCommissions||[])];pcs[i]={...pcs[i],programId:e.target.value};setForm(f=>({...f,programCommissions:pcs}));}} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                <option value="">Select program...</option>
                {(data.programs||[]).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={pc.commissionType||"percent"} onChange={e=>{const pcs=[...(form.programCommissions||[])];pcs[i]={...pcs[i],commissionType:e.target.value};setForm(f=>({...f,programCommissions:pcs}));}} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}>
                <option value="percent">%</option>
                <option value="fixed">฿ Fixed</option>
              </select>
              <input type="number" value={pc.commission||""} onChange={e=>{const pcs=[...(form.programCommissions||[])];pcs[i]={...pcs[i],commission:e.target.value};setForm(f=>({...f,programCommissions:pcs}));}} placeholder={pc.commissionType==="fixed"?"฿ amount":"%"} style={{padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13,fontFamily:"var(--font-body)"}}/>
              <button className="btn-icon" onClick={()=>setForm(f=>({...f,programCommissions:(f.programCommissions||[]).filter((_,j)=>j!==i)}))} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={13}/></button>
            </div>
          ))}
          <hr className="divider"/>
          <FileUpload files={form.documents||[]} onChange={docs=>setForm(f=>({...f,documents:docs}))} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" label="Partner Documents (Contract, License, etc.)" hint="PDF, Word, Images — up to 5MB each"/>
        </PagePanel>
      )}
    </div>
  );
};


/* ─────────────────────── PROGRAMS MODULE (merged Award Bodies + Programs) ─────────────────────── */
const UNIT_TYPES = ["Core Unit", "Elective Unit", "Elective Unit 1", "Elective Unit 2"];

const ManageUnitsModal = ({ selected, unitForm, setUnitForm, data, results, getProgramUnits, getAB, addNewUnit, linkUnit, removeUnit, editUnit, editAllUnits, setUnitMoodleId, UNIT_TYPES, onClose }) => {
  const [editingUnitId, setEditingUnitId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [bulkLevel, setBulkLevel] = useState("");
  const [bulkCredit, setBulkCredit] = useState("");

  const currentPUnits = getProgramUnits(selected);
  const linkedIds = new Set((selected.programUnits||[]).map(pu=>pu.unitId));
  const unlinked = (data.units||[]).filter(u=>!linkedIds.has(u.id));
  const filteredLib = unitForm.libSearch
    ? unlinked.filter(u=>u.name.toLowerCase().includes((unitForm.libSearch||"").toLowerCase()))
    : unlinked;

  const startEdit = (u) => {
    setEditingUnitId(u.id);
    // level/credit come from the program-unit link (already merged by getProgramUnits)
    setEditForm({ name: u.name, level: u.level||"", credit: u.credit||"", role: u.role||"Core Unit" });
  };
  const cancelEdit = () => setEditingUnitId(null);
  const saveEdit = (unitId) => { editUnit(unitId, editForm); setEditingUnitId(null); };

  const inputStyle = { padding:"9px 10px", background:"var(--bg-input)", border:"1px solid var(--border)", borderRadius:"var(--radius-sm)", color:"var(--text-primary)", fontSize:13, fontFamily:"var(--font-body)" };

  return (
    <PagePanel title={`Units — ${selected.name}`} onClose={onClose}>
      {/* Info bar */}
      <div style={{marginBottom:14,padding:"10px 12px",background:"var(--bg-surface)",borderRadius:8,fontSize:12,color:"var(--text-muted)"}}>
        Award Body: <strong style={{color:"var(--text-secondary)"}}>{getAB(selected.awardBodyId)?.name||"—"}</strong>
        <span style={{marginLeft:16}}>Framework: <strong style={{color:"var(--accent-blue)"}}>{selected.framework||"SCQF"}</strong></span>
        <span style={{marginLeft:16}}>Unit Library: <strong style={{color:"var(--text-secondary)"}}>{(data.units||[]).length} units total</strong></span>
      </div>

      {/* Section A: Link from library */}
      <div style={{marginBottom:18}}>
        <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Add from Unit Library</div>
        <div style={{display:"flex",gap:8,marginBottom:8}}>
          <div className="search-box" style={{flex:1}}>
            <Icon name="search" size={14}/>
            <input placeholder="Search library..." value={unitForm.libSearch||""} onChange={e=>setUnitForm(f=>({...f,libSearch:e.target.value}))} style={{fontSize:13}}/>
          </div>
          <select value={unitForm.linkRole||"Core Unit"} onChange={e=>setUnitForm(f=>({...f,linkRole:e.target.value}))} style={{...applyInputStyle,fontSize:12}}>
            {UNIT_TYPES.map(t=><option key={t}>{t}</option>)}
          </select>
        </div>
        <div style={{maxHeight:150,overflowY:"auto",border:"1px solid var(--border)",borderRadius:8,padding:4}}>
          {filteredLib.length === 0 && (
            <div style={{padding:"12px",fontSize:12,color:"var(--text-muted)",textAlign:"center"}}>
              {unitForm.libSearch ? "No units match your search." : "All library units are already linked."}
            </div>
          )}
          {filteredLib.map(u=>{
            const usedIn=(data.programs||[]).filter(p=>(p.programUnits||[]).some(pu=>pu.unitId===u.id)).map(p=>p.name);
            return (
              <div key={u.id} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",borderRadius:6,cursor:"default"}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,color:"var(--text-primary)",fontWeight:500}}>{u.name}</div>
                  <div style={{fontSize:11,color:"var(--text-muted)"}}>
                    Lv.{u.level||"—"} · {u.credit||"—"} cr ({selected.framework||"SCQF"})
                    {usedIn.length>0 && <span style={{color:"var(--accent-amber)"}}> · also in: {usedIn.join(", ")}</span>}
                  </div>
                </div>
                <button className="btn btn-sm btn-ghost" style={{fontSize:11,padding:"3px 10px",whiteSpace:"nowrap"}}
                  onClick={()=>linkUnit(u.id, unitForm.linkRole||"Core Unit")}>
                  + Link
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section B: Create new unit */}
      <div style={{marginBottom:18}}>
        <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Create New Unit</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <input style={{...applyInputStyle,flex:1,minWidth:160}} placeholder="Unit name..." value={unitForm.name||""}
            onChange={e=>setUnitForm(f=>({...f,name:e.target.value}))}
            onKeyDown={e=>{if(e.key==="Enter")addNewUnit();}}/>
          <select value={unitForm.role||"Core Unit"} onChange={e=>setUnitForm(f=>({...f,role:e.target.value}))} style={{...applyInputStyle,fontSize:12}}>
            {UNIT_TYPES.map(t=><option key={t}>{t}</option>)}
          </select>
          <input type="number" min="1" max="12" placeholder="Level" value={unitForm.level||""}
            onChange={e=>setUnitForm(f=>({...f,level:e.target.value}))}
            style={{...applyInputStyle,width:70,textAlign:"center"}} title="SCQF/EQF Level"/>
          <input type="number" min="1" placeholder="Credits" value={unitForm.credit||""}
            onChange={e=>setUnitForm(f=>({...f,credit:e.target.value}))}
            style={{...applyInputStyle,width:80,textAlign:"center"}} title="Credit value"/>
          <button className="btn btn-primary" onClick={addNewUnit} disabled={!(unitForm.name||"").trim()} style={{fontSize:12,whiteSpace:"nowrap"}}>
            + Create & Link
          </button>
        </div>
        <div style={{fontSize:11,color:"var(--text-muted)",marginTop:5}}>Creates a new unit in the global library and links it to this program. Level and Credits are stored per-program ({selected.framework||"SCQF"}).</div>
      </div>

      {/* Section C: Currently linked units */}
      <div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
          <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.04em"}}>
            Linked Units ({currentPUnits.length})
          </div>
          {currentPUnits.length > 0 && (
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontSize:11,color:"var(--text-muted)"}}>Bulk set all:</span>
              <input type="number" min="1" max="12" placeholder="Level" value={bulkLevel}
                onChange={e=>setBulkLevel(e.target.value)}
                style={{...applyInputStyle,width:65,textAlign:"center",padding:"5px 8px",fontSize:12}} title="Set level for all units"/>
              <input type="number" min="1" placeholder="Credits" value={bulkCredit}
                onChange={e=>setBulkCredit(e.target.value)}
                style={{...applyInputStyle,width:75,textAlign:"center",padding:"5px 8px",fontSize:12}} title="Set credits for all units"/>
              <button className="btn btn-sm btn-ghost" style={{fontSize:11,whiteSpace:"nowrap"}}
                disabled={!bulkLevel && !bulkCredit}
                onClick={()=>{
                  editAllUnits(bulkLevel, bulkCredit);
                  setBulkLevel(""); setBulkCredit("");
                }}>
                Apply to All
              </button>
            </div>
          )}
        </div>
        {currentPUnits.length === 0 && <div className="empty-state" style={{padding:"1rem"}}>No units linked yet.</div>}
        <div className="file-list">
          {currentPUnits.map(u=>{
            const usedInOthers=(data.programs||[]).filter(p=>p.id!==selected.id&&(p.programUnits||[]).some(pu=>pu.unitId===u.id));
            const isEditing = editingUnitId === u.id;
            return (
              <div key={u.id} style={{borderBottom:"1px solid var(--border)",padding:"10px 0"}}>
                {isEditing ? (
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {usedInOthers.length>0 && (
                      <div style={{fontSize:11,color:"var(--accent-amber)",padding:"6px 10px",background:"rgba(245,158,11,0.08)",borderRadius:6}}>
                        ⚠ This unit is also used in: {usedInOthers.map(p=>p.name).join(", ")}. Editing the name will affect all programs, but Level/Credits are stored separately per program.
                      </div>
                    )}
                    <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                      <input style={{...applyInputStyle,flex:1,minWidth:140}} placeholder="Unit name" value={editForm.name}
                        onChange={e=>setEditForm(f=>({...f,name:e.target.value}))}
                        onKeyDown={e=>{if(e.key==="Enter")saveEdit(u.id);if(e.key==="Escape")cancelEdit();}}
                        autoFocus/>
                      <select value={editForm.role} onChange={e=>setEditForm(f=>({...f,role:e.target.value}))} style={{...applyInputStyle,fontSize:12}}>
                        {UNIT_TYPES.map(t=><option key={t}>{t}</option>)}
                      </select>
                      <input type="number" min="1" max="12" placeholder="Level" value={editForm.level}
                        onChange={e=>setEditForm(f=>({...f,level:e.target.value}))}
                        style={{...applyInputStyle,width:70,textAlign:"center"}} title="SCQF/EQF Level"/>
                      <input type="number" min="1" placeholder="Credits" value={editForm.credit}
                        onChange={e=>setEditForm(f=>({...f,credit:e.target.value}))}
                        style={{...applyInputStyle,width:80,textAlign:"center"}} title="Credit hours"/>
                      <button className="btn btn-primary" style={{fontSize:12}} onClick={()=>saveEdit(u.id)} disabled={!editForm.name.trim()}>Save</button>
                      <button className="btn btn-ghost" style={{fontSize:12}} onClick={cancelEdit}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <div style={{flex:1}}>
                      <div style={{fontSize:13,fontWeight:500,color:"var(--text-primary)"}}>{u.name}</div>
                      <div style={{fontSize:11,color:"var(--text-muted)",marginTop:2}}>
                        <Badge type={u.role==="Core Unit"?"active":"partial"}>{u.role}</Badge>
                        &nbsp;· Lv.{u.level||"—"} · {u.credit||"—"} cr ({selected.framework||"SCQF"})
                        &nbsp;· {results.filter(r=>r.unitId===u.id&&r.programId===selected.id).length} result(s)
                        {usedInOthers.length>0 && <span style={{marginLeft:6,color:"var(--accent-amber)"}}>shared with {usedInOthers.map(p=>p.name).join(", ")}</span>}
                      </div>
                      <div style={{display:"flex",alignItems:"center",gap:6,marginTop:5}}>
                        <span style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap"}}>Moodle Course ID:</span>
                        <input
                          value={u.moodleCourseId||""}
                          onChange={e=>setUnitMoodleId(u.id,e.target.value)}
                          placeholder="e.g. 42"
                          style={{fontSize:11,padding:"2px 7px",width:90,background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:4,color:u.moodleCourseId?"var(--accent-blue)":"var(--text-muted)",fontFamily:"var(--font-mono,monospace)"}}
                          title="Moodle course ID — found in Moodle course URL: /course/view.php?id=42"
                        />
                        {u.moodleCourseId && <span title="Moodle linked" style={{fontSize:10,background:"rgba(59,130,246,0.12)",color:"var(--accent-blue)",borderRadius:4,padding:"1px 6px",fontWeight:600}}>🔗 Moodle</span>}
                      </div>
                    </div>
                    <button className="btn btn-sm btn-ghost" style={{fontSize:11,padding:"3px 10px"}} onClick={()=>startEdit(u)} title="Edit unit">
                      <Icon name="edit" size={13}/> Edit
                    </button>
                    <button className="btn btn-sm btn-ghost" style={{fontSize:11,padding:"3px 10px",color:"var(--accent-rose)"}}
                      onClick={()=>removeUnit(u.id)} title="Unlink from this program">
                      Unlink
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </PagePanel>
  );
};


const ProgramsModule = ({ data, setData, user, embedded, showResults }) => {
  const isAdmin = user.role === "admin" || user.role === "awardBody";
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [selected, setSelected] = useState(null); // selected program for unit editing
  const [unitForm, setUnitForm] = useState({});
  const [abForm, setAbForm] = useState({});
  const [tab, setTab] = useState(showResults ? "results" : "programs"); // programs | awardBodies | frameworks | results
  const [progSearch, setProgSearch] = useState("");
  const [search, setSearch] = useState("");
  const [stuSearch, setStuSearch] = useState(""); // for Add Result student search

  const programs = data.programs || [];
  const awardBodies = data.awardBodies || [];
  const DEFAULT_FRAMEWORKS = [
    { id: "FW-001", name: "SCQF", fullName: "Scottish Credit and Qualifications Framework", defaultLevel: "7", defaultCredit: "15" },
    { id: "FW-002", name: "AQRF", fullName: "ASEAN Qualifications Reference Framework", defaultLevel: "5", defaultCredit: "10" },
  ];
  const frameworks = (data.frameworks && data.frameworks.length > 0) ? data.frameworks : DEFAULT_FRAMEWORKS;
  const results = data.results || [];

  const [fwForm, setFwForm] = useState({ name: "", fullName: "", defaultLevel: "", defaultCredit: "" });
  const openAddFW = () => { setFwForm({ name: "", fullName: "", defaultLevel: "", defaultCredit: "" }); setModal("addFW"); };
  const openEditFW = (fw) => { setSelected(fw); setFwForm({ name: fw.name, fullName: fw.fullName||"", defaultLevel: fw.defaultLevel||"", defaultCredit: fw.defaultCredit||"" }); setModal("editFW"); };
  const saveFW = () => {
    const fw = { id: genId("FW"), name: fwForm.name.trim(), fullName: fwForm.fullName.trim(), defaultLevel: fwForm.defaultLevel.trim(), defaultCredit: fwForm.defaultCredit.trim() };
    setData(d => ({ ...d, frameworks: [...(d.frameworks || []), fw] }));
    setModal(null);
  };
  const saveEditFW = () => {
    setData(d => ({ ...d, frameworks: (d.frameworks||[]).map(f => f.id===selected.id ? { ...f, name: fwForm.name.trim(), fullName: fwForm.fullName.trim(), defaultLevel: fwForm.defaultLevel.trim(), defaultCredit: fwForm.defaultCredit.trim() } : f) }));
    setModal(null);
  };
  const removeFW = (id) => {
    const linked = programs.filter(p => p.framework === (frameworks.find(f=>f.id===id)?.name)).length;
    if (linked > 0 && !confirm(`${linked} program(s) use this framework. Remove anyway?`)) return;
    setData(d => ({ ...d, frameworks: (d.frameworks||[]).filter(f => f.id !== id) }));
  };

  // For awardBody role, filter to their programs
  const myPrograms = user.role === "awardBody"
    ? programs.filter(p => p.awardBodyId === user.awardBodyId)
    : programs;
  const myProgramIds = myPrograms.map(p => p.id);
  const myResults = user.role === "awardBody"
    ? results.filter(r => myProgramIds.includes(r.programId))
    : results;

  // Lookup helpers
  const getPrg = (id) => programs.find(p => p.id === id);
  const getAB = (id) => awardBodies.find(a => a.id === id);
  const getUnitLib = (unitId) => (data.units||[]).find(u => u.id === unitId);
  const getProgramUnits = (prg) => (prg?.programUnits||[]).map(pu => {
    const u = getUnitLib(pu.unitId);
    return u ? { ...u, role: pu.role, level: pu.level||"", credit: pu.credit||"" } : null;
  }).filter(Boolean);
  // legacy compat: if program still has old .units array, use it
  const getUnit = (prgId, unitId) => {
    const prg = getPrg(prgId);
    if (prg?.programUnits) { const pu = prg.programUnits.find(p=>p.unitId===unitId); if(pu){const u=getUnitLib(unitId);return u?{...u,type:pu.role}:null;} return null; }
    return prg?.units?.find(u => u.id === unitId);
  };

  // ── Program CRUD ──
  const openAddProgram = () => { setForm({ name: "", awardBodyId: awardBodies[0]?.id || "", framework: "SCQF", applicationFee: "", feeCurrency: "HKD", billingEntityId: (data.billingEntities||[])[0]?.id || "", requiredDocs: [] }); setModal("addProgram"); };
  const saveProgram = () => {
    const prg = { id: genId("PRG"), name: form.name, awardBodyId: form.awardBodyId, framework: form.framework||"SCQF", applicationFee: form.applicationFee ? Number(form.applicationFee) : 0, feeCurrency: form.feeCurrency||"HKD", billingEntityId: form.billingEntityId||"", requiredDocs: form.requiredDocs||[], units: [] };
    setData(d => ({ ...d, programs: [...(d.programs || []), prg] }));
    setModal(null);
  };
  const openEditProgram = (prg) => { setSelected(prg); setForm({ name: prg.name, awardBodyId: prg.awardBodyId || "", framework: prg.framework || "SCQF", applicationFee: prg.applicationFee || "", feeCurrency: prg.feeCurrency || "HKD", billingEntityId: prg.billingEntityId || "", requiredDocs: prg.requiredDocs || [] }); setModal("editProgram"); };
  const saveEditProgram = () => {
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, name: form.name, awardBodyId: form.awardBodyId, framework: form.framework || "SCQF", applicationFee: form.applicationFee ? Number(form.applicationFee) : 0, feeCurrency: form.feeCurrency||"HKD", billingEntityId: form.billingEntityId||"", requiredDocs: form.requiredDocs||[] }
          : p
      ),
    }));
    setModal(null);
  };
  const removeProgram = (id) => {
    const count = data.students?.filter(s => s.programId === id).length || 0;
    if (count > 0 && !confirm(`${count} student(s) enrolled in this program. Remove anyway?`)) return;
    setData(d => ({ ...d, programs: (d.programs || []).filter(p => p.id !== id) }));
  };

  // ── Unit CRUD ──
  const openManageUnits = (prg) => { setSelected(prg); const fw = (data.frameworks||[]).find(f=>f.name===(prg.framework||"SCQF")); const defLevel = fw?.defaultLevel||"7"; const defCredit = fw?.defaultCredit||"15"; setUnitForm({ name: "", role: "Core Unit", level: defLevel, credit: defCredit, libSearch: "", linkUnitId: "", linkRole: "Core Unit" }); setModal("units"); };
  const addUnit = () => {
    if (!unitForm.name.trim()) return;
    const unit = { id: genId("UNT"), name: unitForm.name.trim(), type: unitForm.type, level: unitForm.level||"7", credit: unitForm.credit||"15" };
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p => p.id === selected.id ? { ...p, units: [...(p.units || []), unit] } : p),
    }));
    // Refresh selected
    setSelected(prev => ({ ...prev, units: [...(prev.units || []), unit] }));
    setUnitForm({ name: "", type: "Core Unit", level: unitForm.level||"7", credit: unitForm.credit||"15" });
  };
  const removeUnit = (unitId) => {
    const hasResults = results.some(r => r.unitId === unitId && r.programId === selected.id);
    if (hasResults && !confirm("This unit has student results. Unlink anyway?")) return;
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: (p.programUnits || []).filter(pu => pu.unitId !== unitId) }
          : p
      ),
    }));
    setSelected(prev => ({ ...prev, programUnits: (prev.programUnits || []).filter(pu => pu.unitId !== unitId) }));
  };

  const addNewUnit = () => {
    if (!(unitForm.name || "").trim()) return;
    const unitId = genId("UNT");
    const newUnit = {
      id: unitId,
      name: unitForm.name.trim(),
    };
    const newLink = { unitId, role: unitForm.role || "Core Unit", level: unitForm.level || "", credit: unitForm.credit || "" };
    setData(d => ({
      ...d,
      units: [...(d.units || []), newUnit],
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: [...(p.programUnits || []), newLink] }
          : p
      ),
    }));
    setSelected(prev => ({ ...prev, programUnits: [...(prev.programUnits || []), newLink] }));
    setUnitForm(f => ({ ...f, name: "", level: f.level || "7", credit: f.credit || "15" }));
  };

  const linkUnit = (unitId, role) => {
    if ((selected.programUnits || []).some(pu => pu.unitId === unitId)) return;
    const fw = (data.frameworks||[]).find(f=>f.name===(selected.framework||"SCQF")); const defLevel = fw?.defaultLevel||"7";
    const defCredit = fw?.defaultCredit||"15";
    const newLink = { unitId, role: role || "Core Unit", level: defLevel, credit: defCredit };
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: [...(p.programUnits || []), newLink] }
          : p
      ),
    }));
    setSelected(prev => ({ ...prev, programUnits: [...(prev.programUnits || []), newLink] }));
  };

  const setUnitMoodleId = (unitId, moodleCourseId) => {
    setData(d => ({
      ...d,
      units: (d.units || []).map(u => u.id === unitId ? { ...u, moodleCourseId: moodleCourseId.trim() } : u),
    }));
  };

  const editUnit = (unitId, { name, level, credit, role }) => {
    // Update global unit library (name only — level/credit are per-program)
    setData(d => ({
      ...d,
      units: (d.units || []).map(u => u.id === unitId ? { ...u, name: name.trim() } : u),
      // Update role, level, credit in the programUnits link (program-specific)
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: (p.programUnits || []).map(pu => pu.unitId === unitId ? { ...pu, role, level, credit } : pu) }
          : p
      ),
    }));
    setSelected(prev => ({
      ...prev,
      programUnits: (prev.programUnits || []).map(pu => pu.unitId === unitId ? { ...pu, role, level, credit } : pu),
    }));
  };

  const editAllUnits = (level, credit) => {
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: (p.programUnits || []).map(pu => ({
              ...pu,
              ...(level ? { level } : {}),
              ...(credit ? { credit } : {}),
            }))}
          : p
      ),
    }));
    setSelected(prev => ({
      ...prev,
      programUnits: (prev.programUnits || []).map(pu => ({
        ...pu,
        ...(level ? { level } : {}),
        ...(credit ? { credit } : {}),
      })),
    }));
  };

  // ── Award Body CRUD ──
  const openAddAB = () => { setAbForm({ name: "", contact: "", email: "", logo: "" }); setModal("addAB"); };
  const openEditAB = (ab) => { setSelected(ab); setAbForm({ name: ab.name, contact: ab.contact||"", email: ab.email||"", status: ab.status||"Active", logo: ab.logo||"" }); setModal("editAB"); };
  const saveEditAB = () => {
    setData(d => ({ ...d, awardBodies: (d.awardBodies||[]).map(a => a.id===selected.id ? { ...a, name: abForm.name, contact: abForm.contact, email: abForm.email, status: abForm.status||"Active", logo: abForm.logo||"" } : a) }));
    setModal(null);
  };
  const saveAB = () => {
    const ab = { id: genId("AWB"), name: abForm.name, contact: abForm.contact, email: abForm.email, status: "Active", logo: abForm.logo||"" };
    setData(d => ({ ...d, awardBodies: [...(d.awardBodies || []), ab] }));
    setModal(null);
  };
  const removeAB = (id) => {
    const linked = programs.filter(p => p.awardBodyId === id).length;
    if (linked > 0 && !confirm(`${linked} program(s) linked to this award body. Remove anyway?`)) return;
    setData(d => ({ ...d, awardBodies: (d.awardBodies || []).filter(a => a.id !== id) }));
  };
  const moveAB = (id, dir) => {
    setData(d => {
      const arr = [...(d.awardBodies || [])];
      const idx = arr.findIndex(a => a.id === id);
      const swap = idx + dir;
      if (swap < 0 || swap >= arr.length) return d;
      [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
      return { ...d, awardBodies: arr };
    });
  };

  // ── Add Result ──
  const [resultForm, setResultForm] = useState({ studentId: "", programId: "", unitId: "", grade: "Pass", score: "", date: new Date().toISOString().slice(0, 10) });
  const resultProgram = getPrg(resultForm.programId);
  const openAddResult = () => { setStuSearch(""); setResultForm({ studentId: "", programId: myPrograms[0]?.id || "", unitId: "", grade: "Pass", score: "", date: new Date().toISOString().slice(0, 10) }); setModal("addResult"); };
  const saveResult = () => {
    setData(d => ({ ...d, results: [...(d.results || []), { ...resultForm, id: genId("RES") }] }));
    setModal(null);
  };
  const openEditResult = (r) => { setStuSearch(""); setResultForm({ studentId: r.studentId, programId: r.programId, unitId: r.unitId, grade: r.grade, score: r.score||"", date: r.date }); setSelected(r); setModal("editResult"); };
  const saveEditResult = () => {
    setData(d => ({ ...d, results: (d.results||[]).map(r => r.id===selected.id ? { ...r, ...resultForm } : r) }));
    setModal(null);
  };
  const removeResult = (id) => {
    if (!confirm("Delete this result?")) return;
    setData(d => ({ ...d, results: (d.results||[]).filter(r => r.id !== id) }));
  };

  // Results filtered
  const filteredResults = search ? myResults.filter(r => {
    const stu = data.students?.find(s => s.id === r.studentId);
    const prg = getPrg(r.programId);
    const unt = getUnit(r.programId, r.unitId);
    return `${stu?.firstName || ""} ${stu?.lastName || ""} ${prg?.name || ""} ${unt?.name || ""}`.toLowerCase().includes(search.toLowerCase());
  }) : myResults;

  return (
    <div>
      {!modal && (<>
      {!embedded&&(<div className="page-header"><h1>Programs</h1><p>Manage programs, award bodies, and units</p></div>)}

      {!showResults && <div className="toolbar" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 4 }}>
          {["programs", "awardBodies", "frameworks"].map(t => (
            <button key={t} className={`btn btn-sm ${tab === t ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab(t)}>
              {t === "programs" ? "Programs & Units" : t === "awardBodies" ? "Award Bodies" : "Frameworks"}
            </button>
          ))}
        </div>
      </div>}

      {/* ── Programs & Units Tab ── */}
      {tab === "programs" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-blue"><div className="label">Programs</div><div className="value">{myPrograms.length}</div></div>
            <div className="stat-card stat-violet"><div className="label">Unit Library</div><div className="value">{(data.units||[]).length}</div></div>
            <div className="stat-card stat-emerald"><div className="label">Total Mappings</div><div className="value">{myPrograms.reduce((s,p)=>s+(p.programUnits||[]).length,0)}</div></div>
            <div className="stat-card stat-amber"><div className="label">Award Bodies</div><div className="value">{awardBodies.length}</div></div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            <div className="search-box" style={{minWidth:220}}><Icon name="search" size={16}/><input placeholder="Search programs..." value={progSearch} onChange={e=>setProgSearch(e.target.value)}/></div>
            <div style={{flex:1}}/>
            {user.role === "admin" && <button className="btn btn-primary" onClick={openAddProgram}><Icon name="plus" size={16} />Add Program</button>}
          </div>

          {myPrograms.filter(p => !progSearch || p.name.toLowerCase().includes(progSearch.toLowerCase()) || (getAB(p.awardBodyId)?.name||"").toLowerCase().includes(progSearch.toLowerCase())).map(prg => {
            const ab = getAB(prg.awardBodyId); const fw = prg.framework||"SCQF";
            const pUnits = getProgramUnits(prg);
            const coreUnits = pUnits.filter(u => u.role === "Core Unit");
            const electiveUnits = pUnits.filter(u => u.role !== "Core Unit");
            // count how many units are shared with other programs
            const sharedCount = pUnits.filter(u => (data.programs||[]).filter(p=>p.id!==prg.id&&(p.programUnits||[]).some(pu=>pu.unitId===u.id)).length>0).length;
            return (
              <div key={prg.id} className="card" style={{ marginBottom: 16 }}>
                <div className="card-header">
                  <div>
                    <h3>{prg.name}</h3>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      Award Body: <strong style={{ color: "var(--accent-violet)" }}>{ab?.name || "Not assigned"}</strong>
                      &bull; <span style={{color:"var(--accent-blue)",fontWeight:600}}>{fw}</span>
                      &bull; {pUnits.length} unit(s)
                      {sharedCount > 0 && <span style={{marginLeft:6,color:"var(--accent-amber)",fontSize:11}}>({sharedCount} shared)</span>}
                      {(() => { const be = (data.billingEntities||[]).find(b=>b.id===prg.billingEntityId); return be ? <span style={{marginLeft:8,padding:"1px 7px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontSize:11,fontWeight:600}}>🏦 {be.currency} · {be.gateway}</span> : null; })()}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn-sm btn-ghost" onClick={() => openManageUnits(prg)}><Icon name="edit" size={14} />Manage Units</button>
                    {user.role === "admin" && <button className="btn btn-sm btn-ghost" onClick={() => openEditProgram(prg)}><Icon name="edit" size={14} />Edit</button>}
                    {user.role === "admin" && <button className="btn-icon" onClick={() => removeProgram(prg.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button>}
                  </div>
                </div>
                {pUnits.length > 0 && (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Unit Name</th><th>Role</th><th>Level ({fw})</th><th>Credit ({fw})</th><th>Used in</th><th>Results</th></tr></thead>
                      <tbody>
                        {pUnits.map(u => {
                          const usedInOthers = (data.programs||[]).filter(p=>p.id!==prg.id&&(p.programUnits||[]).some(pu=>pu.unitId===u.id));
                          return (<tr key={u.id}>
                            <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>{u.name}</td>
                            <td><Badge type={u.role==="Core Unit"?"active":"partial"}>{u.role}</Badge></td>
                            <td style={{textAlign:"center",fontSize:12}}>{u.level||"—"}</td>
                            <td style={{textAlign:"center",fontSize:12}}>{u.credit||"—"}</td>
                            <td style={{fontSize:11,color:usedInOthers.length>0?"var(--accent-amber)":"var(--text-muted)"}}>{usedInOthers.length>0?usedInOthers.map(p=>p.name).join(", "):"—"}</td>
                            <td>{results.filter(r => r.unitId === u.id && r.programId === prg.id).length}</td>
                          </tr>);
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {pUnits.length === 0 && <div className="empty-state">No units yet — click "Manage Units" to add</div>}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Award Bodies Tab ── */}
      {tab === "awardBodies" && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            {user.role === "admin" && <button className="btn btn-primary" onClick={openAddAB}><Icon name="plus" size={16} />Add Award Body</button>}
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Logo</th><th>ID</th><th>Name</th><th>Contact</th><th>Programs</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {awardBodies.length === 0 ? <tr><td colSpan={8} className="empty-state">No award bodies</td></tr> :
                  awardBodies.map((a, idx) => (
                    <tr key={a.id}>
                      <td style={{whiteSpace:"nowrap"}}>
                        {user.role === "admin" && <div style={{display:"flex",flexDirection:"column",gap:2}}>
                          <button className="btn-icon" onClick={() => moveAB(a.id, -1)} disabled={idx===0} style={{opacity:idx===0?0.3:1,padding:"1px 4px",fontSize:10}} title="Move up">▲</button>
                          <button className="btn-icon" onClick={() => moveAB(a.id, 1)} disabled={idx===awardBodies.length-1} style={{opacity:idx===awardBodies.length-1?0.3:1,padding:"1px 4px",fontSize:10}} title="Move down">▼</button>
                        </div>}
                      </td>
                      <td>
                        {a.logo ? <img src={a.logo} alt={a.name} style={{width:40,height:40,objectFit:"contain",borderRadius:6,border:"1px solid #E2E8F0",background:"#fff",padding:2}} /> : <div style={{width:40,height:40,borderRadius:6,background:"#F1F5F9",display:"flex",alignItems:"center",justifyContent:"center",color:"#CBD5E1",fontSize:10}}>No logo</div>}
                      </td>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>{a.id}</td>
                      <td style={{ color: "var(--text-primary)" }}>{a.name}</td>
                      <td>{a.contact} ({a.email})</td>
                      <td>{programs.filter(p => p.awardBodyId === a.id).map(p => p.name).join(", ") || "—"}</td>
                      <td><Badge type={a.status?.toLowerCase() || "active"}>{a.status || "Active"}</Badge></td>
                      <td style={{display:"flex",gap:6,alignItems:"center"}}>{user.role === "admin" && <><button className="btn btn-sm btn-ghost" onClick={() => openEditAB(a)}><Icon name="edit" size={13}/>Edit</button><button className="btn-icon" onClick={() => removeAB(a.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button></>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Frameworks Tab ── */}
      {tab === "frameworks" && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            {user.role === "admin" && <button className="btn btn-primary" onClick={openAddFW}><Icon name="plus" size={16} />Add Framework</button>}
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Name</th><th>Full Name</th><th>Default Level</th><th>Default Credit</th><th>Programs</th><th>Actions</th></tr></thead>
                <tbody>
                  {frameworks.length === 0 ? <tr><td colSpan={7} className="empty-state">No frameworks — add one above</td></tr> :
                  frameworks.map(fw => (
                    <tr key={fw.id}>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>{fw.id}</td>
                      <td style={{ fontWeight: 600, color: "var(--accent-blue)" }}>{fw.name}</td>
                      <td style={{ color: "var(--text-secondary)", fontSize: 13 }}>{fw.fullName || "—"}</td>
                      <td><span style={{ background: "var(--accent-blue-soft)", color: "var(--accent-blue)", borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>Lv. {fw.defaultLevel || "—"}</span></td>
                      <td><span style={{ background: "var(--accent-emerald-soft)", color: "var(--accent-emerald)", borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>{fw.defaultCredit || "—"} cr</span></td>
                      <td style={{ color: "var(--text-secondary)" }}>{programs.filter(p => p.framework === fw.name).length}</td>
                      <td style={{ display: "flex", gap: 6 }}>
                        {user.role === "admin" && <>
                          <button className="btn btn-sm btn-ghost" onClick={() => openEditFW(fw)}><Icon name="edit" size={13}/>Edit</button>
                          <button className="btn-icon" onClick={() => removeFW(fw.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button>
                        </>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Student Results Tab ── */}
      {tab === "results" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-amber"><div className="label">Total Results</div><div className="value">{myResults.length}</div></div>
            <div className="stat-card stat-emerald"><div className="label">Distinctions</div><div className="value">{myResults.filter(r => r.grade === "Distinction").length}</div></div>
            <div className="stat-card stat-blue"><div className="label">Merits</div><div className="value">{myResults.filter(r => r.grade === "Merit").length}</div></div>
            <div className="stat-card stat-violet"><div className="label">Students</div><div className="value">{new Set(myResults.map(r => r.studentId)).size}</div></div>
          </div>
          <div className="toolbar">
            <div className="search-box"><Icon name="search" size={16} /><input placeholder="Search results..." value={search} onChange={e => setSearch(e.target.value)} /></div>
            <div style={{ flex: 1 }} />
            <button className="btn btn-primary" onClick={openAddResult}><Icon name="plus" size={16} />Add Result</button>
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Program</th><th>Unit</th><th>Type</th><th>Score</th><th>Grade</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  {filteredResults.length === 0 ? <tr><td colSpan={7} className="empty-state">No results found</td></tr> :
                  filteredResults.map(r => {
                    const stu = data.students?.find(s => s.id === r.studentId);
                    const prg = getPrg(r.programId);
                    const unt = getUnit(r.programId, r.unitId);
                    return (
                      <tr key={r.id}>
                        <td style={{ color: "var(--text-primary)" }}>{stu ? `${stu.firstName} ${stu.lastName}` : r.studentId}</td>
                        <td>{prg?.name || "—"}</td>
                        <td>{unt?.name || "—"}</td>
                        <td style={{ fontSize: 11 }}><Badge type={unt?.type === "Core Unit" ? "active" : "partial"}>{unt?.type || "—"}</Badge></td>
                        <td style={{fontWeight:600}}>{r.score ? `${r.score}%` : "—"}</td>
                        <td><Badge type={r.grade.toLowerCase()}>{r.grade}</Badge></td>
                        <td>{r.date}</td>
                        <td style={{display:"flex",gap:4}}><button className="btn btn-sm btn-ghost" style={{fontSize:11}} onClick={()=>openEditResult(r)}><Icon name="edit" size={12}/>Edit</button><button className="btn-icon" onClick={()=>removeResult(r.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={12}/></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      </>)}
      {/* ── Modals ── */}
      {modal === "addProgram" && (
        <PagePanel title="Add Program" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveProgram} disabled={!form.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Program Name</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Business Management" /></div>
            <div className="form-group full"><label>Award Body</label><select value={form.awardBodyId} onChange={e => setForm(f => ({ ...f, awardBodyId: e.target.value }))}><option value="">Select...</option>{awardBodies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="form-group full"><label>Qualification Framework</label><select value={form.framework||"SCQF"} onChange={e => setForm(f => ({ ...f, framework: e.target.value }))}>{frameworks.map(fw => <option key={fw.id} value={fw.name}>{fw.name}{fw.fullName ? " — " + fw.fullName : ""}</option>)}</select></div>
            <div className="form-group full"><label>Billing Entity <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>legal entity that collects fees for this program</span></label>
              <select value={form.billingEntityId||""} onChange={e=>setForm(f=>({...f,billingEntityId:e.target.value}))}>
                <option value="">— Not assigned —</option>
                {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency} · {be.gateway})</option>)}
              </select>
            </div>
            <div className="form-group"><label>Application Fee <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>students pay when applying online</span></label>
              <div style={{display:"flex",gap:8}}>
                <select value={form.feeCurrency||"HKD"} onChange={e=>setForm(f=>({...f,feeCurrency:e.target.value}))} style={{width:90,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="HKD">HKD</option>
                  <option value="THB">THB</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="MYR">MYR</option>
                </select>
                <input type="number" value={form.applicationFee||""} onChange={e=>setForm(f=>({...f,applicationFee:e.target.value}))} placeholder="e.g. 800 (0 = no fee)" style={{flex:1}}/>
              </div>
            </div>
            <div className="form-group full" style={{marginTop:8}}>
              <label style={{fontWeight:700,marginBottom:8,display:"block"}}>Required Documents for Application</label>
              <div style={{fontSize:12,color:"var(--text-secondary)",marginBottom:12}}>Select the documents applicants must submit. These will appear on the Application Form.</div>
              {PREDEFINED_DOCS.map(group => (
                <div key={group.group} style={{marginBottom:14}}>
                  <div style={{fontWeight:600,fontSize:12,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:6,paddingBottom:4,borderBottom:"1px solid var(--border)"}}>{group.group}</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {group.items.map(doc => {
                      const checked = (form.requiredDocs||[]).some(d => d.id === doc.id);
                      const toggle = () => {
                        const cur = form.requiredDocs || [];
                        if (checked) setForm(f=>({...f, requiredDocs: cur.filter(d=>d.id!==doc.id)}));
                        else setForm(f=>({...f, requiredDocs: [...cur, {...doc, required:true}]}));
                      };
                      return (
                        <label key={doc.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 10px",borderRadius:8,cursor:"pointer",background:checked?"var(--bg-highlight, #EFF6FF)":"var(--bg-card)",border:`1.5px solid ${checked?"var(--accent-blue, #3B82F6)":"var(--border)"}`,transition:"all 0.15s"}}>
                          <input type="checkbox" checked={checked} onChange={toggle} style={{accentColor:"var(--accent-blue, #3B82F6)",width:16,height:16,cursor:"pointer",flexShrink:0}} />
                          <div>
                            <div style={{fontSize:13,fontWeight:checked?600:400,color:"var(--text-primary)"}}>{doc.label}</div>
                            {doc.hint && <div style={{fontSize:11,color:"var(--text-secondary)",marginTop:1}}>{doc.hint}</div>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
              {(form.requiredDocs||[]).length > 0 && (
                <div style={{marginTop:8,padding:"8px 12px",background:"var(--bg-highlight, #F0FDF4)",border:"1px solid var(--accent-green, #A7F3D0)",borderRadius:8,fontSize:12,color:"var(--text-secondary)"}}>
                  ✓ {(form.requiredDocs||[]).length} document(s) selected
                </div>
              )}
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "editProgram" && selected && (
        <PagePanel title="Edit Program" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditProgram} disabled={!form.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Program Name</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Business Management" /></div>
            <div className="form-group full"><label>Award Body</label><select value={form.awardBodyId} onChange={e => setForm(f => ({ ...f, awardBodyId: e.target.value }))}><option value="">Select...</option>{awardBodies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="form-group full"><label>Qualification Framework</label><select value={form.framework||"SCQF"} onChange={e => setForm(f => ({ ...f, framework: e.target.value }))}>{frameworks.map(fw => <option key={fw.id} value={fw.name}>{fw.name}{fw.fullName ? " — " + fw.fullName : ""}</option>)}</select></div>
            <div className="form-group full"><label>Billing Entity <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>legal entity that collects fees for this program</span></label>
              <select value={form.billingEntityId||""} onChange={e=>setForm(f=>({...f,billingEntityId:e.target.value}))}>
                <option value="">— Not assigned —</option>
                {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency} · {be.gateway})</option>)}
              </select>
            </div>
            <div className="form-group"><label>Application Fee <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>students pay when applying online</span></label>
              <div style={{display:"flex",gap:8}}>
                <select value={form.feeCurrency||"HKD"} onChange={e=>setForm(f=>({...f,feeCurrency:e.target.value}))} style={{width:90,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="HKD">HKD</option>
                  <option value="THB">THB</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="MYR">MYR</option>
                </select>
                <input type="number" value={form.applicationFee||""} onChange={e=>setForm(f=>({...f,applicationFee:e.target.value}))} placeholder="e.g. 800 (0 = no fee)" style={{flex:1}}/>
              </div>
            </div>
            <div className="form-group full" style={{marginTop:8}}>
              <label style={{fontWeight:700,marginBottom:8,display:"block"}}>Required Documents for Application</label>
              <div style={{fontSize:12,color:"var(--text-secondary)",marginBottom:12}}>Select the documents applicants must submit. These will appear on the Application Form.</div>
              {PREDEFINED_DOCS.map(group => (
                <div key={group.group} style={{marginBottom:14}}>
                  <div style={{fontWeight:600,fontSize:12,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:6,paddingBottom:4,borderBottom:"1px solid var(--border)"}}>{group.group}</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {group.items.map(doc => {
                      const checked = (form.requiredDocs||[]).some(d => d.id === doc.id);
                      const toggle = () => {
                        const cur = form.requiredDocs || [];
                        if (checked) setForm(f=>({...f, requiredDocs: cur.filter(d=>d.id!==doc.id)}));
                        else setForm(f=>({...f, requiredDocs: [...cur, {...doc, required:true}]}));
                      };
                      return (
                        <label key={doc.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 10px",borderRadius:8,cursor:"pointer",background:checked?"var(--bg-highlight, #EFF6FF)":"var(--bg-card)",border:`1.5px solid ${checked?"var(--accent-blue, #3B82F6)":"var(--border)"}`,transition:"all 0.15s"}}>
                          <input type="checkbox" checked={checked} onChange={toggle} style={{accentColor:"var(--accent-blue, #3B82F6)",width:16,height:16,cursor:"pointer",flexShrink:0}} />
                          <div>
                            <div style={{fontSize:13,fontWeight:checked?600:400,color:"var(--text-primary)"}}>{doc.label}</div>
                            {doc.hint && <div style={{fontSize:11,color:"var(--text-secondary)",marginTop:1}}>{doc.hint}</div>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
              {(form.requiredDocs||[]).length > 0 && (
                <div style={{marginTop:8,padding:"8px 12px",background:"var(--bg-highlight, #F0FDF4)",border:"1px solid var(--accent-green, #A7F3D0)",borderRadius:8,fontSize:12,color:"var(--text-secondary)"}}>
                  ✓ {(form.requiredDocs||[]).length} document(s) selected
                </div>
              )}
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "addAB" && (
        <PagePanel title="Add Award Body" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveAB} disabled={!abForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Name</label><input value={abForm.name} onChange={e => setAbForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Pearson (Edexcel)" /></div>
            <div className="form-group"><label>Contact</label><input value={abForm.contact} onChange={e => setAbForm(f => ({ ...f, contact: e.target.value }))} /></div>
            <div className="form-group"><label>Email</label><input value={abForm.email} onChange={e => setAbForm(f => ({ ...f, email: e.target.value }))} /></div>
            <div className="form-group full"><label>Logo (optional)</label>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                {abForm.logo && <img src={abForm.logo} alt="preview" style={{width:56,height:56,objectFit:"contain",borderRadius:8,border:"1px solid #E2E8F0",background:"#fff",padding:4}}/>}
                <div>
                  <input type="file" accept="image/*" style={{display:"none"}} id="ab-logo-add" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setAbForm(fm=>({...fm,logo:ev.target.result}));r.readAsDataURL(f);}}/>
                  <label htmlFor="ab-logo-add" className="btn btn-ghost" style={{cursor:"pointer",fontSize:13}}>📁 Upload Logo</label>
                  {abForm.logo && <button className="btn btn-ghost" style={{marginLeft:6,fontSize:12,color:"var(--accent-rose)"}} onClick={()=>setAbForm(f=>({...f,logo:""}))}>Remove</button>}
                  <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>PNG, JPG — shown on Application Form</div>
                </div>
              </div>
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "editAB" && selected && (
        <PagePanel title="Edit Award Body" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditAB} disabled={!abForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Name</label><input value={abForm.name} onChange={e => setAbForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Pearson (Edexcel)" /></div>
            <div className="form-group"><label>Contact</label><input value={abForm.contact} onChange={e => setAbForm(f => ({ ...f, contact: e.target.value }))} /></div>
            <div className="form-group"><label>Email</label><input value={abForm.email} onChange={e => setAbForm(f => ({ ...f, email: e.target.value }))} /></div>
            <div className="form-group"><label>Status</label><select value={abForm.status||"Active"} onChange={e => setAbForm(f => ({ ...f, status: e.target.value }))}><option>Active</option><option>Inactive</option></select></div>
            <div className="form-group full"><label>Logo (optional)</label>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                {abForm.logo && <img src={abForm.logo} alt="preview" style={{width:56,height:56,objectFit:"contain",borderRadius:8,border:"1px solid #E2E8F0",background:"#fff",padding:4}}/>}
                <div>
                  <input type="file" accept="image/*" style={{display:"none"}} id="ab-logo-edit" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setAbForm(fm=>({...fm,logo:ev.target.result}));r.readAsDataURL(f);}}/>
                  <label htmlFor="ab-logo-edit" className="btn btn-ghost" style={{cursor:"pointer",fontSize:13}}>📁 Upload Logo</label>
                  {abForm.logo && <button className="btn btn-ghost" style={{marginLeft:6,fontSize:12,color:"var(--accent-rose)"}} onClick={()=>setAbForm(f=>({...f,logo:""}))}>Remove</button>}
                  <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>PNG, JPG — shown on Application Form</div>
                </div>
              </div>
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "addFW" && (
        <PagePanel title="Add Framework" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveFW} disabled={!fwForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Short Name *</label><input value={fwForm.name} onChange={e => setFwForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. RQF" /></div>
            <div className="form-group"><label>Full Name</label><input value={fwForm.fullName} onChange={e => setFwForm(f => ({ ...f, fullName: e.target.value }))} placeholder="e.g. Regulated Qualifications Framework" /></div>
            <div className="form-group"><label>Default Level</label><input value={fwForm.defaultLevel} onChange={e => setFwForm(f => ({ ...f, defaultLevel: e.target.value }))} placeholder="e.g. 7" /></div>
            <div className="form-group"><label>Default Credit</label><input value={fwForm.defaultCredit} onChange={e => setFwForm(f => ({ ...f, defaultCredit: e.target.value }))} placeholder="e.g. 15" /></div>
          </div>
        </PagePanel>
      )}

      {modal === "editFW" && selected && (
        <PagePanel title="Edit Framework" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditFW} disabled={!fwForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Short Name *</label><input value={fwForm.name} onChange={e => setFwForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. RQF" /></div>
            <div className="form-group"><label>Full Name</label><input value={fwForm.fullName} onChange={e => setFwForm(f => ({ ...f, fullName: e.target.value }))} placeholder="e.g. Regulated Qualifications Framework" /></div>
            <div className="form-group"><label>Default Level</label><input value={fwForm.defaultLevel} onChange={e => setFwForm(f => ({ ...f, defaultLevel: e.target.value }))} placeholder="e.g. 7" /></div>
            <div className="form-group"><label>Default Credit</label><input value={fwForm.defaultCredit} onChange={e => setFwForm(f => ({ ...f, defaultCredit: e.target.value }))} placeholder="e.g. 15" /></div>
          </div>
        </PagePanel>
      )}

      {modal === "units" && selected && (
        <ManageUnitsModal
          selected={selected}
          unitForm={unitForm}
          setUnitForm={setUnitForm}
          data={data}
          results={results}
          getProgramUnits={getProgramUnits}
          getAB={getAB}
          addNewUnit={addNewUnit}
          linkUnit={linkUnit}
          removeUnit={removeUnit}
          editUnit={editUnit}
          editAllUnits={editAllUnits}
          setUnitMoodleId={setUnitMoodleId}
          UNIT_TYPES={UNIT_TYPES}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "editResult" && selected && (
        <PagePanel title="Edit Result" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditResult} disabled={!resultForm.unitId}>Save</button></>}>
          <div className="form-grid">
            {(()=>{ const filteredStus = (data.students||[]).filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(stuSearch.toLowerCase())); return (<div className="form-group full"><label>Student</label><div style={{display:"flex",gap:8,marginBottom:6}}><div className="search-box" style={{flex:1}}><Icon name="search" size={14}/><input placeholder="Search name or ID..." value={stuSearch} onChange={e=>setStuSearch(e.target.value)} style={{fontSize:13}}/></div></div><select value={resultForm.studentId} onChange={e => setResultForm(f => ({ ...f, studentId: e.target.value }))}><option value="">— select student —</option>{filteredStus.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.id})</option>)}</select></div>); })()}
            <div className="form-group"><label>Program</label><select value={resultForm.programId} onChange={e => setResultForm(f => ({ ...f, programId: e.target.value, unitId: "" }))}><option value="">Select...</option>{myPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="form-group"><label>Unit</label><select value={resultForm.unitId} onChange={e => setResultForm(f => ({ ...f, unitId: e.target.value }))}><option value="">Select unit...</option>{(getProgramUnits(getPrg(resultForm.programId))||[]).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}</select></div>
            <div className="form-group"><label>Score (%)</label><input type="number" min="0" max="100" value={resultForm.score||""} onChange={e => setResultForm(f => ({ ...f, score: e.target.value }))} placeholder="e.g. 78" /></div>
            <div className="form-group"><label>Grade</label><select value={resultForm.grade} onChange={e => setResultForm(f => ({ ...f, grade: e.target.value }))}><option>Distinction</option><option>Merit</option><option>Pass</option><option>Fail</option></select></div>
            <div className="form-group full"><label>Date</label><input type="date" value={resultForm.date} onChange={e => setResultForm(f => ({ ...f, date: e.target.value }))} /></div>
          </div>
        </PagePanel>
      )}

      {modal === "addResult" && (
        <PagePanel title="Add Result" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveResult} disabled={!resultForm.studentId || !resultForm.programId || !resultForm.unitId}>Save</button></>}>
          <div className="form-grid">
            {(()=>{ const filteredStus = (data.students||[]).filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(stuSearch.toLowerCase())); return (<div className="form-group full"><label>Student</label><div style={{display:"flex",gap:8,marginBottom:6}}><div className="search-box" style={{flex:1}}><Icon name="search" size={14}/><input placeholder="Search name or ID..." value={stuSearch} onChange={e=>setStuSearch(e.target.value)} style={{fontSize:13}}/></div></div><select value={resultForm.studentId} onChange={e => setResultForm(f => ({ ...f, studentId: e.target.value }))}><option value="">— select student —</option>{filteredStus.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.id})</option>)}</select>{stuSearch && filteredStus.length === 0 && <div style={{fontSize:12,color:"var(--accent-rose)",marginTop:4}}>No students match</div>}</div>); })()}
            <div className="form-group"><label>Program</label><select value={resultForm.programId} onChange={e => setResultForm(f => ({ ...f, programId: e.target.value, unitId: "" }))}><option value="">Select...</option>{myPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="form-group"><label>Unit</label><select value={resultForm.unitId} onChange={e => setResultForm(f => ({ ...f, unitId: e.target.value }))}><option value="">Select unit...</option>{(getProgramUnits(resultProgram)||[]).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}</select></div>
            <div className="form-group"><label>Score (%)</label><input type="number" min="0" max="100" value={resultForm.score||""} onChange={e => setResultForm(f => ({ ...f, score: e.target.value }))} placeholder="e.g. 78" /></div>
            <div className="form-group"><label>Grade</label><select value={resultForm.grade} onChange={e => setResultForm(f => ({ ...f, grade: e.target.value }))}><option>Distinction</option><option>Merit</option><option>Pass</option><option>Fail</option></select></div>
            <div className="form-group full"><label>Date</label><input type="date" value={resultForm.date} onChange={e => setResultForm(f => ({ ...f, date: e.target.value }))} /></div>
          </div>
        </PagePanel>
      )}
    </div>
  );
};

/* ─────────────────────── ACTIVITY LOG ─────────────────────── */
const printActivityLogPDF = (logs, dateFrom, dateTo) => {
  const fmtTs = ts => ts ? new Date(ts).toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"}) : "—";
  const printDate = new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
  const typeColor = { login:"#3b82f6", logout:"#94a3b8", data_change:"#d97706", view:"#64748b", error:"#dc2626" };
  const rows = logs.map((l,i) => `<tr style="background:${i%2===0?"#fff":"#f9fafb"}">
    <td style="padding:6px 8px;font-size:11px;white-space:nowrap;color:#555">${fmtTs(l.timestamp)}</td>
    <td style="padding:6px 8px;font-size:11px;font-weight:500">${l.user||"—"}</td>
    <td style="padding:6px 8px;font-size:10px;color:#64748b">${l.role||"—"}</td>
    <td style="padding:6px 8px"><span style="font-size:10px;font-weight:700;color:${typeColor[l.type]||"#555"};background:${(typeColor[l.type]||"#555")+"18"};padding:2px 6px;border-radius:4px">${l.type||"—"}</span></td>
    <td style="padding:6px 8px;font-size:11px">${l.action||"—"}</td>
    <td style="padding:6px 8px;font-size:11px;color:#64748b;max-width:200px;overflow:hidden;text-overflow:ellipsis">${l.detail||"—"}</td>
    <td style="padding:6px 8px;font-size:10px;font-family:monospace;color:#94a3b8">${l.ip||"—"}</td>
  </tr>`).join("");
  const range = dateFrom || dateTo ? `${dateFrom||"start"} → ${dateTo||"now"}` : "All dates";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Activity Log</title>
  <style>body{font-family:Arial,sans-serif;margin:0;padding:24px;font-size:12px}h1{font-size:18px;margin:0 0 2px;color:#1e293b}.sub{font-size:11px;color:#64748b;margin:0 0 16px}table{width:100%;border-collapse:collapse}th{background:#1e2d5a;color:#fff;padding:7px 8px;font-size:10px;font-weight:600;text-transform:uppercase;text-align:left}@media print{body{padding:12px}}</style>
  </head><body>
  <h1>Activity Log — ADVEX IMS</h1>
  <div class="sub">Period: ${range} &nbsp;·&nbsp; Total: ${logs.length} events &nbsp;·&nbsp; Printed: ${printDate}</div>
  <table><thead><tr><th>Timestamp</th><th>User</th><th>Role</th><th>Type</th><th>Action</th><th>Detail</th><th>IP Address</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <script>window.onload=()=>window.print();</script></body></html>`;
  const w = window.open("","_blank");
  if (!w) { alert("Please allow pop-ups to print."); return; }
  w.document.write(html); w.document.close();
};

const ActivityLog = ({ data, setData, saveToDrive, embedded }) => {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [userFilter, setUserFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const allLogs = data.activityLog || [];
  const types = [...new Set(allLogs.map(l=>l.type))].filter(Boolean);
  const users = [...new Set(allLogs.map(l=>l.user))].filter(Boolean);
  const typeColor = { login:"var(--accent-blue)", logout:"var(--text-muted)", data_change:"var(--accent-amber)", view:"var(--text-secondary)", error:"var(--accent-rose)" };

  const logs = useMemo(() => {
    let list = [...allLogs].reverse();
    if (typeFilter !== "All") list = list.filter(l => l.type === typeFilter);
    if (userFilter !== "All") list = list.filter(l => l.user === userFilter);
    if (dateFrom) list = list.filter(l => l.timestamp && l.timestamp >= dateFrom);
    if (dateTo)   list = list.filter(l => l.timestamp && l.timestamp <= dateTo + "T23:59:59");
    if (search) { const q = search.toLowerCase(); list = list.filter(l => `${l.user} ${l.action} ${l.detail||""} ${l.ip||""} ${l.role||""}`.toLowerCase().includes(q)); }
    return list;
  }, [allLogs, search, typeFilter, userFilter, dateFrom, dateTo]);

  const todayStr = new Date().toISOString().slice(0,10);

  return (
    <div>
      <div className="page-header" style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12}}>
        <div><h1>Activity Log</h1><p>All user actions — login, data changes, and access events</p></div>
        <div style={{display:"flex",gap:8}}>
          <button className="btn btn-primary" onClick={()=>printActivityLogPDF(logs,dateFrom,dateTo)} style={{display:"flex",alignItems:"center",gap:6}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Export PDF
          </button>
          <button className="btn" style={{display:"flex",alignItems:"center",gap:6,background:"var(--accent-rose-soft)",color:"var(--accent-rose)",border:"1px solid rgba(244,63,94,0.3)"}}
            onClick={()=>{
              if (!confirm(`Archive and clear all ${allLogs.length} log entries?\n\nThis will:\n1. Export a PDF of ALL logs first\n2. Then permanently delete all log entries\n\nProceed?`)) return;
              printActivityLogPDF(allLogs,"","");
              setTimeout(()=>{
                if (confirm("PDF exported. Clear all log entries now?")) {
                  setData(d=>{
                    const cleared = {...d, activityLog:[]};
                    saveToDrive(cleared);
                    return cleared;
                  });
                }
              }, 500);
            }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            Archive &amp; Clear
          </button>
        </div>
      </div>
      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total Events</div><div className="value">{allLogs.length}</div></div>
        <div className="stat-card stat-amber"><div className="label">Data Changes</div><div className="value">{allLogs.filter(l=>l.type==="data_change").length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Logins Today</div><div className="value">{allLogs.filter(l=>l.type==="login"&&l.timestamp?.startsWith(todayStr)).length}</div></div>
        <div className="stat-card stat-rose"><div className="label">Unique Users</div><div className="value">{new Set(allLogs.map(l=>l.user)).size}</div></div>
      </div>

      {/* Filters */}
      <div style={{display:"flex",flexWrap:"wrap",gap:10,marginBottom:16,alignItems:"center"}}>
        <div className="search-box" style={{flex:"1 1 180px"}}>
          <Icon name="search" size={16}/><input placeholder="Search logs..." value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <select className="filter-select" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}>
          <option value="All">All Types</option>
          {types.map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        <select className="filter-select" value={userFilter} onChange={e=>setUserFilter(e.target.value)} style={{maxWidth:200}}>
          <option value="All">All Users</option>
          {users.map(u=><option key={u} value={u}>{u}</option>)}
        </select>
        <div style={{display:"flex",alignItems:"center",gap:6,fontSize:13,color:"var(--text-secondary)"}}>
          <span style={{whiteSpace:"nowrap"}}>From:</span>
          <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}
            style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:12,color:"var(--text-primary)",fontFamily:"var(--font-body)"}} />
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6,fontSize:13,color:"var(--text-secondary)"}}>
          <span>To:</span>
          <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)}
            style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:12,color:"var(--text-primary)",fontFamily:"var(--font-body)"}} />
        </div>
        {(dateFrom||dateTo||typeFilter!=="All"||userFilter!=="All"||search) && (
          <button className="btn btn-ghost btn-sm" onClick={()=>{setDateFrom("");setDateTo("");setTypeFilter("All");setUserFilter("All");setSearch("");}}>
            Clear filters
          </button>
        )}
      </div>

      <div style={{marginBottom:8,fontSize:12,color:"var(--text-muted)"}}>Showing {logs.length} of {allLogs.length} events</div>

      <div className="card"><div className="table-wrap"><table>
        <thead><tr>
          <th style={{whiteSpace:"nowrap"}}>Date &amp; Time</th>
          <th>User</th>
          <th>Role</th>
          <th>Type</th>
          <th>Action</th>
          <th>Detail</th>
          <th>IP Address</th>
        </tr></thead>
        <tbody>
          {logs.length===0 ? <tr><td colSpan={7} className="empty-state">No activity found for selected filters</td></tr> :
          logs.map((l,i)=>(
            <tr key={i}>
              <td style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap"}}>
                {l.timestamp ? new Date(l.timestamp).toLocaleString("en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"}) : "—"}
              </td>
              <td style={{fontWeight:500,fontSize:12}}>{l.user||"—"}</td>
              <td style={{fontSize:11,color:"var(--text-secondary)"}}>{l.role||"—"}</td>
              <td><span style={{fontSize:11,fontWeight:600,color:typeColor[l.type]||"var(--text-secondary)",background:"var(--bg-surface)",padding:"2px 7px",borderRadius:4,whiteSpace:"nowrap"}}>{l.type||"—"}</span></td>
              <td style={{fontSize:12,color:"var(--text-primary)",whiteSpace:"nowrap"}}>{l.action||"—"}</td>
              <td style={{fontSize:11,color:"var(--text-secondary)",maxWidth:240,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} title={l.detail||""}>{l.detail||"—"}</td>
              <td style={{fontSize:11,color:"var(--text-muted)",fontFamily:"monospace",whiteSpace:"nowrap"}}>{l.ip||"—"}</td>
            </tr>
          ))}
        </tbody>
      </table></div></div>
    </div>
  );
};

/* ─────────────────────── USER MANAGEMENT ─────────────────────── */
const UsersModule = ({ data, setData, onLog, embedded }) => {
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({});
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetDone, setResetDone] = useState(false);
  const [resetDateFrom, setResetDateFrom] = useState("");
  const [resetDateTo, setResetDateTo] = useState("");
  const [resetItems, setResetItems] = useState({
    enrollments: true, fees: true, transactions: true,
    applications: true, approvalQueue: true, results: true, activityLog: true,
  });

  const inRange = (dateStr) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (resetDateFrom && d < resetDateFrom) return false;
    if (resetDateTo && d > resetDateTo) return false;
    return true;
  };

  const doReset = () => {
    if (resetConfirm !== "RESET") return;
    const hasDateFilter = resetDateFrom || resetDateTo;
    setData(d => {
      const next = { ...d };
      if (resetItems.fees)         next.fees = hasDateFilter ? (d.fees||[]).filter(f => !inRange(f.createdAt||f.dueDate||f.date)) : [];
      if (resetItems.transactions)  next.transactions = hasDateFilter ? (d.transactions||[]).filter(t => !inRange(t.date)) : [];
      if (resetItems.applications)  next.applications = hasDateFilter ? (d.applications||[]).filter(a => !inRange(a.submittedAt||a.createdAt)) : [];
      if (resetItems.approvalQueue) next.approvalQueue = hasDateFilter ? (d.approvalQueue||[]).filter(q => !inRange(q.submittedAt||q.createdAt)) : [];
      if (resetItems.results)       next.results = hasDateFilter ? (d.results||[]).filter(r => !inRange(r.date||r.createdAt)) : [];
      if (resetItems.activityLog)   next.activityLog = hasDateFilter ? (d.activityLog||[]).filter(l => !inRange(l.timestamp)) : [];
      if (resetItems.enrollments)   next.students = (d.students||[]).map(s => ({
        ...s,
        enrollments: hasDateFilter ? (s.enrollments||[]).filter(e => !inRange(e.startDate||e.createdAt)) : [],
        documents: hasDateFilter ? (s.documents||[]).filter(doc => !inRange(doc.uploadedAt||doc.createdAt)) : [],
        photo: hasDateFilter ? s.photo : null,
      }));
      return next;
    });
    const cleared = Object.entries(resetItems).filter(([,v])=>v).map(([k])=>k).join(", ");
    const dateNote = hasDateFilter ? ` (${resetDateFrom||"start"} → ${resetDateTo||"end"})` : " (all dates)";
    if (onLog) onLog("Reset Operational Data", `Cleared: ${cleared}${dateNote}`);
    setResetDone(true);
    setResetConfirm("");
    setTimeout(() => { setModal(null); setResetDone(false); }, 2500);
  };

  const users = data.users || [];
  const pendingUsers = users.filter(u => u.role === "pending");
  const activeUsers  = users.filter(u => u.role !== "pending");

  const openEdit = (u) => {
    setSelected(u);
    setForm({ role: u.role, roles: u.roles || [u.role], agencyId: u.agencyId || "", awardBodyId: u.awardBodyId || "", assignedAgencyIds: u.assignedAgencyIds || [], name: u.name || "", email: u.email || "" });
    setNewPw(""); setPwMsg("");
    setModal("edit");
  };

  const openAdd = () => {
    setSelected(null);
    setForm({ role: "academicStaff", roles: ["academicStaff"], name: "", email: "", agencyId: "", awardBodyId: "" });
    setNewPw(""); setPwMsg("");
    setModal("add");
  };

  const save = async () => {
    if (!form.email?.trim()) { alert("Email is required"); return; }
    let passwordHash = selected?.passwordHash || null;
    let passwordIsDefault = selected?.passwordIsDefault ?? true;

    if (newPw) {
      passwordHash = await hashPassword(newPw);
      passwordIsDefault = false;
    } else if (!passwordHash) {
      // New user with no password — set default
      passwordHash = await hashPassword(DEFAULT_PASSWORD);
      passwordIsDefault = true;
    }

    // roles array: always include primary role; deduplicate
    const rolesArr = Array.from(new Set([form.role, ...(form.roles || [])])).filter(Boolean);
    const assignedIds = form.role === "partnershipStaff" ? (form.assignedAgencyIds || []) : undefined;

    if (modal === "add") {
      const exists = users.find(u => u.email?.toLowerCase() === form.email.toLowerCase());
      if (exists) { alert("A user with this email already exists"); return; }
      const newUser = {
        id: genId("USR"),
        email: form.email.trim().toLowerCase(),
        name: form.name.trim() || form.email.split("@")[0],
        role: form.role,
        roles: rolesArr,
        domain: form.email.split("@")[1],
        agencyId: form.role === "agency" ? form.agencyId : undefined,
        awardBodyId: form.role === "awardBody" ? form.awardBodyId : undefined,
        assignedAgencyIds: assignedIds,
        passwordHash,
        passwordIsDefault,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setData(d => ({ ...d, users: [...(d.users || []), newUser] }));
    } else {
      setData(d => ({
        ...d,
        users: d.users.map(u => u.id === selected.id ? {
          ...u,
          name: form.name || u.name,
          role: form.role,
          roles: rolesArr,
          agencyId: form.role === "agency" ? form.agencyId : undefined,
          awardBodyId: form.role === "awardBody" ? form.awardBodyId : undefined,
          assignedAgencyIds: assignedIds,
          passwordHash,
          passwordIsDefault,
        } : u),
      }));
    }
    if (onLog) onLog(modal==="add"?"Added user":"Edited user role", `${form.email} → role: ${form.role}`);
    setModal(null);
  };

  const remove = (id) => {
    if (confirm("Remove this user? They will lose access immediately."))
      setData(d => ({ ...d, users: d.users.filter(u => u.id !== id) }));
  };

  const resetPassword = async (u) => {
    if (!confirm(`Reset password for ${u.email} to default (${DEFAULT_PASSWORD})?`)) return;
    const defaultHash = await hashPassword(DEFAULT_PASSWORD);
    setData(d => ({
      ...d,
      users: d.users.map(x => x.id === u.id ? { ...x, passwordHash: defaultHash, passwordIsDefault: true } : x),
    }));
    alert("Password reset to default: " + DEFAULT_PASSWORD);
  };

  const quickApprove = (u, role) => {
    setData(d => ({
      ...d,
      users: d.users.map(x => x.id === u.id ? { ...x, role } : x),
    }));
  };

  const RoleSelect = ({ value, onChange }) => (
    <select value={value} onChange={onChange}>
      <option value="pending">Pending (no access)</option>
      <option value="admin">Admin — Super (full access)</option>
      <option value="adminStaff">Admin Staff (operations, no finance/users)</option>
      <option value="academicStaff">Academic Staff</option>
      <option value="admissionStaff">Admission Staff</option>
      <option value="partnershipStaff">Partnership Staff</option>
      <option value="accountantStaff">Accountant Staff</option>
      <option value="agency">Partner / Agency</option>
      <option value="awardBody">Award Body</option>
    </select>
  );

  return (
    <div>
      {!modal && (<>
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          {!embedded && <div><h1>User Management</h1><p>Manage staff accounts and access roles</p></div>}
          <div style={{display:"flex",gap:8}}>
            <button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={15} /> Add User</button>
            <button className="btn" style={{background:"rgba(244,63,94,0.1)",color:"var(--accent-rose)",border:"1px solid rgba(244,63,94,0.3)"}} onClick={()=>{setResetConfirm("");setResetDone(false);setModal("reset");}}>🗑 Reset Data</button>
          </div>
        </div>
      </div>

      {pendingUsers.length > 0 && (
        <div className="card" style={{ marginBottom: 24, borderColor: "rgba(245,158,11,0.3)" }}>
          <div className="card-header" style={{ background: "var(--accent-amber-soft)" }}>
            <h3 style={{ color: "var(--accent-amber)" }}><Icon name="alert" size={18} /> Pending Approval ({pendingUsers.length})</h3>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Requested</th><th>Actions</th></tr></thead>
              <tbody>
                {pendingUsers.map(u => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.requestedAt || "—"}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button className="btn btn-sm btn-primary" onClick={() => quickApprove(u, "admin")}>Admin</button>
                        <button className="btn btn-sm btn-ghost" onClick={() => openEdit(u)}>Set Role</button>
                        <button className="btn btn-sm" style={{ background: "var(--accent-rose-soft)", color: "var(--accent-rose)" }} onClick={() => remove(u.id)}>Deny</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total Users</div><div className="value">{users.length}</div></div>
        <div className="stat-card stat-amber"><div className="label">Pending</div><div className="value">{pendingUsers.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Admins</div><div className="value">{users.filter(u => u.role === "admin").length}</div></div>
        <div className="stat-card stat-violet"><div className="label">Staff</div><div className="value">{users.filter(u => !["admin","pending"].includes(u.role)).length}</div></div>
      </div>

      <div className="card">
        <div className="card-header"><h3>All Users</h3></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Password</th><th>Actions</th></tr></thead>
            <tbody>
              {users.length === 0 ? <tr><td colSpan={5} className="empty-state">No users yet</td></tr> :
              users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 500 }}>{u.name || "—"}</td>
                  <td style={{ fontSize: 12 }}>{u.email}</td>
                  <td><Badge type={u.role === "admin" ? "active" : u.role === "pending" ? "pending" : "partial"}>{u.role}</Badge></td>
                  <td>
                    {u.passwordHash
                      ? <span style={{ fontSize: 11, color: u.passwordIsDefault ? "#D97706" : "#10B981", fontWeight: 600 }}>
                          {u.passwordIsDefault ? "Default" : "Custom"}
                        </span>
                      : <span style={{ fontSize: 11, color: "#94A3B8" }}>Not set</span>
                    }
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button className="btn-icon" title="Edit" onClick={() => openEdit(u)}><Icon name="edit" size={14} /></button>
                      <button className="btn-icon" title="Reset password" onClick={() => resetPassword(u)} style={{ color: "var(--accent-amber)" }}><Icon name="key" size={14} /></button>
                      <button className="btn-icon" title="Remove" onClick={() => remove(u.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      </>)}
      {modal === "reset" && (
        <PagePanel title="Reset Operational Data" onClose={()=>setModal(null)}>
          <div style={{maxWidth:560}}>
            {/* Warning */}
            <div style={{background:"rgba(244,63,94,0.07)",border:"1px solid rgba(244,63,94,0.25)",borderRadius:12,padding:"14px 18px",marginBottom:20}}>
              <div style={{fontSize:14,fontWeight:700,color:"var(--accent-rose)"}}>⚠️ This action cannot be undone — deleted data cannot be recovered</div>
            </div>

            {/* Date Range Filter */}
            <div style={{background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:10,padding:"16px 18px",marginBottom:20}}>
              <div style={{fontSize:13,fontWeight:700,color:"var(--text-primary)",marginBottom:12}}>📅 Date Range Filter <span style={{fontSize:11,fontWeight:400,color:"var(--text-muted)"}}>— leave blank to delete ALL dates</span></div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div className="form-group" style={{margin:0}}>
                  <label style={{fontSize:12}}>From Date</label>
                  <input type="date" value={resetDateFrom} onChange={e=>setResetDateFrom(e.target.value)} style={{fontSize:13}}/>
                </div>
                <div className="form-group" style={{margin:0}}>
                  <label style={{fontSize:12}}>To Date</label>
                  <input type="date" value={resetDateTo} onChange={e=>setResetDateTo(e.target.value)} style={{fontSize:13}}/>
                </div>
              </div>
              {(resetDateFrom||resetDateTo)&&(
                <div style={{marginTop:10,fontSize:12,color:"var(--accent-amber)",fontWeight:600}}>
                  🎯 Only records dated {resetDateFrom||"(any)"} → {resetDateTo||"(any)"} will be deleted
                </div>
              )}
            </div>

            {/* Checkboxes */}
            <div style={{background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:10,padding:"16px 18px",marginBottom:20}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <div style={{fontSize:13,fontWeight:700,color:"var(--text-primary)"}}>🗂 Select Data to Delete</div>
                <div style={{display:"flex",gap:8}}>
                  <button className="btn btn-sm btn-ghost" style={{fontSize:11}} onClick={()=>setResetItems({enrollments:true,fees:true,transactions:true,applications:true,approvalQueue:true,results:true,activityLog:true})}>Select All</button>
                  <button className="btn btn-sm btn-ghost" style={{fontSize:11}} onClick={()=>setResetItems({enrollments:false,fees:false,transactions:false,applications:false,approvalQueue:false,results:false,activityLog:false})}>Clear All</button>
                </div>
              </div>
              {[
                {key:"enrollments",label:"Student Enrollments & Documents",desc:"Enrollment records, uploaded docs, photos"},
                {key:"fees",label:"Fee Records",desc:"All tuition and fee entries"},
                {key:"transactions",label:"Finance Transactions",desc:"Income/expense ledger entries"},
                {key:"applications",label:"Applications",desc:"Student application submissions"},
                {key:"approvalQueue",label:"Approval Queue",desc:"Pending/processed partner submissions"},
                {key:"results",label:"Student Results / Grades",desc:"Moodle sync and manually entered grades"},
                {key:"activityLog",label:"Activity Log",desc:"Login and data change history"},
              ].map(({key,label,desc})=>(
                <label key={key} style={{display:"flex",alignItems:"flex-start",gap:10,padding:"8px 0",borderBottom:"1px solid var(--border)",cursor:"pointer"}}>
                  <input type="checkbox" checked={resetItems[key]} onChange={e=>setResetItems(r=>({...r,[key]:e.target.checked}))} style={{marginTop:2,accentColor:"var(--accent-rose)",width:16,height:16,flexShrink:0}}/>
                  <div>
                    <div style={{fontSize:13,fontWeight:600,color:resetItems[key]?"var(--accent-rose)":"var(--text-muted)"}}>{label}</div>
                    <div style={{fontSize:11,color:"var(--text-muted)"}}>{desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {/* KEPT section */}
            <div style={{background:"rgba(16,185,129,0.07)",border:"1px solid rgba(16,185,129,0.25)",borderRadius:10,padding:"12px 16px",marginBottom:20}}>
              <div style={{fontSize:12,fontWeight:600,color:"#10B981",marginBottom:4}}>✅ Always KEPT (cannot be deleted here):</div>
              <div style={{fontSize:12,color:"var(--text-secondary)"}}>Students (names/profiles) · Programs · Award Bodies · Frameworks · Users & Roles · Partners</div>
            </div>

            {/* Summary */}
            {Object.values(resetItems).some(Boolean) && (
              <div style={{background:"rgba(244,63,94,0.06)",borderRadius:8,padding:"10px 14px",marginBottom:16,fontSize:12,color:"var(--accent-rose)"}}>
                Will delete: <strong>{Object.entries(resetItems).filter(([,v])=>v).map(([k])=>({enrollments:"Enrollments",fees:"Fees",transactions:"Transactions",applications:"Applications",approvalQueue:"Approval Queue",results:"Results",activityLog:"Activity Log"})[k]).join(" · ")}</strong>
                {(resetDateFrom||resetDateTo)&&<span style={{color:"var(--accent-amber)"}}> · Date: {resetDateFrom||"start"} → {resetDateTo||"today"}</span>}
              </div>
            )}

            {!resetDone ? (
              <div className="form-group">
                <label style={{fontWeight:600,color:"var(--text-primary)"}}>Type <span style={{fontFamily:"monospace",background:"var(--bg-surface)",padding:"2px 8px",borderRadius:4,color:"var(--accent-rose)"}}>RESET</span> to confirm</label>
                <input
                  value={resetConfirm}
                  onChange={e=>setResetConfirm(e.target.value)}
                  placeholder="Type RESET here..."
                  style={{fontFamily:"monospace",fontSize:15,letterSpacing:2}}
                  autoFocus
                />
                <button
                  className="btn"
                  style={{marginTop:12,width:"100%",padding:"12px",background:(resetConfirm==="RESET"&&Object.values(resetItems).some(Boolean))?"var(--accent-rose)":"var(--bg-surface)",color:(resetConfirm==="RESET"&&Object.values(resetItems).some(Boolean))?"#fff":"var(--text-muted)",border:"none",fontSize:14,fontWeight:600,borderRadius:8,cursor:(resetConfirm==="RESET"&&Object.values(resetItems).some(Boolean))?"pointer":"default",transition:"all 0.2s"}}
                  onClick={doReset}
                  disabled={resetConfirm !== "RESET" || !Object.values(resetItems).some(Boolean)}
                >
                  🗑 Permanently Delete Selected Data
                </button>
              </div>
            ) : (
              <div style={{textAlign:"center",padding:"24px 0"}}>
                <div style={{fontSize:40,marginBottom:12}}>✅</div>
                <div style={{fontSize:16,fontWeight:700,color:"#10B981"}}>Reset Complete</div>
                <div style={{fontSize:13,color:"var(--text-secondary)",marginTop:6}}>All operational data has been cleared. System is ready for live use.</div>
              </div>
            )}
          </div>
        </PagePanel>
      )}
      {(modal === "edit" || modal === "add") && (
        <PagePanel
          title={modal === "add" ? "Add New User" : `Edit User — ${selected?.name || selected?.email}`}
          onClose={() => setModal(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}
        >
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. John Smith" />
            </div>
            <div className="form-group">
              <label>Email Address</label>
              <input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="user@advex.ac.th" disabled={modal === "edit"} />
            </div>
            <div className="form-group full">
              <label>Primary Role</label>
              <RoleSelect value={form.role} onChange={e => {
                const r = e.target.value;
                setForm(f => ({ ...f, role: r, roles: Array.from(new Set([r, ...(f.roles||[])]).values()) }));
              }} />
            </div>
            {!(["agency","awardBody","pending","admin"].includes(form.role)) && (
              <div className="form-group full">
                <label style={{display:"block",marginBottom:6}}>Additional Roles <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(1 user can hold multiple roles)</span></label>
                <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                  {["academicStaff","admissionStaff","partnershipStaff","accountantStaff","adminStaff"].filter(r=>r!==form.role).map(r=>{
                    const labels = {academicStaff:"Academic Staff",admissionStaff:"Admission Staff",partnershipStaff:"Partnership Staff",accountantStaff:"Accountant Staff",adminStaff:"Admin Staff"};
                    const checked = (form.roles||[]).includes(r);
                    return (
                      <label key={r} style={{display:"flex",alignItems:"center",gap:6,fontSize:13,padding:"5px 10px",border:`1px solid ${checked?"#3B82F6":"var(--border)"}`,borderRadius:6,cursor:"pointer",background:checked?"rgba(59,130,246,0.08)":"transparent",color:checked?"#1E40AF":"var(--text-secondary)",userSelect:"none"}}>
                        <input type="checkbox" checked={checked} style={{accentColor:"#3B82F6"}} onChange={e=>{
                          const cur = form.roles||[];
                          setForm(f=>({...f, roles: e.target.checked ? Array.from(new Set([...cur,r])) : cur.filter(x=>x!==r)}));
                        }} />
                        {labels[r]}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            {form.role === "agency" && (
              <div className="form-group full">
                <label>Link to Agency</label>
                <select value={form.agencyId} onChange={e => setForm(f => ({ ...f, agencyId: e.target.value }))}>
                  <option value="">Select partner...</option>
                  {data.agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}
            {form.role === "partnershipStaff" && (
              <div className="form-group full">
                <label style={{display:"block",marginBottom:6}}>Assigned Partners <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>(leave empty = access to all partners)</span></label>
                <div style={{display:"flex",flexDirection:"column",gap:6,padding:"10px 12px",border:"1px solid var(--border)",borderRadius:7,maxHeight:180,overflowY:"auto"}}>
                  {data.agencies.map(a => {
                    const checked = (form.assignedAgencyIds||[]).includes(a.id);
                    const isSubPartner = !!a.parentId;
                    const parentName = isSubPartner ? data.agencies.find(p=>p.id===a.parentId)?.name : null;
                    return (
                      <label key={a.id} style={{display:"flex",alignItems:"center",gap:8,fontSize:13,cursor:"pointer",paddingLeft:isSubPartner?16:0}}>
                        <input type="checkbox" checked={checked} style={{accentColor:"#3B82F6"}} onChange={e=>{
                          const cur = form.assignedAgencyIds||[];
                          setForm(f=>({...f, assignedAgencyIds: e.target.checked ? [...cur,a.id] : cur.filter(x=>x!==a.id)}));
                        }}/>
                        <span style={{color:checked?"var(--text-primary)":"var(--text-secondary)"}}>{isSubPartner?"↳ ":""}{a.name}{parentName?<span style={{fontSize:11,color:"var(--text-muted)",marginLeft:4}}>({parentName})</span>:null}</span>
                      </label>
                    );
                  })}
                  {data.agencies.length===0 && <span style={{fontSize:12,color:"var(--text-muted)"}}>No partners yet</span>}
                </div>
                {(form.assignedAgencyIds||[]).length===0 && (
                  <div style={{fontSize:11,color:"var(--accent-amber)",marginTop:4}}>⚠ No partners assigned — this staff will see ALL partners</div>
                )}
              </div>
            )}
            {form.role === "awardBody" && (
              <div className="form-group full">
                <label>Link to Award Body</label>
                <select value={form.awardBodyId} onChange={e => setForm(f => ({ ...f, awardBodyId: e.target.value }))}>
                  <option value="">Select award body...</option>
                  {data.awardBodies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}
            <div className="form-group full">
              <label>{modal === "add" ? "Password (leave blank to use default: Advex@d204)" : "New Password (leave blank to keep current)"}</label>
              <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder={modal === "add" ? "Default: Advex@d204" : "Leave blank to keep current password"} />
            </div>
          </div>
          {modal === "edit" && selected?.passwordIsDefault && (
            <div style={{ padding: "8px 12px", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, fontSize: 12, color: "#92400E", marginTop: 8 }}>
              This user is still using the default password. They should change it after login.
            </div>
          )}
        </PagePanel>
      )}
    </div>
  );
};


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
const PREDEFINED_DOCS = [
  { group: "Personal Document", items: [
    { id: "doc_photo_portrait",   label: "Photo portrait",                      required: false, hint: "Recent passport-style photo" },
    { id: "doc_id_card",          label: "ID Card",                              required: false, hint: "National ID or equivalent" },
    { id: "doc_passport",         label: "Passport Biometric Page",              required: false, hint: "Clear scan of passport photo page" },
    { id: "doc_cv",               label: "Curriculum Vitae (CV)",               required: false, hint: "Current CV with education & work history" },
    { id: "doc_other_personal",   label: "Other Document (Name Change Cert, etc)", required: false, hint: "Any other personal document required" },
  ]},
  { group: "Education Background", items: [
    { id: "doc_highest_education",label: "Highest Education Certificate/Transcript", required: false, hint: "Your highest qualification (certificate, diploma, or transcript)" },
    { id: "doc_bach_scroll",      label: "Bachelor Degree Scroll/Certificate",  required: false, hint: "" },
    { id: "doc_bach_transcript",  label: "Bachelor Degree Transcript",           required: false, hint: "" },
    { id: "doc_master_scroll",    label: "Master Degree Scroll/Certificate",    required: false, hint: "" },
    { id: "doc_master_transcript",label: "Master Degree Transcript",             required: false, hint: "" },
    { id: "doc_doctoral_scroll",  label: "Doctoral Degree Scroll/Certificate",  required: false, hint: "" },
    { id: "doc_doctoral_transcript",label: "Doctoral Degree Transcript",         required: false, hint: "" },
  ]},
  { group: "Proof of English Competency (Choose 1)", items: [
    { id: "doc_eng_moi",          label: "Medium of Instruction Certificate/Letter", required: false, hint: "Issued by previous institution" },
    { id: "doc_eng_test",         label: "English Test (CEFR, IELTS, TOEFL, Duolingo, etc.)", required: false, hint: "Score report / certificate" },
    { id: "doc_eng_course",       label: "I will take English course/test provided by institute", required: false, hint: "Select if you plan to do English test at ADVEX" },
    { id: "doc_eng_other",        label: "Other(s)",                             required: false, hint: "Any other proof of English competency" },
  ]},
  { group: "Others", items: [
    { id: "doc_work_experience",  label: "Work Experience Letter / Certificate", required: false, hint: "From current or previous employer" },
    { id: "doc_recommendation",   label: "Recommendation / Reference Letter",   required: false, hint: "From employer or academic referee" },
    { id: "doc_other_misc",       label: "Other Supporting Document",            required: false, hint: "Any other relevant document" },
  ]},
];

/* ─────────────────────── APPLICATIONS MODULE (ADMIN) ─────────────────────── */
const STRIPE_HK_PK = localStorage.getItem("stripePk") || "";
const STRIPE_TH_PK = "pk_live_51OGzYtE9jVF3WdmlpJSPdinHa6yZBM4Dj4hwiBDHRRXsou6SZXNqTsOXXivzsSVKyi9eUvc1dRPQnW0FRg4zgOlU00xKDlM2n1";
const STRIPE_PUBLISHABLE_KEY = STRIPE_HK_PK; // legacy alias
const NETLIFY_SITE_ID = "46e9825c-e859-401c-abaa-a4cc17fde997";
const NETLIFY_API_TOKEN = ""; // Set via Netlify env vars only

const ApplicationsModule = ({ data, setData, onEmail, embedded }) => {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [step, setStep] = useState(1); // 1=review, 2=payment, 3=evidence
  const [fetching, setFetching] = useState(false);
  const [lastFetched, setLastFetched] = useState(null);

  // Step 1 state
  const [docChecklist, setDocChecklist] = useState({});
  const [reviewDecision, setReviewDecision] = useState("");
  const [reviewComment, setReviewComment] = useState("");

  // Step 2 state
  const [feePlan, setFeePlan] = useState({ applicationFee: "", installments: [{ id: genId("INS"), amount: "", dueDate: "", note: "" }] });
  const addInstallment = () => setFeePlan(f => ({ ...f, installments: [...f.installments, { id: genId("INS"), amount: "", dueDate: "", note: "" }] }));
  const removeInstallment = (i) => setFeePlan(f => ({ ...f, installments: f.installments.filter((_,j) => j !== i) }));
  const updateInstallment = (i, field, val) => setFeePlan(f => ({ ...f, installments: f.installments.map((ins,j) => j===i ? {...ins,[field]:val} : ins) }));

  const apps = (data.applications || []);
  const filtered = apps.filter(a => {
    const q = search.toLowerCase();
    const mQ = !q || `${a.firstName} ${a.lastName} ${a.email} ${a.programName}`.toLowerCase().includes(q);
    const mS = filter === "all" || a.status === filter;
    return mQ && mS;
  });

  // Status config
  const STATUS_CONFIG = {
    new:               { label: "New",               badge: "pending",  color: "#F59E0B" },
    reviewing:         { label: "Reviewing",          badge: "partial",  color: "#8B5CF6" },
    accepted:          { label: "Accepted",           badge: "active",   color: "#10B981" },
    accepted_condition:{ label: "Accepted (Cond.)",   badge: "partial",  color: "#3B82F6" },
    under_review:      { label: "Under Review",       badge: "pending",  color: "#F59E0B" },
    rejected:          { label: "Rejected",           badge: "inactive", color: "#EF4444" },
    payment_scheduled: { label: "Payment Scheduled",  badge: "partial",  color: "#06B6D4" },
    converted:         { label: "Converted",          badge: "active",   color: "#10B981" },
  };

  const counts = {
    total: apps.length,
    new: apps.filter(a => a.status === "new").length,
    pending_review: apps.filter(a => ["reviewing","under_review"].includes(a.status)).length,
    accepted: apps.filter(a => ["accepted","accepted_condition","payment_scheduled"].includes(a.status)).length,
    converted: apps.filter(a => a.status === "converted").length,
  };

  // Open modal helpers
  const openApp = (app) => {
    setSelected(app);
    setStep(1);
    setDocChecklist(app.docChecklist || {});
    setReviewDecision(app.reviewDecision || "");
    setReviewComment(app.reviewComment || "");
    setFeePlan(app.feePlan || { applicationFee: "", installments: [{ id: genId("INS"), amount: "", dueDate: "", note: "" }] });
    setModal("app");
    if (app.status === "new") {
      setData(d => ({ ...d, applications: (d.applications||[]).map(a => a.id === app.id ? { ...a, status: "reviewing" } : a) }));
    }
  };

  const saveStep1 = () => {
    if (!reviewDecision) { alert("Please select a decision before saving."); return; }
    const statusMap = { accepted: "accepted", accepted_condition: "accepted_condition", under_review: "under_review", rejected: "rejected" };
    const newStatus = statusMap[reviewDecision] || "reviewing";
    setData(d => ({ ...d, applications: (d.applications||[]).map(a =>
      a.id === selected.id ? { ...a, status: newStatus, reviewDecision, reviewComment, docChecklist, reviewedAt: new Date().toISOString().slice(0,10) } : a
    )}));
    setSelected(s => ({ ...s, status: newStatus, reviewDecision, reviewComment, docChecklist }));
    if (onEmail && (reviewDecision === "rejected" || reviewDecision === "accepted" || reviewDecision === "accepted_condition")) {
      onEmail("status_changed", { ...selected, status: newStatus }, { reviewComment });
    }
    if (reviewDecision !== "rejected") setStep(2);
  };

  const saveStep2 = () => {
    const hasInstallments = feePlan.installments.some(i => Number(i.amount) > 0);
    const hasFees = Number(feePlan.applicationFee) > 0 || hasInstallments;
    if (!hasFees) { alert("Please enter at least one fee amount."); return; }
    setData(d => ({ ...d, applications: (d.applications||[]).map(a =>
      a.id === selected.id ? { ...a, feePlan, status: "payment_scheduled" } : a
    )}));
    setSelected(s => ({ ...s, feePlan, status: "payment_scheduled" }));
    setStep(3);
  };

  const uploadEvidence = (instId, file) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const updatedFeePlan = {
        ...selected.feePlan,
        installments: (selected.feePlan?.installments||[]).map(i =>
          i.id === instId ? { ...i, evidenceFile: file.name, evidenceData: ev.target.result, evidenceUploadedAt: new Date().toISOString() } : i
        ),
      };
      setData(d => ({ ...d, applications: (d.applications||[]).map(a =>
        a.id === selected.id ? { ...a, feePlan: updatedFeePlan } : a
      )}));
      setSelected(s => ({ ...s, feePlan: updatedFeePlan }));
      setFeePlan(updatedFeePlan);
    };
    reader.readAsDataURL(file);
  };

  const convertToStudent = () => {
    const app = selected;
    const prog = data.programs.find(p => p.id === app.programId || p.name === app.programName) || data.programs[0];
    const agency = app.agencyName ? data.agencies.find(a => a.name.toLowerCase().includes(app.agencyName.toLowerCase())) : null;
    const studentId = genId("STU");
    const enrollId = genId("ENR");
    const now = new Date().toISOString().slice(0,10);
    const fp = app.feePlan || feePlan;
    const progName = prog?.name || "Program";

    const newStudent = {
      id: studentId,
      firstName: app.firstName, lastName: app.lastName,
      email: app.email, phone: app.phone || "",
      dob: app.dob || "", gender: app.gender || "",
      nationality: app.nationality || "", passportNumber: app.passport || "",
      address: app.address || "",
      enrollments: [{ id: enrollId, programId: prog?.id || "", intake: app.intake || "", status: "Active", enrollDate: now }],
      programId: prog?.id || "", intake: app.intake || "",
      status: "Active", agencyId: agency?.id || "",
      enrollDate: now, photo: null, documents: [],
      applicationRef: app.ref || app.id,
    };

    const newFees = [];
    if (Number(fp.applicationFee) > 0) {
      newFees.push({ id: genId("FEE"), studentId, enrollmentId: enrollId, programId: prog?.id||"", description: `Application Fee — ${progName}`, amount: Number(fp.applicationFee), paid: 0, dueDate: now, paidDate: null, status: "Pending", method: null, receipt: null });
    }
    (fp.installments||[]).forEach((inst,i) => {
      if (!Number(inst.amount)) return;
      const hasPaid = !!inst.evidenceFile;
      newFees.push({ id: genId("FEE"), studentId, enrollmentId: enrollId, programId: prog?.id||"", description: `Installment ${i+1} — ${progName}`, amount: Number(inst.amount), paid: hasPaid ? Number(inst.amount) : 0, dueDate: inst.dueDate||"", paidDate: hasPaid ? now : null, status: hasPaid ? "Paid" : "Pending", method: hasPaid ? "Evidence" : null, receipt: inst.evidenceFile || null });
    });

    setData(d => ({
      ...d,
      students: [...(d.students||[]), newStudent],
      fees: [...(d.fees||[]), ...newFees],
      applications: (d.applications||[]).map(a => a.id === app.id ? { ...a, status: "converted", convertedStudentId: newStudent.id } : a),
    }));
    setModal(null);
    alert(`✓ Student created: ${newStudent.firstName} ${newStudent.lastName} (${newStudent.id}) · ${newFees.length} fee record(s) added`);
    if (onEmail) onEmail("status_changed", { ...app, status: "converted" }, {});
  };

  const deleteApp = (id) => {
    if (confirm("Delete this application permanently?")) {
      setData(d => ({ ...d, applications: (d.applications||[]).filter(a => a.id !== id) }));
      setModal(null);
    }
  };

  // Fetch from Netlify Forms
  const fetchFromNetlify = async () => {
    setFetching(true);
    try {
      const formsRes = await fetch(`https://api.netlify.com/api/v1/sites/${NETLIFY_SITE_ID}/forms`, { headers: { Authorization: `Bearer ${NETLIFY_API_TOKEN}` } });
      if (!formsRes.ok) throw new Error("Cannot reach Netlify API");
      const forms = await formsRes.json();
      const appForm = forms.find(f => f.name === "student-application");
      if (!appForm) { alert("No form submissions found yet."); setFetching(false); return; }
      const subsRes = await fetch(`https://api.netlify.com/api/v1/forms/${appForm.id}/submissions?per_page=100`, { headers: { Authorization: `Bearer ${NETLIFY_API_TOKEN}` } });
      if (!subsRes.ok) throw new Error("Cannot fetch submissions");
      const submissions = await subsRes.json();
      const existingRefs = new Set(apps.map(a => a.ref));
      const newApps = [];
      for (const sub of submissions) {
        const d = sub.data || {};
        const ref = d.ref || sub.id;
        if (existingRefs.has(ref)) continue;
        newApps.push({ id: ref, ref, status: "new", submittedAt: sub.created_at || new Date().toISOString(), firstName: d.firstName||"", lastName: d.lastName||"", email: d.email||"", phone: d.phone||"", dob: d.dob||"", gender: d.gender||"", nationality: d.nationality||"", passport: d.passport||"", address: d.address||"", programId: d.programId||"", programName: d.programName||"", awardBodyId: d.awardBodyId||"", awardBodyName: d.awardBodyName||"", intake: d.intake||"", agencyName: d.agencyName||"", howHeard: d.howHeard||"", docCount: d.docCount||"0", docs: {} });
      }
      if (newApps.length > 0) {
        setData(d => ({ ...d, applications: [...newApps, ...(d.applications||[])] }));
        setLastFetched(new Date());
        alert(`✓ Imported ${newApps.length} new application(s)`);
        if (onEmail) newApps.forEach(app => onEmail("new_application", app));
      } else { setLastFetched(new Date()); alert("No new applications. All synced."); }
    } catch (e) { alert("Error: " + e.message); }
    setFetching(false);
  };

  // PDF helpers
  const printAcceptanceLetter = (app) => {
    const ab = data.awardBodies?.find(a => a.id === app.awardBodyId);
    const unticked = Object.entries(app.docChecklist||{}).filter(([,v])=>!v).map(([k])=>k);
    const reqDocs = ab?.requiredDocs || [];
    const missingDocs = reqDocs.filter(d => unticked.includes(d.id) || !app.docChecklist?.[d.id]);
    const decisionText = { accepted: "Unconditionally Accepted", accepted_condition: "Accepted with Conditions", under_review: "Under Review — Conditional Offer" }[app.reviewDecision] || "Decision Pending";
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Acceptance Letter</title><style>
      body{font-family:Arial,sans-serif;margin:40px;color:#1E293B;font-size:13px}
      h1{color:#1E3A5F;font-size:20px;margin-bottom:4px}
      .logo{font-weight:900;font-size:22px;color:#1E3A5F;margin-bottom:20px}
      .section{margin:18px 0}
      .label{font-weight:700;font-size:11px;text-transform:uppercase;color:#64748B;letter-spacing:0.5px}
      .decision{padding:10px 16px;border-radius:6px;background:#EFF6FF;border:1px solid #BFDBFE;font-weight:700;font-size:15px;color:#1E40AF;margin:12px 0}
      .doc-missing{padding:6px 10px;margin:4px 0;background:#FEF9C3;border-left:3px solid #F59E0B;font-size:12px}
      .comment{background:#F8FAFC;border:1px solid #E2E8F0;padding:10px;border-radius:6px;font-size:12px;color:#475569}
      .footer{margin-top:40px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8}
      @media print{button{display:none}}
    </style></head><body>
      <div class="logo">ADVEX Management School</div>
      <h1>Application Decision Letter</h1>
      <p>Date: ${new Date().toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric"})}</p>
      <div class="section">
        <div class="label">Applicant</div>
        <p style="font-size:15px;font-weight:600;margin:4px 0">${app.firstName} ${app.lastName}</p>
        <p style="margin:2px 0">${app.email} ${app.phone ? "· " + app.phone : ""}</p>
      </div>
      <div class="section">
        <div class="label">Program Applied</div>
        <p style="font-weight:600;margin:4px 0">${app.programName || "—"}</p>
        <p style="margin:2px 0">Award Body: ${app.awardBodyName || "—"} · Intake: ${app.intake || "—"}</p>
      </div>
      <div class="section">
        <div class="label">Admission Decision</div>
        <div class="decision">${decisionText}</div>
        ${app.reviewComment ? `<div class="comment"><strong>Notes / Conditions:</strong><br>${app.reviewComment}</div>` : ""}
      </div>
      ${missingDocs.length > 0 ? `
      <div class="section">
        <div class="label">Required Documents (Outstanding)</div>
        <p style="font-size:12px;color:#64748B;margin-bottom:8px">Please send the following documents to <strong>admission@advex.ac.th</strong>:</p>
        ${missingDocs.map(d=>`<div class="doc-missing">⚠ ${d.label}${d.hint?" — "+d.hint:""}</div>`).join("")}
      </div>` : `<div class="section"><p style="color:#10B981;font-weight:600">✓ All required documents received.</p></div>`}
      <div class="footer">
        <p>Ref: ${app.ref||app.id} · ADVEX Management School · www.advex.ac.th · admission@advex.ac.th</p>
        <p>This letter is computer-generated and does not require a signature.</p>
      </div>
      <br><button onclick="window.print()">🖨 Print / Save PDF</button>
    </body></html>`;
    const w = window.open("","_blank"); w.document.write(html); w.document.close();
  };

  const printPaymentSchedule = (app) => {
    const fp = app.feePlan || feePlan;
    const total = Number(fp.applicationFee||0) + (fp.installments||[]).reduce((s,i)=>s+Number(i.amount||0),0);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payment Schedule</title><style>
      body{font-family:Arial,sans-serif;margin:40px;color:#1E293B;font-size:13px}
      h1{color:#1E3A5F;font-size:20px;margin-bottom:4px}
      .logo{font-weight:900;font-size:22px;color:#1E3A5F;margin-bottom:20px}
      table{width:100%;border-collapse:collapse;margin:16px 0}
      th{background:#F1F5F9;padding:8px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#64748B;border-bottom:2px solid #E2E8F0}
      td{padding:10px 12px;border-bottom:1px solid #F1F5F9;font-size:13px}
      .total-row td{font-weight:700;font-size:14px;border-top:2px solid #E2E8F0;background:#F8FAFC}
      .footer{margin-top:40px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8}
      @media print{button{display:none}}
    </style></head><body>
      <div class="logo">ADVEX Management School</div>
      <h1>Payment Schedule</h1>
      <p>Date: ${new Date().toLocaleDateString("en-GB", {day:"numeric",month:"long",year:"numeric"})}</p>
      <p><strong>${app.firstName} ${app.lastName}</strong> · ${app.programName||"—"} · Intake: ${app.intake||"—"}</p>
      <table>
        <thead><tr><th>#</th><th>Description</th><th>Due Date</th><th>Note</th><th style="text-align:right">Amount (THB)</th></tr></thead>
        <tbody>
          ${Number(fp.applicationFee||0) > 0 ? `<tr><td>—</td><td>Application Fee</td><td>Due immediately</td><td></td><td style="text-align:right;font-weight:600">฿${Number(fp.applicationFee).toLocaleString()}</td></tr>` : ""}
          ${(fp.installments||[]).filter(i=>Number(i.amount)).map((i,idx)=>`<tr><td>${idx+1}</td><td>Installment ${idx+1}</td><td>${i.dueDate||"—"}</td><td>${i.note||""}</td><td style="text-align:right;font-weight:600">฿${Number(i.amount).toLocaleString()}</td></tr>`).join("")}
          <tr class="total-row"><td colspan="4">Total</td><td style="text-align:right">฿${total.toLocaleString()}</td></tr>
        </tbody>
      </table>
      <p style="font-size:11px;color:#64748B">Please make payment by the due dates above. Upload payment evidence via your admission portal or send to <strong>admission@advex.ac.th</strong>.</p>
      <div class="footer"><p>Ref: ${app.ref||app.id} · ADVEX Management School · admission@advex.ac.th</p></div>
      <br><button onclick="window.print()">🖨 Print / Save PDF</button>
    </body></html>`;
    const w = window.open("","_blank"); w.document.write(html); w.document.close();
  };

  // Step badge colors
  const stepDone = (s) => ({ background:"#10B981",color:"#fff",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0 });
  const stepActive = (s) => ({ background:"#3B82F6",color:"#fff",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0 });
  const stepIdle = (s) => ({ background:"#E2E8F0",color:"#94A3B8",borderRadius:"50%",width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,flexShrink:0 });

  return (
    <div>
      <div className="page-header">
        <div style={{ display:"flex",alignItems:"flex-start",justifyContent:"space-between",flexWrap:"wrap",gap:12 }}>
          <div><h1>Student Applications</h1><p>Review applications via 3-step workflow</p></div>
          <div style={{ display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
            <div style={{ fontSize:12,color:"var(--text-muted)",background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:8,padding:"8px 12px" }}>
              Form URL: <strong style={{ color:"var(--accent-blue)" }}>sms.advex.ac.th</strong> → Apply for Admission
            </div>
            <button className="btn btn-primary" onClick={fetchFromNetlify} disabled={fetching} style={{ display:"flex",alignItems:"center",gap:6 }}>
              <Icon name="sync" size={15}/>{fetching ? "Syncing..." : "Sync from Netlify"}
            </button>
          </div>
        </div>
        {lastFetched && <div style={{ fontSize:11,color:"var(--text-muted)",marginTop:6 }}>Last synced: {lastFetched.toLocaleTimeString()}</div>}
      </div>

      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">Total</div><div className="value">{counts.total}</div></div>
        <div className="stat-card stat-amber"><div className="label">New</div><div className="value">{counts.new}</div></div>
        <div className="stat-card stat-violet"><div className="label">Reviewing</div><div className="value">{counts.pending_review}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Converted</div><div className="value">{counts.converted}</div></div>
      </div>

      {apps.length === 0 && (
        <div style={{ background:"var(--bg-card)",border:"1px solid var(--border)",borderRadius:12,padding:"48px 32px",textAlign:"center" }}>
          <div style={{ fontSize:40,marginBottom:12 }}>📋</div>
          <div style={{ fontSize:16,fontWeight:600,color:"var(--text-primary)",marginBottom:8 }}>No applications yet</div>
          <button className="btn btn-primary" onClick={fetchFromNetlify} disabled={fetching}><Icon name="sync" size={15}/> Sync from Netlify Forms</button>
        </div>
      )}

      {apps.length > 0 && (
        <div className="card">
          <div className="card-header"><h3>Applications</h3></div>
          <div className="card-body" style={{ paddingBottom:0 }}>
            <div className="toolbar">
              <div className="search-box"><Icon name="search" size={16}/><input placeholder="Search name or email…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
              <select className="filter-select" value={filter} onChange={e=>setFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="reviewing">Reviewing</option>
                <option value="under_review">Under Review</option>
                <option value="accepted">Accepted</option>
                <option value="accepted_condition">Accepted (Condition)</option>
                <option value="payment_scheduled">Payment Scheduled</option>
                <option value="rejected">Rejected</option>
                <option value="converted">Converted</option>
              </select>
            </div>
          </div>
          {!modal && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Applicant</th><th>Program</th><th>Intake</th><th>Submitted</th><th>Step</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="empty-state">No applications match your filter</td></tr>
                ) : filtered.map(app => {
                  const sc = STATUS_CONFIG[app.status] || STATUS_CONFIG.new;
                  const appStep = ["new","reviewing","under_review"].includes(app.status) ? 1 : ["accepted","accepted_condition","rejected"].includes(app.status) ? 2 : app.status === "payment_scheduled" ? 3 : app.status === "converted" ? "✓" : 1;
                  const hasEvidence = (app.feePlan?.installments||[]).some(i=>i.evidenceFile);
                  return (
                    <tr key={app.id}>
                      <td>
                        <div style={{ fontWeight:600,color:"var(--text-primary)" }}>{app.firstName} {app.lastName}</div>
                        <div style={{ fontSize:11,color:"var(--text-muted)" }}>{app.email}</div>
                      </td>
                      <td style={{ fontSize:12 }}>{app.programName||"—"}</td>
                      <td><span style={{ background:"var(--accent-blue-soft)",color:"var(--accent-blue)",fontSize:11,fontWeight:600,padding:"2px 8px",borderRadius:10 }}>{app.intake||"—"}</span></td>
                      <td style={{ fontSize:11,color:"var(--text-muted)" }}>{app.submittedAt ? new Date(app.submittedAt).toLocaleDateString() : "—"}</td>
                      <td>
                        <div style={{ display:"flex",alignItems:"center",gap:4 }}>
                          {app.status === "converted" ? <span style={{ fontSize:12,color:"#10B981",fontWeight:700 }}>✓ Done</span> : (
                            <>
                              <span style={{ fontSize:11,fontWeight:600,color:appStep===1?"#3B82F6":"#10B981" }}>Step {appStep}</span>
                              {hasEvidence && <span style={{ fontSize:10,background:"#ECFDF5",color:"#10B981",padding:"1px 6px",borderRadius:8,fontWeight:600 }}>Evidence ✓</span>}
                            </>
                          )}
                        </div>
                      </td>
                      <td><span style={{ background:`${sc.color}18`,color:sc.color,borderRadius:10,padding:"2px 10px",fontSize:11,fontWeight:600 }}>{sc.label}</span></td>
                      <td>
                        <div style={{ display:"flex",gap:4 }}>
                          <button className="btn btn-sm btn-primary" onClick={() => openApp(app)}>Open</button>
                          <button className="btn-icon" onClick={() => deleteApp(app.id)} style={{ color:"var(--accent-rose)" }} title="Delete"><Icon name="trash" size={14}/></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}


      {/* ── Application Panel (full page) ── */}
      {modal === "app" && selected && (() => {
        const app = selected;
        const ab = data.awardBodies?.find(a => a.id === app.awardBodyId);
        const requiredDocs = ab?.requiredDocs || [];
        const fp = app.feePlan || feePlan;
        const feeTotal = Number(fp.applicationFee||0) + (fp.installments||[]).reduce((s,i)=>s+Number(i.amount||0),0);
        const allEvidenceUploaded = (fp.installments||[]).filter(i=>Number(i.amount)>0).every(i=>i.evidenceFile);
        const hasAnyEvidence = (fp.installments||[]).some(i=>i.evidenceFile);
        const canConvert = app.status === "payment_scheduled" && hasAnyEvidence;

        const stepLabels = ["1. Document Review", "2. Payment Schedule", "3. Evidence & Enrol"];

        return (
          <div className="page-panel" style={{ display:"flex", flexDirection:"column" }}>
              {/* Header */}
              <div className="page-panel-header" style={{ flexShrink:0 }}>
                <button className="back-btn" onClick={() => setModal(null)}><Icon name="arrow-left" size={15}/>Back</button>
                <div style={{flex:1}}>
                  <h3 style={{ margin:0, fontSize:16 }}>{app.firstName} {app.lastName}</h3>
                </div>
                </div>

              {/* Step indicator */}
              <div style={{ display:"flex",alignItems:"center",gap:0,padding:"12px 20px",background:"var(--bg-surface)",borderBottom:"1px solid var(--border)",flexShrink:0 }}>
                {stepLabels.map((label,i) => {
                  const sn = i+1;
                  const isDone = step > sn || (sn===1 && ["accepted","accepted_condition","under_review","rejected","payment_scheduled","converted"].includes(app.status)) || (sn===2 && ["payment_scheduled","converted"].includes(app.status)) || app.status==="converted";
                  const isActive = step === sn;
                  return (
                    <div key={sn} style={{display:"contents"}}>
                      <div
                        style={{ display:"flex",alignItems:"center",gap:8,cursor:(isDone||isActive)?"pointer":"default",opacity:(!isDone&&!isActive)?0.4:1,padding:"4px 8px",borderRadius:8,background:isActive?"var(--accent-blue-soft)":"transparent" }}
                        onClick={() => { if (isDone || isActive) setStep(sn); }}
                      >
                        <div style={isDone ? stepDone(sn) : isActive ? stepActive(sn) : stepIdle(sn)}>{isDone ? "✓" : sn}</div>
                        <span style={{ fontSize:12,fontWeight:600,color:isActive?"var(--accent-blue)":isDone?"#10B981":"var(--text-muted)",whiteSpace:"nowrap" }}>{label}</span>
                      </div>
                      {i < 2 && <div style={{ flex:1,height:2,background:isDone?"#10B981":"var(--border)",margin:"0 4px",borderRadius:2 }}/>}
                    </div>
                  );
                })}
              </div>

              {/* Body */}
              <div className="modal-body" style={{ overflowY:"auto",flex:1 }}>

                {/* ── STEP 1: Document Review + Decision ── */}
                {step === 1 && (
                  <div>
                    {/* Personal Info */}
                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20 }}>
                      <div>
                        <div style={{ fontSize:11,fontWeight:700,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:8 }}>Personal Info</div>
                        {[["Name",`${app.firstName} ${app.lastName}`],["Email",app.email],["Phone",app.phone],["DOB",app.dob],["Gender",app.gender],["Nationality",app.nationality],["Passport",app.passport]].filter(([,v])=>v).map(([l,v])=>(
                          <div key={l} style={{ display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid var(--border)",fontSize:12 }}>
                            <span style={{ color:"var(--text-muted)" }}>{l}</span><span style={{ color:"var(--text-primary)",fontWeight:500 }}>{v}</span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <div style={{ fontSize:11,fontWeight:700,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:8 }}>Application Info</div>
                        {[["Agency",app.agencyName],["How Heard",app.howHeard],["Submitted",app.submittedAt?new Date(app.submittedAt).toLocaleDateString():"—"],["Ref",app.ref||app.id]].filter(([,v])=>v).map(([l,v])=>(
                          <div key={l} style={{ display:"flex",justifyContent:"space-between",padding:"4px 0",borderBottom:"1px solid var(--border)",fontSize:12 }}>
                            <span style={{ color:"var(--text-muted)" }}>{l}</span><span style={{ color:"var(--text-primary)",fontWeight:500 }}>{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Document Checklist */}
                    <div style={{ marginBottom:20 }}>
                      <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10,display:"flex",alignItems:"center",gap:6 }}>
                        <Icon name="file" size={14}/> Document Checklist
                        <span style={{ fontSize:11,color:"var(--text-muted)",fontWeight:400 }}>— tick each document you have verified ✓</span>
                      </div>
                      {requiredDocs.length === 0 ? (
                        <div style={{ fontSize:12,color:"var(--text-muted)",fontStyle:"italic" }}>No documents configured for this award body.</div>
                      ) : requiredDocs.map(doc => (
                        <div key={doc.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 12px",borderRadius:8,border:`1px solid ${docChecklist[doc.id]?"#10B981":"var(--border)"}`,background:docChecklist[doc.id]?"#ECFDF5":"var(--bg-surface)",marginBottom:6,cursor:"pointer" }}
                          onClick={() => setDocChecklist(c => ({ ...c, [doc.id]: !c[doc.id] }))}>
                          <div style={{ width:24,height:24,borderRadius:6,border:`2px solid ${docChecklist[doc.id]?"#10B981":"var(--border)"}`,background:docChecklist[doc.id]?"#10B981":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                            {docChecklist[doc.id] && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                          </div>
                          <div style={{ flex:1 }}>
                            <div style={{ fontSize:14,fontWeight:600,color:"var(--text-primary)" }}>{doc.label}{doc.required && <span style={{ color:"var(--accent-rose)",marginLeft:4 }}>*</span>}</div>
                            {doc.hint && <div style={{ fontSize:11,color:"var(--text-muted)" }}>{doc.hint}</div>}
                          </div>
                          <span style={{ fontSize:11,fontWeight:600,color:docChecklist[doc.id]?"#10B981":"var(--text-muted)" }}>{docChecklist[doc.id]?"✓ Verified":"Pending"}</span>
                        </div>
                      ))}
                    </div>

                    {/* Decision */}
                    <div style={{ marginBottom:16 }}>
                      <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10 }}>Admission Decision</div>
                      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12 }}>
                        {[
                          { key:"accepted",       label:"✓ Accept",           color:"#10B981", bg:"#ECFDF5", border:"#6EE7B7" },
                          { key:"accepted_condition", label:"◎ Accept with Condition", color:"#3B82F6", bg:"#EFF6FF", border:"#93C5FD" },
                          { key:"under_review",   label:"⏳ Under Review",    color:"#F59E0B", bg:"#FFFBEB", border:"#FCD34D" },
                          { key:"rejected",       label:"✕ Reject",           color:"#EF4444", bg:"#FEF2F2", border:"#FCA5A5" },
                        ].map(opt => (
                          <div key={opt.key} onClick={() => setReviewDecision(opt.key)}
                            style={{ padding:"14px 18px",borderRadius:10,border:`2px solid ${reviewDecision===opt.key?opt.border:"var(--border)"}`,background:reviewDecision===opt.key?opt.bg:"var(--bg-surface)",cursor:"pointer",display:"flex",alignItems:"center",gap:10 }}>
                            <div style={{ width:16,height:16,borderRadius:"50%",border:`2px solid ${reviewDecision===opt.key?opt.color:"var(--border)"}`,background:reviewDecision===opt.key?opt.color:"transparent",flexShrink:0 }}/>
                            <span style={{ fontSize:14,fontWeight:600,color:reviewDecision===opt.key?opt.color:"var(--text-primary)" }}>{opt.label}</span>
                          </div>
                        ))}
                      </div>
                      <label style={{ fontSize:12,fontWeight:600,color:"var(--text-secondary)",display:"block",marginBottom:4 }}>Comment / Conditions</label>
                      <textarea value={reviewComment} onChange={e=>setReviewComment(e.target.value)} placeholder="Notes, conditions, or reason for rejection…"
                        style={{ width:"100%",minHeight:90,padding:"10px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,fontFamily:"var(--font-body)",resize:"vertical",boxSizing:"border-box",color:"var(--text-primary)" }}/>
                    </div>
                  </div>
                )}

                {/* ── STEP 2: Payment Schedule ── */}
                {step === 2 && (
                  <div>
                    <div style={{ padding:"10px 14px",background:"var(--accent-blue-soft)",borderRadius:8,border:"1px solid rgba(59,130,246,0.2)",fontSize:13,color:"var(--accent-blue)",marginBottom:20 }}>
                      Decision: <strong>{{ accepted:"Accepted",accepted_condition:"Accepted with Conditions",under_review:"Under Review" }[app.reviewDecision]||app.reviewDecision}</strong>
                      {app.reviewComment && <span style={{ color:"var(--text-muted)",fontSize:12,marginLeft:8 }}>— {app.reviewComment}</span>}
                    </div>

                    {/* Application Fee */}
                    <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:10 }}>Payment Plan</div>
                    <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:14,padding:"12px 16px",background:"var(--bg-surface)",borderRadius:10,border:"1px solid var(--border)" }}>
                      <div style={{ fontSize:12,fontWeight:600,color:"var(--text-secondary)",width:130,flexShrink:0 }}>Application Fee</div>
                      <input type="number" placeholder="0" value={feePlan.applicationFee}
                        onChange={e=>setFeePlan(f=>({...f,applicationFee:e.target.value}))}
                        style={{ width:140,padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                      <span style={{ fontSize:12,color:"var(--text-muted)" }}>THB — due immediately</span>
                    </div>

                    {/* Installments */}
                    <div style={{ fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8 }}>Installments</div>
                    {feePlan.installments.map((inst,i) => (
                      <div key={i} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:10,padding:"12px 14px",background:"var(--bg-surface)",borderRadius:10,border:"1px solid var(--border)" }}>
                        <span style={{ fontSize:12,color:"var(--text-muted)",width:26,textAlign:"center",flexShrink:0,fontWeight:600 }}>#{i+1}</span>
                        <input type="number" placeholder="Amount (THB)" value={inst.amount}
                          onChange={e=>updateInstallment(i,"amount",e.target.value)}
                          style={{ flex:1,padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                        <input type="date" value={inst.dueDate}
                          onChange={e=>updateInstallment(i,"dueDate",e.target.value)}
                          style={{ flex:"0 0 170px",padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                        <input type="text" placeholder="Note (optional)" value={inst.note||""}
                          onChange={e=>updateInstallment(i,"note",e.target.value)}
                          style={{ flex:1,padding:"9px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:14,color:"var(--text-primary)" }}/>
                        {feePlan.installments.length > 1 && (
                          <button className="btn-icon" onClick={()=>removeInstallment(i)} style={{ color:"var(--accent-rose)",flexShrink:0 }}><Icon name="trash" size={14}/></button>
                        )}
                      </div>
                    ))}
                    <button className="btn btn-ghost" onClick={addInstallment} style={{ fontSize:12,marginBottom:16 }}>+ Add Installment</button>

                    {/* Total */}
                    {feeTotal > 0 && (
                      <div style={{ padding:"16px 20px",background:"rgba(245,158,11,0.08)",border:"1px solid rgba(245,158,11,0.25)",borderRadius:10,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                        <span style={{ fontSize:13,fontWeight:600,color:"var(--accent-amber)" }}>ยอดรวมทั้งหมด</span>
                        <span style={{ fontSize:22,fontWeight:700,color:"var(--accent-amber)" }}>฿{feeTotal.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* ── STEP 3: Payment Evidence + Convert ── */}
                {step === 3 && (
                  <div>
                    <div style={{ padding:"10px 14px",background:"var(--bg-surface)",borderRadius:8,border:"1px solid var(--border)",fontSize:13,marginBottom:20 }}>
                      <strong>{app.programName}</strong> · Total: <strong style={{ color:"var(--accent-amber)" }}>฿{feeTotal.toLocaleString()}</strong>
                    </div>

                    <div style={{ fontSize:12,fontWeight:700,color:"var(--text-primary)",marginBottom:12 }}>Payment Evidence — Upload per Installment</div>

                    {Number(fp.applicationFee||0) > 0 && (
                      <div style={{ padding:"10px 14px",background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:8,marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                        <div>
                          <div style={{ fontSize:13,fontWeight:600 }}>Application Fee</div>
                          <div style={{ fontSize:12,color:"var(--text-muted)" }}>฿{Number(fp.applicationFee).toLocaleString()}</div>
                        </div>
                        <span style={{ fontSize:11,background:"#F1F5F9",color:"#64748B",padding:"2px 8px",borderRadius:8 }}>Paid on enrollment</span>
                      </div>
                    )}

                    {(fp.installments||[]).map((inst,i) => {
                      if (!Number(inst.amount)) return null;
                      const hasEvid = !!inst.evidenceFile;
                      return (
                        <div key={i} style={{ padding:"16px 18px",background:hasEvid?"#ECFDF5":"var(--bg-surface)",border:`2px solid ${hasEvid?"#6EE7B7":"var(--border)"}`,borderRadius:12,marginBottom:10 }}>
                          <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:hasEvid?6:10 }}>
                            <div>
                              <div style={{ fontSize:13,fontWeight:600,color:"var(--text-primary)" }}>Installment #{i+1}</div>
                              <div style={{ fontSize:12,color:"var(--text-muted)" }}>฿{Number(inst.amount).toLocaleString()} — Due: {inst.dueDate||"—"}{inst.note?` · ${inst.note}`:""}</div>
                            </div>
                            <span style={{ fontSize:11,fontWeight:700,padding:"2px 10px",borderRadius:10,background:hasEvid?"#D1FAE5":"#FEF9C3",color:hasEvid?"#065F46":"#92400E" }}>
                              {hasEvid ? "✓ Evidence Received" : "⏳ Awaiting Payment"}
                            </span>
                          </div>
                          {hasEvid ? (
                            <div style={{ display:"flex",alignItems:"center",gap:8,fontSize:12,color:"var(--text-secondary)" }}>
                              <Icon name="file" size={12}/>
                              📎 {inst.evidenceFile} · {inst.evidenceUploadedAt ? new Date(inst.evidenceUploadedAt).toLocaleDateString() : ""}
                              <button className="btn btn-sm btn-ghost" style={{ fontSize:11,color:"var(--accent-rose)",marginLeft:"auto" }}
                                onClick={() => {
                                  const updFP = { ...fp, installments: (fp.installments||[]).map((ii,j) => j===i ? { ...ii, evidenceFile:null,evidenceData:null,evidenceUploadedAt:null } : ii) };
                                  setData(d => ({ ...d, applications:(d.applications||[]).map(a=>a.id===app.id?{...a,feePlan:updFP}:a) }));
                                  setSelected(s => ({ ...s, feePlan: updFP }));
                                }}>Remove</button>
                            </div>
                          ) : (
                            <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                              <input type="file" accept="image/*,.pdf" id={`evid-${i}`} style={{ display:"none" }}
                                onChange={e => { const f = e.target.files?.[0]; if(f) uploadEvidence(inst.id||`inst-${i}`, f); }}/>
                              <label htmlFor={`evid-${i}`} className="btn btn-ghost" style={{ cursor:"pointer",fontSize:12 }}>📎 Upload Evidence</label>
                              <span style={{ fontSize:11,color:"var(--text-muted)" }}>Image or PDF</span>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {canConvert && (
                      <div style={{ marginTop:20,padding:"14px 16px",background:"#ECFDF5",border:"1px solid #6EE7B7",borderRadius:10,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                        <div>
                          <div style={{ fontSize:13,fontWeight:700,color:"#065F46" }}>Ready to Enrol</div>
                          <div style={{ fontSize:12,color:"#047857",marginTop:2 }}>Payment evidence received — click to create student record</div>
                        </div>
                        <button className="btn btn-primary" style={{ background:"#10B981",borderColor:"#10B981" }} onClick={convertToStudent}>✓ Convert to Student</button>
                      </div>
                    )}

                    {!canConvert && app.status === "payment_scheduled" && (
                      <div style={{ marginTop:16,padding:"12px 14px",background:"#FFFBEB",border:"1px solid #FCD34D",borderRadius:8,fontSize:12,color:"#92400E" }}>
                        ⏳ Upload at least one installment evidence to enable student conversion.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div style={{ display:"flex",gap:8,padding:"14px 20px",borderTop:"1px solid var(--border)",background:"var(--bg-surface)",flexShrink:0,flexWrap:"wrap",alignItems:"center" }}>
                {/* Step 1 footer */}
                {step === 1 && (
                  <>
                    {onEmail && <button className="btn btn-sm btn-ghost" style={{ fontSize:11,color:"var(--accent-amber)" }} onClick={()=>onEmail("docs_missing",app)}>⚠ Docs Reminder</button>}
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printAcceptanceLetter({...app,docChecklist,reviewDecision,reviewComment})}>🖨 Acceptance Letter PDF</button>
                    <div style={{ flex:1 }}/>
                    <button className="btn-icon" onClick={() => deleteApp(app.id)} style={{ color:"var(--accent-rose)" }}><Icon name="trash" size={15}/></button>
                    {reviewDecision === "rejected" && <button className="btn" style={{ background:"var(--accent-rose-soft)",color:"var(--accent-rose)" }} onClick={saveStep1}>Save & Reject</button>}
                    {reviewDecision !== "rejected" && reviewDecision && <button className="btn btn-primary" onClick={saveStep1}>Save Decision → Step 2</button>}
                    {!reviewDecision && <button className="btn btn-ghost" onClick={()=>setModal(null)}>Close</button>}
                  </>
                )}
                {/* Step 2 footer */}
                {step === 2 && (
                  <>
                    <button className="btn btn-ghost" style={{ fontSize:12 }} onClick={()=>setStep(1)}>← Back</button>
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printAcceptanceLetter({...app,docChecklist,reviewDecision,reviewComment})}>🖨 Acceptance Letter</button>
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printPaymentSchedule({...app,feePlan})}>🖨 Payment Schedule PDF</button>
                    <div style={{ flex:1 }}/>
                    <button className="btn btn-primary" onClick={saveStep2}>Save Payment Plan → Step 3</button>
                  </>
                )}
                {/* Step 3 footer */}
                {step === 3 && (
                  <>
                    <button className="btn btn-ghost" style={{ fontSize:12 }} onClick={()=>setStep(2)}>← Back</button>
                    <button className="btn btn-sm btn-ghost" style={{ fontSize:11 }} onClick={()=>printPaymentSchedule({...app,feePlan:fp})}>🖨 Payment Schedule</button>
                    <div style={{ flex:1 }}/>
                    <button className="btn btn-ghost" onClick={()=>setModal(null)}>Close</button>
                  </>
                )}
              </div>
            </div>
        );
      })()}
    </div>
  );
};


/* ─────────────────────── CHANGE PASSWORD MODAL ─────────────────────── */
const ChangePasswordModal = ({ user, onClose, onSave }) => {
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const isDefault = user?.passwordIsDefault;

  const rules = [
    { label: "At least 8 characters", ok: newPw.length >= 8 },
    { label: "Contains uppercase letter", ok: /[A-Z]/.test(newPw) },
    { label: "Contains lowercase letter", ok: /[a-z]/.test(newPw) },
    { label: "Contains number or symbol", ok: /[0-9!@#$%^&*]/.test(newPw) },
  ];
  const allRulesOk = rules.every(r => r.ok);

  const save = async () => {
    setError("");
    if (!currentPw) { setError("Please enter your current password"); return; }
    if (!allRulesOk) { setError("New password does not meet requirements"); return; }
    if (newPw !== confirmPw) { setError("Passwords do not match"); return; }
    if (newPw === DEFAULT_PASSWORD) { setError("New password cannot be the same as the default password"); return; }
    setSaving(true);
    try {
      await onSave(currentPw, newPw);
    } catch (e) {
      setError(e.message);
    }
    setSaving(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:440}} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Change Password</h3>
          <button className="btn-icon" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="modal-body">
          {isDefault && (
            <div style={{background:"rgba(245,158,11,0.1)",border:"1px solid rgba(245,158,11,0.3)",borderRadius:8,padding:"10px 14px",marginBottom:16,display:"flex",alignItems:"flex-start",gap:8}}>
              <Icon name="alert" size={16} />
              <div style={{fontSize:13,color:"var(--accent-amber)",lineHeight:1.5}}>
                <strong>You are using the default password.</strong> Please change it to a personal password to keep your account secure.
              </div>
            </div>
          )}

          <div style={{marginBottom:14,fontSize:13,color:"var(--text-muted)"}}>
            Signed in as <strong style={{color:"var(--text-primary)"}}>{user?.email}</strong>
          </div>

          <div className="form-grid" style={{gridTemplateColumns:"1fr"}}>
            <div className="form-group">
              <label>Current Password</label>
              <div style={{position:"relative"}}>
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPw}
                  onChange={e => setCurrentPw(e.target.value)}
                  placeholder={isDefault ? "Enter: Advex@d204" : "Enter current password"}
                  style={{paddingRight:40,width:"100%",boxSizing:"border-box"}}
                />
                <button type="button" onClick={() => setShowCurrent(v => !v)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"var(--text-muted)",cursor:"pointer",display:"flex",alignItems:"center",padding:4}}>
                  <Icon name="eye" size={15} />
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>New Password</label>
              <div style={{position:"relative"}}>
                <input
                  type={showNew ? "text" : "password"}
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  placeholder="Create a strong password"
                  style={{paddingRight:40,width:"100%",boxSizing:"border-box"}}
                />
                <button type="button" onClick={() => setShowNew(v => !v)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"var(--text-muted)",cursor:"pointer",display:"flex",alignItems:"center",padding:4}}>
                  <Icon name="eye" size={15} />
                </button>
              </div>
              {newPw.length > 0 && (
                <div style={{display:"flex",flexDirection:"column",gap:4,marginTop:8}}>
                  {rules.map(r => (
                    <div key={r.label} style={{display:"flex",alignItems:"center",gap:6,fontSize:12,color:r.ok?"var(--accent-emerald)":"var(--text-muted)"}}>
                      <span style={{fontSize:14,lineHeight:1}}>{r.ok ? "✓" : "○"}</span>
                      {r.label}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder="Repeat new password"
                style={{borderColor: confirmPw && confirmPw !== newPw ? "var(--accent-rose)" : undefined}}
              />
              {confirmPw && confirmPw !== newPw && (
                <span style={{fontSize:11,color:"var(--accent-rose)"}}>Passwords do not match</span>
              )}
            </div>
          </div>

          {error && (
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 12px",background:"var(--accent-rose-soft)",border:"1px solid rgba(244,63,94,0.3)",borderRadius:6,fontSize:13,color:"var(--accent-rose)",marginTop:8}}>
              <Icon name="alert" size={14} />{error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving || !currentPw || !allRulesOk || newPw !== confirmPw}>
            {saving ? "Saving..." : "Update Password"}
          </button>
        </div>
      </div>
    </div>
  );
};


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

    const recipients = [...new Set([...toAlways, ...staffEmails, ...partnerEmails, ...subEmails])];

    // Build missing docs list from award body
    const awardBody = data.awardBodies?.find(a => a.id === application.awardBodyId);
    const requiredDocs = awardBody?.requiredDocs?.filter(d => d.required) || [];
    const uploadedDocIds = Object.keys(application.docs || {});
    const missingDocs = requiredDocs
      .filter(d => !uploadedDocIds.includes(d.id))
      .map(d => d.label);

    await fetch("/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        application,
        recipients,
        staffEmails,
        partnerEmails,
        missingDocs,
        reviewNote: extra.reviewNote || "",
      }),
    });
  } catch (e) {
    console.warn("Email send failed (non-fatal):", e.message);
  }
};

/* ─────────────────────── BILLING ENTITIES MODULE ─────────────────────── */
const GATEWAY_OPTIONS = [
  { value: "stripe", label: "Stripe (HKD / International)", currency: "HKD", country: "HK" },
  { value: "stripe_th", label: "Stripe Thailand (THB)", currency: "THB", country: "TH" },
  { value: "airwallex", label: "Airwallex (Intl Wire)", currency: "HKD", country: "HK" },
  { value: "manual", label: "Manual (Bank Transfer)", currency: "", country: "" },
];

const CURRENCY_FLAGS = { THB: "🇹🇭", HKD: "🇭🇰", USD: "🇺🇸", EUR: "🇪🇺", MYR: "🇲🇾", AED: "🇦🇪" };

const BillingEntitiesModule = ({ data, setData, onLog }) => {
  const [modal, setModal] = useState(null); // null | "add" | "edit"
  const [form, setForm] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const entities = data.billingEntities || [];

  const emptyForm = () => ({
    name: "", country: "TH", currency: "THB", gateway: "stripe",
    taxId: "", address: "", active: true, cardSurcharge: "",
  });

  const openAdd = () => { setForm(emptyForm()); setModal("add"); };
  const openEdit = (e) => { setForm({ ...e }); setModal("edit"); };
  const closeModal = () => { setModal(null); setForm({}); };

  const handleGatewayChange = (gw) => {
    const opt = GATEWAY_OPTIONS.find(o => o.value === gw);
    setForm(f => ({
      ...f, gateway: gw,
      currency: opt?.currency || f.currency,
      country: opt?.country || f.country,
    }));
  };

  const save = () => {
    if (!form.name.trim()) return alert("Entity name is required.");
    if (!form.currency.trim()) return alert("Currency is required.");
    if (modal === "add") {
      const newE = { ...form, id: genId("BE") };
      const updated = { ...data, billingEntities: [...entities, newE] };
      setData(updated);
      if (onLog) onLog("Added billing entity", newE.name);
    } else {
      const updated = { ...data, billingEntities: entities.map(e => e.id === form.id ? { ...form } : e) };
      setData(updated);
      if (onLog) onLog("Updated billing entity", form.name);
    }
    closeModal();
  };

  const deleteEntity = (id) => {
    const e = entities.find(x => x.id === id);
    // Check if any program uses this entity
    const inUse = (data.programs || []).some(p => p.billingEntityId === id);
    if (inUse) return alert("Cannot delete — this entity is assigned to one or more programs.");
    const updated = { ...data, billingEntities: entities.filter(x => x.id !== id) };
    setData(updated);
    if (onLog) onLog("Deleted billing entity", e?.name || id);
    setDeleteConfirm(null);
  };

  const toggleActive = (id) => {
    const updated = { ...data, billingEntities: entities.map(e => e.id === id ? { ...e, active: !e.active } : e) };
    setData(updated);
  };

  const gwLabel = (gw) => GATEWAY_OPTIONS.find(o => o.value === gw)?.label || gw;

  return (
    <div className="module-content">
      <div className="page-header">
        <div>
          <h1>Billing Entities</h1>
          <p>Manage legal entities for multi-currency fee collection (Thailand, Hong Kong, etc.)</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Entity</button>
      </div>

      {/* Info card */}
      <div style={{background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:8,padding:"12px 16px",marginBottom:20,fontSize:13,color:"#1E40AF"}}>
        <strong>ℹ️ How it works:</strong> Each Billing Entity maps to a legal company, currency, and payment gateway.
        Assign an entity to each Program so the system knows which gateway to use when collecting fees.
      </div>

      {/* Entities table */}
      {entities.length === 0 ? (
        <div style={{textAlign:"center",padding:40,color:"var(--text-muted)"}}>
          <div style={{fontSize:32,marginBottom:8}}>🏢</div>
          <div>No billing entities yet. Add your first entity to get started.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Entity Name</th>
                <th>Country</th>
                <th>Currency</th>
                <th>Gateway</th>
                <th>Tax ID</th>
                <th>Card Surcharge</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {entities.map(e => (
                <tr key={e.id} style={{opacity: e.active ? 1 : 0.55}}>
                  <td>
                    <div style={{fontWeight:600,color:"var(--text-primary)"}}>{e.name}</div>
                    {e.address && <div style={{fontSize:11,color:"var(--text-muted)"}}>{e.address}</div>}
                  </td>
                  <td style={{fontSize:13}}>{CURRENCY_FLAGS[e.currency] || "🏳"} {e.country}</td>
                  <td style={{fontFamily:"monospace",fontWeight:600}}>{e.currency}</td>
                  <td style={{fontSize:12}}>
                    <span style={{background:"#F1F5F9",padding:"2px 8px",borderRadius:20,color:"#475569"}}>
                      {gwLabel(e.gateway)}
                    </span>
                  </td>
                  <td style={{fontSize:12,color:"var(--text-secondary)"}}>{e.taxId || "—"}</td>
                  <td>
                    <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}>
                      <input type="checkbox" checked={!!e.active} onChange={() => toggleActive(e.id)} style={{accentColor:"#3B82F6"}} />
                      <span style={{fontSize:12,color:e.active?"#16A34A":"#94A3B8"}}>{e.active ? "Active" : "Inactive"}</span>
                    </label>
                  </td>
                  <td>
                    <div style={{display:"flex",gap:6}}>
                      <button className="btn-icon" onClick={() => openEdit(e)} title="Edit"><Icon name="edit" size={15}/></button>
                      <button className="btn-icon" onClick={() => setDeleteConfirm(e.id)} title="Delete" style={{color:"var(--accent-rose)"}}><Icon name="delete" size={15}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modal && (
        <Modal title={modal === "add" ? "Add Billing Entity" : "Edit Billing Entity"} onClose={closeModal}
          footer={<><button className="btn btn-primary" onClick={save}>Save</button><button className="btn btn-ghost" onClick={closeModal}>Cancel</button></>}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"14px 20px"}}>
            <div className="form-group full">
              <label>Entity Name *</label>
              <input type="text" value={form.name||""} onChange={e=>setForm(f=>({...f,name:e.target.value}))}
                placeholder="e.g. ADVEX Management School (Thailand)" />
            </div>

            <div className="form-group">
              <label>Payment Gateway *</label>
              <select value={form.gateway||"manual"} onChange={e=>handleGatewayChange(e.target.value)}>
                {GATEWAY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Currency *</label>
              <select value={form.currency||"THB"} onChange={e=>setForm(f=>({...f,currency:e.target.value}))}>
                {["THB","HKD","USD","EUR","MYR","AED","SGD"].map(c => (
                  <option key={c} value={c}>{CURRENCY_FLAGS[c]||""} {c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Country Code</label>
              <input type="text" value={form.country||""} onChange={e=>setForm(f=>({...f,country:e.target.value.toUpperCase()}))}
                placeholder="TH / HK / MY" maxLength={4} />
            </div>

            <div className="form-group">
              <label>Tax ID / VAT No.</label>
              <input type="text" value={form.taxId||""} onChange={e=>setForm(f=>({...f,taxId:e.target.value}))}
                placeholder="e.g. 0105565012345" />
            </div>

            <div className="form-group">
              <label>Card Surcharge % <span style={{fontWeight:400,color:"var(--text-muted)",fontSize:11}}>charged on top of fee for card payments</span></label>
              <div style={{position:"relative"}}>
                <input type="number" min="0" max="20" step="0.1" value={form.cardSurcharge||""} onChange={e=>setForm(f=>({...f,cardSurcharge:e.target.value}))}
                  placeholder="e.g. 5" style={{paddingRight:28}}/>
                <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",color:"var(--text-muted)",fontSize:13,pointerEvents:"none"}}>%</span>
              </div>
              {form.cardSurcharge&&Number(form.cardSurcharge)>0&&(
                <div style={{fontSize:11,color:"var(--accent-amber)",marginTop:4}}>
                  ฿1,000 fee → student pays ฿{(1000*(1+Number(form.cardSurcharge)/100)).toFixed(0)} (+฿{(1000*Number(form.cardSurcharge)/100).toFixed(0)} surcharge)
                </div>
              )}
            </div>

            <div className="form-group full">
              <label>Address</label>
              <input type="text" value={form.address||""} onChange={e=>setForm(f=>({...f,address:e.target.value}))}
                placeholder="Full registered address" />
            </div>

            <div className="form-group">
              <label style={{display:"flex",alignItems:"center",gap:8}}>
                <input type="checkbox" checked={!!form.active} onChange={e=>setForm(f=>({...f,active:e.target.checked}))} style={{accentColor:"#3B82F6"}} />
                Active (available for programs)
              </label>
            </div>
          </div>

          {/* Gateway info hint */}

          {form.gateway === "stripe" && (
            <div style={{marginTop:12,padding:"10px 14px",background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:6,fontSize:12,color:"#166534"}}>
              🔑 <strong>Stripe key</strong> is set in Finance → Settings → Stripe Publishable Key.
            </div>
          )}
        </Modal>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <Modal title="Delete Billing Entity?" onClose={() => setDeleteConfirm(null)}
          footer={<><button className="btn" style={{background:"#EF4444",color:"#fff"}} onClick={() => deleteEntity(deleteConfirm)}>Delete</button><button className="btn btn-ghost" onClick={() => setDeleteConfirm(null)}>Cancel</button></>}>
          <p>Are you sure you want to delete this billing entity?</p>
          <p style={{fontSize:13,color:"var(--text-muted)"}}>This cannot be undone. If any programs are assigned to this entity, deletion will be blocked.</p>
        </Modal>
      )}
    </div>
  );
};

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
      {tab==="applications"&&<ApplicationsModule data={data} setData={setData} onEmail={onEmail} embedded />}
      {tab==="approvalQueue"&&<ApprovalQueue data={data} setData={setData} onLog={onLog} embedded />}
      {tab==="results"&&<ProgramsModule data={data} setData={setData} user={user||{role:"admin"}} showResults />}
      {tab==="moodleSync"&&<MoodleSyncModule data={data} setData={setData} embedded />}
    </div>
  );
};

/* ─────────────────────── FINANCE & ACCOUNTING (Finance + Fee Management) ─────────────────────── */
const FinanceAccountingModule = ({ data, setData, onLog, initialTab }) => {
  const [tab, setTab] = useState(initialTab || "fees");
  return (
    <div>
      <div className="page-header"><h1>Finance & Accounting</h1><p>Fee management, transactions, AR/AP, and P&L</p></div>
      <div className="toolbar" style={{marginBottom:20}}>
        <div style={{display:"flex",gap:4}}>
          <button className={`btn btn-sm ${tab==="fees"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("fees")}>💵 Fee Management</button>
          <button className={`btn btn-sm ${tab==="finance"?"btn-primary":"btn-ghost"}`} onClick={()=>setTab("finance")}>📊 Finance & Ledger</button>
        </div>
      </div>
      {tab==="fees"&&<FeesModule data={data} setData={setData} onLog={onLog} embedded />}
      {tab==="finance"&&<FinanceModule data={data} setData={setData} embedded />}
    </div>
  );
};

/* ─────────────────────── PROGRAM MANAGEMENT (Programs + Moodle Sync) ─────────────────────── */
const ProgramManagementModule = ({ data, setData, user, initialTab }) => {
  return (
    <div>
      <ProgramsModule data={data} setData={setData} user={user} />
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
  const saveRef = useRef(null);

  // Initialize Google Auth
  useEffect(() => {
    Auth.initGoogleAuth().then(() => setAuthReady(true));
    // Detect ?partner=AGY-xxx URL param — standalone partner portal mode (no login)
    const params = new URLSearchParams(window.location.search);
    const pid = params.get("partner");
    if (pid) setPartnerPortalMode({ agencyId: pid });
    // Pre-load Blobs data so the public Application Form shows current programs/award bodies
    // Also migrate frameworks if missing from stored data
    const DEFAULT_FW = [
      { id: "FW-001", name: "SCQF", fullName: "Scottish Credit and Qualifications Framework", defaultLevel: "7", defaultCredit: "15" },
      { id: "FW-002", name: "AQRF", fullName: "ASEAN Qualifications Reference Framework", defaultLevel: "5", defaultCredit: "10" },
    ];
    Netlify.readData().then(stored => {
      if (stored) {
        const migrated = (!stored.frameworks || stored.frameworks.length === 0)
          ? { ...stored, frameworks: DEFAULT_FW }
          : stored;
        setData(migrated);
        if (!stored.frameworks || stored.frameworks.length === 0) Netlify.writeData(migrated).catch(()=>{});
      }
    }).catch(() => {});
  }, []);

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

      appData = await ensureDefaultPasswords(appData);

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
        passwordIsDefault: userRecord.passwordIsDefault || false,
        assignedAgencyIds: userRecord.assignedAgencyIds || [],
      });
      setPage(startPages[userRecord.role] || "dashboard");
      setSyncStatus("synced");
      try { await Netlify.writeData(loggedData2); } catch {}

      if (userRecord.passwordIsDefault) {
        setTimeout(() => setShowChangePassword(true), 800);
      }
    } catch (e) {
      setLoading(false);
      throw e;
    }
    setLoading(false);
  }
  // Ensure all superadmins have the default password hash set
  const ensureDefaultPasswords = async (appData) => {
    const defaultHash = await hashPassword(DEFAULT_PASSWORD);
    let changed = false;
    const users = (appData.users || []).map(u => {
      if (!u.passwordHash) {
        changed = true;
        return { ...u, passwordHash: defaultHash, passwordIsDefault: true };
      }
      return u;
    });
    if (changed) {
      const updated = { ...appData, users };
      await Netlify.writeData(updated);
      return updated;
    }
    return appData;
  };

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

  const navItemsByRole = {
    admin: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students Management", icon: "students" },
      { key: "fees", label: "Finance & Accounting", icon: "finance" },
      { key: "reports", label: "Reports", icon: "fees" },
      { key: "agency", label: "Commercial Partner Management", icon: "agency" },
      { key: "programs", label: "Program Management", icon: "award" },
      { key: "systemManagement", label: "System Management", icon: "students" },
    ],
    adminStaff: [
      { key: "dashboard", label: "Dashboard", icon: "dashboard" },
      { key: "students", label: "Students Management", icon: "students" },
      { key: "fees", label: "Finance & Accounting", icon: "finance" },
      { key: "reports", label: "Reports", icon: "fees" },
      { key: "agency", label: "Commercial Partner Management", icon: "agency" },
      { key: "programs", label: "Program Management", icon: "award" },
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
      case "moodleSync": return <ProgramManagementModule data={data} setData={updateData} user={effectiveUser} initialTab="moodleSync" />;
      case "agency": return <AgencyPortal data={data} setData={updateData} user={effectiveUser} />;
      case "agencyPortal": {
        const isPS = effectiveUser.role === "partnershipStaff";
        if (isPS) {
          return <AgencyPortalWithBehalf data={data} setData={updateData} user={effectiveUser} />;
        }
        return <AgencyPortalUser data={data} setData={updateData} user={effectiveUser} />;
      }
      case "programs": return <ProgramManagementModule data={data} setData={updateData} user={effectiveUser} />;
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
            const updated = { ...stored, users: stored.users.map(u => u.email === user.email ? { ...u, passwordHash: newHash, passwordIsDefault: false } : u) };
            await Netlify.writeData(updated);
            setData(updated);
            setUser(u => ({ ...u, passwordIsDefault: false }));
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
