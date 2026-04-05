/**
 * ADVEX SMS — Dynamic Form Configurations
 * ─────────────────────────────────────────
 * Config-driven form system. Add new forms by adding config objects.
 * No code changes needed to create new forms.
 *
 * Field types: text, email, tel, number, date, select, textarea, checkbox, radio, file, program-select, agency-select
 * Workflows: 'approval' (goes to admin review), 'notify' (just notify admin), 'none' (just store)
 */

// ════════════════════════════════════════════════════════════════
// FORM CATEGORIES
// ════════════════════════════════════════════════════════════════
export const FORM_CATEGORIES = {
  application: { label: "Applications", icon: "📋", color: "#3B82F6" },
  request:     { label: "Requests",   icon: "📝", color: "#8B5CF6" },
  academic:    { label: "Academic",  icon: "🎓", color: "#10B981" },
  hr:          { label: "HR",  icon: "👤", color: "#F59E0B" },
  support:     { label: "Support", icon: "🛠️", color: "#EF4444" },
};

// ════════════════════════════════════════════════════════════════
// STATUS DEFINITIONS
// ════════════════════════════════════════════════════════════════
export const FORM_STATUSES = {
  new:        { label: "New",           color: "#3B82F6", bg: "rgba(59,130,246,0.1)" },
  reviewing:  { label: "Reviewing",  color: "#F59E0B", bg: "rgba(245,158,11,0.1)" },
  approved:   { label: "Approved",        color: "#10B981", bg: "rgba(16,185,129,0.1)" },
  rejected:   { label: "Rejected",     color: "#EF4444", bg: "rgba(239,68,68,0.1)" },
  converted:  { label: "Converted",      color: "#8B5CF6", bg: "rgba(139,92,246,0.1)" },
  completed:  { label: "Completed",     color: "#6B7280", bg: "rgba(107,114,128,0.1)" },
  cancelled:  { label: "Cancelled",        color: "#9CA3AF", bg: "rgba(156,163,175,0.1)" },
};

// ════════════════════════════════════════════════════════════════
// FORM CONFIGURATIONS
// ════════════════════════════════════════════════════════════════
export const FORM_CONFIGS = [

  // ──────────────────────────────────────────
  // 1. STUDENT APPLICATION (public)
  // ──────────────────────────────────────────
  {
    id: "student-application",
    title: "Student Application",
    category: "application",
    icon: "🎓",
    requiresAuth: false,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your application has been submitted successfully! We will review and contact you shortly.",
    convertTo: "student", // can convert to student record
    sections: [
      {
        title: "Personal Information",
        fields: [
          { name: "fullNameEn", label: "Full Name (English)", type: "text", required: true, placeholder: "John Smith" },
          { name: "fullNameTh", label: "Full Name (Thai)", type: "text", required: false, placeholder: "สมชาย ใจดี" },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "phone", label: "Phone", type: "tel", required: true },
          { name: "dob", label: "Date of Birth", type: "date", required: true },
          { name: "gender", label: "Gender", type: "select", options: ["Male", "Female", "Other"], required: true },
          { name: "nationality", label: "Nationality", type: "text", required: true },
          { name: "passportNo", label: "Passport / ID Number", type: "text", required: true },
          { name: "address", label: "Address", type: "textarea", required: true, rows: 3 },
        ]
      },
      {
        title: "Program Selection",
        fields: [
          { name: "programId", label: "Program", type: "program-select", required: true },
          { name: "intake", label: "Preferred Intake", type: "select", options: ["January", "May", "September"], required: true },
          { name: "referralSource", label: "How did you hear about us?", type: "select", options: ["Website", "Social Media", "Friend/Family", "Agency/Partner", "Other"], required: false },
          { name: "agencyId", label: "Referred by Partner (if any)", type: "agency-select", required: false },
        ]
      },
      {
        title: "Supporting Documents",
        description: "Upload supporting documents. Accepted formats: JPG, PNG, PDF (max 2MB each)",
        fields: [
          { name: "photo", label: "Passport Photo", type: "file", accept: "image/*", maxSizeMB: 2, required: false },
          { name: "idCopy", label: "ID / Passport Copy", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
          { name: "transcript", label: "Previous Transcript", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
        ]
      },
      {
        title: "Additional Information",
        fields: [
          { name: "motivation", label: "Why do you want to join this program?", type: "textarea", required: false, rows: 4 },
          { name: "specialNeeds", label: "Any special requirements?", type: "textarea", required: false, rows: 2 },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 2. INSTRUCTOR APPLICATION (public)
  // ──────────────────────────────────────────
  {
    id: "instructor-application",
    title: "Instructor Application",
    category: "application",
    icon: "👨‍🏫",
    requiresAuth: false,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your instructor application has been submitted. Our academic team will review your qualifications.",
    sections: [
      {
        title: "Personal Information",
        fields: [
          { name: "fullNameEn", label: "Full Name (English)", type: "text", required: true },
          { name: "fullNameTh", label: "Full Name (Thai)", type: "text", required: false },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "phone", label: "Phone", type: "tel", required: true },
          { name: "dob", label: "Date of Birth", type: "date", required: false },
          { name: "nationality", label: "Nationality", type: "text", required: true },
        ]
      },
      {
        title: "Qualifications",
        fields: [
          { name: "highestDegree", label: "Highest Degree", type: "select", options: ["Bachelor's", "Master's", "Doctorate/PhD", "Professional Certification"], required: true },
          { name: "degreeField", label: "Field of Study", type: "text", required: true },
          { name: "university", label: "University/Institution", type: "text", required: true },
          { name: "yearsExperience", label: "Years of Teaching Experience", type: "number", required: true, min: 0, max: 50 },
          { name: "industryExperience", label: "Industry Experience (years)", type: "number", required: false, min: 0, max: 50 },
          { name: "specializations", label: "Areas of Specialization", type: "textarea", required: true, rows: 3, placeholder: "e.g., Strategic Management, Digital Marketing, Financial Analysis" },
        ]
      },
      {
        title: "Teaching Preferences",
        fields: [
          { name: "preferredPrograms", label: "Preferred Programs to Teach", type: "textarea", required: false, rows: 2 },
          { name: "availability", label: "Availability", type: "select", options: ["Full-time", "Part-time (Weekdays)", "Part-time (Weekends)", "Online Only", "Flexible"], required: true },
          { name: "onlineTeaching", label: "Comfortable with online teaching?", type: "radio", options: ["Yes", "No", "Prefer hybrid"], required: true },
        ]
      },
      {
        title: "Documents",
        fields: [
          { name: "cv", label: "CV / Resume", type: "file", accept: ".pdf,.doc,.docx,image/*", maxSizeMB: 5, required: false },
          { name: "certificates", label: "Certificates / Credentials", type: "file", accept: ".pdf,image/*", maxSizeMB: 5, required: false },
          { name: "additionalNotes", label: "Additional Notes", type: "textarea", required: false, rows: 3 },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 3. GRADUATION REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "graduation-request",
    emailVerify: true, // OTP verification via email before submit
    title: "Graduation Request",
    category: "academic",
    icon: "🎓",
    requiresAuth: false,
    verifyIdentity: true,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your graduation request has been submitted for review.",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "programName", label: "Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Graduation Details",
        fields: [
          { name: "expectedDate", label: "Expected Graduation Date", type: "date", required: true },
          { name: "completedAllUnits", label: "I have completed all required units", type: "checkbox", required: true },
          { name: "outstandingFees", label: "I have no outstanding fees", type: "checkbox", required: true },
          { name: "nameDiploma", label: "Name as it should appear on diploma", type: "text", required: true },
          { name: "mailingAddress", label: "Diploma mailing address", type: "textarea", required: true, rows: 3 },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 4. LEAVE OF ABSENCE REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "leave-of-absence",
    emailVerify: true, // OTP verification via email before submit
    title: "Leave of Absence Request",
    category: "request",
    icon: "🏖️",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "programName", label: "Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Leave Details",
        fields: [
          { name: "leaveType", label: "Leave Type", type: "select", options: ["Medical", "Personal", "Financial", "Other"], required: true },
          { name: "startDate", label: "Start Date", type: "date", required: true },
          { name: "endDate", label: "Expected Return Date", type: "date", required: true },
          { name: "reason", label: "Reason for Leave", type: "textarea", required: true, rows: 4 },
          { name: "supportingDoc", label: "Supporting Document", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 5. GENERAL HELPDESK / REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "helpdesk",
    title: "Helpdesk / General Request",
    category: "support",
    icon: "🛠️",
    requiresAuth: false,
    verifyIdentity: true,
    workflow: "notify",
    sections: [
      {
        title: "Request Details",
        fields: [
          { name: "fullName", label: "Your Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "category", label: "Category", type: "select", options: ["IT Support", "Account Issue", "Payment Issue", "Academic Query", "Facility", "Other"], required: true },
          { name: "priority", label: "Priority", type: "radio", options: ["Low", "Medium", "High", "Urgent"], required: true },
          { name: "subject", label: "Subject", type: "text", required: true },
          { name: "description", label: "Description", type: "textarea", required: true, rows: 5 },
          { name: "attachment", label: "Attachment (screenshot, etc.)", type: "file", accept: "image/*,.pdf", maxSizeMB: 5, required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 6. CHANGE OF PROGRAM REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "change-program",
    emailVerify: true, // OTP verification via email before submit
    title: "Change of Program Request",
    category: "academic",
    icon: "🔄",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "currentProgram", label: "Current Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Transfer Details",
        fields: [
          { name: "newProgramId", label: "New Program", type: "program-select", required: true },
          { name: "reason", label: "Reason for Change", type: "textarea", required: true, rows: 4 },
          { name: "effectiveDate", label: "Preferred Effective Date", type: "date", required: true },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 7. CERTIFICATE REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "certificate-request",
    title: "Certificate / Document Request",
    category: "request",
    icon: "📄",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
        ]
      },
      {
        title: "Document Request",
        fields: [
          { name: "documentType", label: "Document Type", type: "select", options: ["Enrollment Certification", "Transcript", "Letter of Good Standing", "Completion Certificate", "Other"], required: true },
          { name: "copies", label: "Number of Copies", type: "number", required: true, min: 1, max: 10 },
          { name: "language", label: "Language", type: "select", options: ["English", "Thai", "Both"], required: true },
          { name: "purpose", label: "Purpose", type: "text", required: false },
          { name: "deliveryMethod", label: "Delivery Method", type: "radio", options: ["Pick up at office", "Mail to address", "Email (digital copy)"], required: true },
          { name: "mailingAddress", label: "Mailing Address (if applicable)", type: "textarea", required: false, rows: 2, showIf: { field: "deliveryMethod", value: "Mail to address" } },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 8. REFUND REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "refund-request",
    emailVerify: true, // OTP verification via email before submit
    title: "Refund Request",
    category: "request",
    icon: "💰",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
        ]
      },
      {
        title: "Refund Details",
        fields: [
          { name: "refundType", label: "Refund Type", type: "select", options: ["Tuition Fee", "Application Fee", "Material Fee", "Other"], required: true },
          { name: "amount", label: "Amount Requested", type: "text", required: true, placeholder: "e.g., 15,000 THB" },
          { name: "paymentDate", label: "Original Payment Date", type: "date", required: true },
          { name: "reason", label: "Reason for Refund", type: "textarea", required: true, rows: 4 },
          { name: "bankName", label: "Bank Name", type: "text", required: true },
          { name: "bankAccount", label: "Account Number", type: "text", required: true },
          { name: "accountName", label: "Account Holder Name", type: "text", required: true },
          { name: "receipt", label: "Payment Receipt", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 9. COMPLAINT / FEEDBACK (requires login)
  // ──────────────────────────────────────────
  {
    id: "complaint",
    title: "Complaint / Feedback",
    category: "support",
    icon: "💬",
    requiresAuth: false,
    verifyIdentity: true,
    workflow: "notify",
    sections: [
      {
        title: "Feedback Details",
        fields: [
          { name: "fullName", label: "Your Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "type", label: "Type", type: "radio", options: ["Complaint", "Suggestion", "Compliment", "General Feedback"], required: true },
          { name: "relatedTo", label: "Related To", type: "select", options: ["Course/Program", "Instructor", "Facility", "Administration", "IT/System", "Finance", "Other"], required: true },
          { name: "subject", label: "Subject", type: "text", required: true },
          { name: "description", label: "Description", type: "textarea", required: true, rows: 5 },
          { name: "anonymous", label: "Submit anonymously", type: "checkbox", required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 10. EXTENSION REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "extension-request",
    title: "Assignment Extension Request",
    category: "academic",
    icon: "⏰",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
        ]
      },
      {
        title: "Extension Details",
        fields: [
          { name: "unitName", label: "Unit / Course Name", type: "text", required: true },
          { name: "assignmentName", label: "Assignment Name", type: "text", required: true },
          { name: "originalDeadline", label: "Original Deadline", type: "date", required: true },
          { name: "requestedDeadline", label: "Requested New Deadline", type: "date", required: true },
          { name: "reason", label: "Reason", type: "textarea", required: true, rows: 4 },
          { name: "evidence", label: "Supporting Evidence", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 11. NAME CHANGE REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "name-change",
    emailVerify: true, // OTP verification via email before submit
    title: "Name Change Request",
    category: "request",
    icon: "✏️",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Current Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "currentName", label: "Current Name", type: "text", required: true, verifyField: "name" },
        ]
      },
      {
        title: "New Name",
        fields: [
          { name: "newNameEn", label: "New Name (English)", type: "text", required: true },
          { name: "newNameTh", label: "New Name (Thai)", type: "text", required: false },
          { name: "reason", label: "Reason for Name Change", type: "select", options: ["Marriage", "Divorce", "Legal Name Change", "Correction", "Other"], required: true },
          { name: "legalDoc", label: "Legal Document (e.g., marriage certificate)", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: true },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 12. WITHDRAWAL REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "withdrawal",
    emailVerify: true, // OTP verification via email before submit
    title: "Withdrawal Request",
    category: "request",
    icon: "🚪",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "programName", label: "Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Withdrawal Details",
        fields: [
          { name: "effectiveDate", label: "Requested Effective Date", type: "date", required: true },
          { name: "reason", label: "Reason for Withdrawal", type: "select", options: ["Personal reasons", "Financial difficulty", "Transferred to another institution", "Health issues", "Employment conflict", "Dissatisfaction with program", "Other"], required: true },
          { name: "details", label: "Additional Details", type: "textarea", required: false, rows: 4 },
          { name: "refundRequested", label: "Request a refund (if applicable)", type: "checkbox", required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 13. RE-ENROLLMENT REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "re-enrollment",
    title: "Re-enrollment Request",
    category: "academic",
    icon: "🔙",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "programName", label: "Previous Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Re-enrollment Details",
        fields: [
          { name: "lastAttendedDate", label: "Last Date of Attendance", type: "date", required: true },
          { name: "reasonForLeaving", label: "Reason for Previous Departure", type: "textarea", required: true, rows: 3 },
          { name: "preferredIntake", label: "Preferred Intake", type: "select", options: ["January", "May", "September"], required: true },
          { name: "sameProgram", label: "Same Program", type: "radio", options: ["Yes, same program", "No, different program"], required: true },
          { name: "newProgramId", label: "New Program (if different)", type: "program-select", required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 14. ACCOMMODATION REQUEST (requires login)
  // ──────────────────────────────────────────
  {
    id: "accommodation-request",
    title: "Accommodation / Special Needs Request",
    category: "support",
    icon: "♿",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
        ]
      },
      {
        title: "Accommodation Details",
        fields: [
          { name: "accommodationType", label: "Type of Accommodation", type: "select", options: ["Extended exam time", "Alternative exam format", "Note-taking assistance", "Accessible seating", "Assistive technology", "Other"], required: true },
          { name: "description", label: "Description of Need", type: "textarea", required: true, rows: 4 },
          { name: "medicalDoc", label: "Medical Documentation", type: "file", accept: "image/*,.pdf", maxSizeMB: 5, required: false },
        ]
      }
    ]
  },

  // ──────────────────────────────────────────
  // 15. PARTNER APPLICATION (public)
  // ──────────────────────────────────────────
  {
    id: "partner-application",
    title: "Partner / Agency Application",
    category: "application",
    icon: "🤝",
    requiresAuth: false,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your partner application has been submitted. Our partnership team will review and contact you.",
    sections: [
      {
        title: "Organization Information",
        fields: [
          { name: "orgName", label: "Organization Name", type: "text", required: true },
          { name: "orgType", label: "Organization Type", type: "select", options: ["Education Agency", "Corporate Training", "Government", "NGO", "University", "Other"], required: true },
          { name: "country", label: "Country", type: "text", required: true },
          { name: "website", label: "Website", type: "text", required: false },
        ]
      },
      {
        title: "Contact Person",
        fields: [
          { name: "contactName", label: "Contact Person Name", type: "text", required: true },
          { name: "contactEmail", label: "Email", type: "email", required: true },
          { name: "contactPhone", label: "Phone", type: "tel", required: true },
          { name: "contactPosition", label: "Position / Title", type: "text", required: false },
        ]
      },
      {
        title: "Partnership Details",
        fields: [
          { name: "partnershipType", label: "Partnership Interest", type: "select", options: ["Student Recruitment", "Corporate Training", "Research Collaboration", "Joint Program", "Other"], required: true },
          { name: "expectedStudents", label: "Expected Number of Students Per Year", type: "number", required: false, min: 0 },
          { name: "notes", label: "Additional Notes", type: "textarea", required: false, rows: 4 },
        ]
      }
    ]
  },
];

// ════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ════════════════════════════════════════════════════════════════

/** Get form config by ID */
export const getFormConfig = (formId) => FORM_CONFIGS.find(f => f.id === formId);

/** Get all public forms (no login needed) */
export const getPublicForms = () => FORM_CONFIGS.filter(f => !f.requiresAuth);

/** Get forms available to a specific role */
export const getFormsForRole = (role) => FORM_CONFIGS.filter(f => {
  if (!f.requiresAuth) return true;
  if (!f.allowedRoles) return true;
  return f.allowedRoles.includes(role);
});

/** Get forms by category */
export const getFormsByCategory = (category) => FORM_CONFIGS.filter(f => f.category === category);

/** Generate a submission ID */
export const generateSubmissionId = () => {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SUB-${ts}-${rnd}`;
};
