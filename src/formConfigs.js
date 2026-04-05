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
  application: { label: "Applications", labelTh: "ใบสมัคร", icon: "📋", color: "#3B82F6" },
  request:     { label: "Requests",     labelTh: "คำร้อง",   icon: "📝", color: "#8B5CF6" },
  academic:    { label: "Academic",     labelTh: "วิชาการ",  icon: "🎓", color: "#10B981" },
  hr:          { label: "HR",           labelTh: "บุคลากร",  icon: "👤", color: "#F59E0B" },
  support:     { label: "Support",      labelTh: "สนับสนุน", icon: "🛠️", color: "#EF4444" },
};

// ════════════════════════════════════════════════════════════════
// STATUS DEFINITIONS
// ════════════════════════════════════════════════════════════════
export const FORM_STATUSES = {
  new:        { label: "New",        labelTh: "ใหม่",           color: "#3B82F6", bg: "rgba(59,130,246,0.1)" },
  reviewing:  { label: "Reviewing",  labelTh: "กำลังพิจารณา",  color: "#F59E0B", bg: "rgba(245,158,11,0.1)" },
  approved:   { label: "Approved",   labelTh: "อนุมัติ",        color: "#10B981", bg: "rgba(16,185,129,0.1)" },
  rejected:   { label: "Rejected",   labelTh: "ไม่อนุมัติ",     color: "#EF4444", bg: "rgba(239,68,68,0.1)" },
  converted:  { label: "Converted",  labelTh: "แปลงแล้ว",      color: "#8B5CF6", bg: "rgba(139,92,246,0.1)" },
  completed:  { label: "Completed",  labelTh: "เสร็จสิ้น",     color: "#6B7280", bg: "rgba(107,114,128,0.1)" },
  cancelled:  { label: "Cancelled",  labelTh: "ยกเลิก",        color: "#9CA3AF", bg: "rgba(156,163,175,0.1)" },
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
    titleTh: "ใบสมัครนักศึกษา",
    category: "application",
    icon: "🎓",
    requiresAuth: false,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your application has been submitted successfully! We will review and contact you shortly.",
    successMessageTh: "ส่งใบสมัครเรียบร้อยแล้ว! เราจะตรวจสอบและติดต่อกลับโดยเร็ว",
    convertTo: "student", // can convert to student record
    sections: [
      {
        title: "Personal Information", titleTh: "ข้อมูลส่วนตัว",
        fields: [
          { name: "fullNameEn", label: "Full Name (English)", labelTh: "ชื่อ-นามสกุล (อังกฤษ)", type: "text", required: true, placeholder: "John Smith" },
          { name: "fullNameTh", label: "Full Name (Thai)", labelTh: "ชื่อ-นามสกุล (ไทย)", type: "text", required: false, placeholder: "สมชาย ใจดี" },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "phone", label: "Phone", labelTh: "โทรศัพท์", type: "tel", required: true },
          { name: "dob", label: "Date of Birth", labelTh: "วันเกิด", type: "date", required: true },
          { name: "gender", label: "Gender", labelTh: "เพศ", type: "select", options: ["Male", "Female", "Other"], required: true },
          { name: "nationality", label: "Nationality", labelTh: "สัญชาติ", type: "text", required: true },
          { name: "passportNo", label: "Passport / ID Number", labelTh: "หมายเลขพาสปอร์ต / บัตรประชาชน", type: "text", required: true },
          { name: "address", label: "Address", labelTh: "ที่อยู่", type: "textarea", required: true, rows: 3 },
        ]
      },
      {
        title: "Program Selection", titleTh: "เลือกหลักสูตร",
        fields: [
          { name: "programId", label: "Program", labelTh: "หลักสูตร", type: "program-select", required: true },
          { name: "intake", label: "Preferred Intake", labelTh: "รอบที่ต้องการเข้าเรียน", type: "select", options: ["January", "May", "September"], required: true },
          { name: "referralSource", label: "How did you hear about us?", labelTh: "ทราบข่าวจากช่องทางไหน", type: "select", options: ["Website", "Social Media", "Friend/Family", "Agency/Partner", "Other"], required: false },
          { name: "agencyId", label: "Referred by Partner (if any)", labelTh: "พาร์ทเนอร์ผู้แนะนำ (ถ้ามี)", type: "agency-select", required: false },
        ]
      },
      {
        title: "Supporting Documents", titleTh: "เอกสารประกอบ",
        description: "Upload supporting documents. Accepted formats: JPG, PNG, PDF (max 2MB each)",
        descriptionTh: "อัปโหลดเอกสาร รองรับ JPG, PNG, PDF (ไม่เกิน 2MB ต่อไฟล์)",
        fields: [
          { name: "photo", label: "Passport Photo", labelTh: "รูปถ่าย", type: "file", accept: "image/*", maxSizeMB: 2, required: false },
          { name: "idCopy", label: "ID / Passport Copy", labelTh: "สำเนาบัตรประชาชน / พาสปอร์ต", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
          { name: "transcript", label: "Previous Transcript", labelTh: "ใบแสดงผลการเรียน", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
        ]
      },
      {
        title: "Additional Information", titleTh: "ข้อมูลเพิ่มเติม",
        fields: [
          { name: "motivation", label: "Why do you want to join this program?", labelTh: "เหตุผลที่ต้องการเข้าร่วมหลักสูตร", type: "textarea", required: false, rows: 4 },
          { name: "specialNeeds", label: "Any special requirements?", labelTh: "มีความต้องการพิเศษหรือไม่?", type: "textarea", required: false, rows: 2 },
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
    titleTh: "ใบสมัครอาจารย์",
    category: "application",
    icon: "👨‍🏫",
    requiresAuth: false,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your instructor application has been submitted. Our academic team will review your qualifications.",
    successMessageTh: "ส่งใบสมัครอาจารย์เรียบร้อย ทีมวิชาการจะตรวจสอบคุณสมบัติของท่าน",
    sections: [
      {
        title: "Personal Information", titleTh: "ข้อมูลส่วนตัว",
        fields: [
          { name: "fullNameEn", label: "Full Name (English)", type: "text", required: true },
          { name: "fullNameTh", label: "Full Name (Thai)", labelTh: "ชื่อ-นามสกุล (ไทย)", type: "text", required: false },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "phone", label: "Phone", type: "tel", required: true },
          { name: "dob", label: "Date of Birth", type: "date", required: false },
          { name: "nationality", label: "Nationality", type: "text", required: true },
        ]
      },
      {
        title: "Qualifications", titleTh: "คุณสมบัติ",
        fields: [
          { name: "highestDegree", label: "Highest Degree", labelTh: "วุฒิการศึกษาสูงสุด", type: "select", options: ["Bachelor's", "Master's", "Doctorate/PhD", "Professional Certification"], required: true },
          { name: "degreeField", label: "Field of Study", labelTh: "สาขาวิชา", type: "text", required: true },
          { name: "university", label: "University/Institution", labelTh: "สถาบัน", type: "text", required: true },
          { name: "yearsExperience", label: "Years of Teaching Experience", labelTh: "ประสบการณ์สอน (ปี)", type: "number", required: true, min: 0, max: 50 },
          { name: "industryExperience", label: "Industry Experience (years)", labelTh: "ประสบการณ์ในอุตสาหกรรม (ปี)", type: "number", required: false, min: 0, max: 50 },
          { name: "specializations", label: "Areas of Specialization", labelTh: "สาขาความเชี่ยวชาญ", type: "textarea", required: true, rows: 3, placeholder: "e.g., Strategic Management, Digital Marketing, Financial Analysis" },
        ]
      },
      {
        title: "Teaching Preferences", titleTh: "ความต้องการด้านการสอน",
        fields: [
          { name: "preferredPrograms", label: "Preferred Programs to Teach", labelTh: "หลักสูตรที่ต้องการสอน", type: "textarea", required: false, rows: 2 },
          { name: "availability", label: "Availability", labelTh: "ช่วงเวลาที่สะดวก", type: "select", options: ["Full-time", "Part-time (Weekdays)", "Part-time (Weekends)", "Online Only", "Flexible"], required: true },
          { name: "onlineTeaching", label: "Comfortable with online teaching?", labelTh: "สอนออนไลน์ได้หรือไม่?", type: "radio", options: ["Yes", "No", "Prefer hybrid"], required: true },
        ]
      },
      {
        title: "Documents", titleTh: "เอกสารประกอบ",
        fields: [
          { name: "cv", label: "CV / Resume", labelTh: "ประวัติย่อ (CV)", type: "file", accept: ".pdf,.doc,.docx,image/*", maxSizeMB: 5, required: false },
          { name: "certificates", label: "Certificates / Credentials", labelTh: "ใบประกาศนียบัตร / ใบรับรอง", type: "file", accept: ".pdf,image/*", maxSizeMB: 5, required: false },
          { name: "additionalNotes", label: "Additional Notes", labelTh: "หมายเหตุเพิ่มเติม", type: "textarea", required: false, rows: 3 },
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
    titleTh: "ใบขอจบการศึกษา",
    category: "academic",
    icon: "🎓",
    requiresAuth: false,
    verifyIdentity: true,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your graduation request has been submitted for review.",
    successMessageTh: "ส่งใบขอจบการศึกษาเรียบร้อย รอการพิจารณา",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", labelTh: "รหัสนักศึกษา", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", labelTh: "ชื่อ-นามสกุล", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "programName", label: "Program", labelTh: "หลักสูตร", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Graduation Details", titleTh: "รายละเอียดการจบ",
        fields: [
          { name: "expectedDate", label: "Expected Graduation Date", labelTh: "วันที่คาดว่าจะจบ", type: "date", required: true },
          { name: "completedAllUnits", label: "I have completed all required units", labelTh: "ฉันเรียนครบทุกวิชาแล้ว", type: "checkbox", required: true },
          { name: "outstandingFees", label: "I have no outstanding fees", labelTh: "ไม่มีค่าใช้จ่ายค้างชำระ", type: "checkbox", required: true },
          { name: "nameDiploma", label: "Name as it should appear on diploma", labelTh: "ชื่อที่ต้องการให้ปรากฏบนใบปริญญา", type: "text", required: true },
          { name: "mailingAddress", label: "Diploma mailing address", labelTh: "ที่อยู่สำหรับจัดส่งใบปริญญา", type: "textarea", required: true, rows: 3 },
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
    titleTh: "ใบคำร้องขอลาพักการเรียน",
    category: "request",
    icon: "🏖️",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "programName", label: "Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Leave Details", titleTh: "รายละเอียดการลา",
        fields: [
          { name: "leaveType", label: "Leave Type", labelTh: "ประเภทการลา", type: "select", options: ["Medical", "Personal", "Financial", "Other"], required: true },
          { name: "startDate", label: "Start Date", labelTh: "วันที่เริ่ม", type: "date", required: true },
          { name: "endDate", label: "Expected Return Date", labelTh: "วันที่คาดว่าจะกลับ", type: "date", required: true },
          { name: "reason", label: "Reason for Leave", labelTh: "เหตุผล", type: "textarea", required: true, rows: 4 },
          { name: "supportingDoc", label: "Supporting Document", labelTh: "เอกสารประกอบ", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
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
    titleTh: "แจ้งปัญหา / คำร้องทั่วไป",
    category: "support",
    icon: "🛠️",
    requiresAuth: false,
    verifyIdentity: true,
    workflow: "notify",
    sections: [
      {
        title: "Request Details", titleTh: "รายละเอียดคำร้อง",
        fields: [
          { name: "fullName", label: "Your Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "category", label: "Category", labelTh: "หมวดหมู่", type: "select", options: ["IT Support", "Account Issue", "Payment Issue", "Academic Query", "Facility", "Other"], required: true },
          { name: "priority", label: "Priority", labelTh: "ความเร่งด่วน", type: "radio", options: ["Low", "Medium", "High", "Urgent"], required: true },
          { name: "subject", label: "Subject", labelTh: "หัวข้อ", type: "text", required: true },
          { name: "description", label: "Description", labelTh: "รายละเอียด", type: "textarea", required: true, rows: 5 },
          { name: "attachment", label: "Attachment (screenshot, etc.)", labelTh: "ไฟล์แนบ (ภาพหน้าจอ ฯลฯ)", type: "file", accept: "image/*,.pdf", maxSizeMB: 5, required: false },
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
    titleTh: "ใบคำร้องขอเปลี่ยนหลักสูตร",
    category: "academic",
    icon: "🔄",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "currentProgram", label: "Current Program", labelTh: "หลักสูตรปัจจุบัน", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Transfer Details", titleTh: "รายละเอียดการเปลี่ยน",
        fields: [
          { name: "newProgramId", label: "New Program", labelTh: "หลักสูตรใหม่", type: "program-select", required: true },
          { name: "reason", label: "Reason for Change", labelTh: "เหตุผล", type: "textarea", required: true, rows: 4 },
          { name: "effectiveDate", label: "Preferred Effective Date", labelTh: "วันที่ต้องการให้มีผล", type: "date", required: true },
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
    titleTh: "ใบคำร้องขอเอกสาร / ใบรับรอง",
    category: "request",
    icon: "📄",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
        ]
      },
      {
        title: "Document Request", titleTh: "เอกสารที่ต้องการ",
        fields: [
          { name: "documentType", label: "Document Type", labelTh: "ประเภทเอกสาร", type: "select", options: ["Enrollment Certification", "Transcript", "Letter of Good Standing", "Completion Certificate", "Other"], required: true },
          { name: "copies", label: "Number of Copies", labelTh: "จำนวนฉบับ", type: "number", required: true, min: 1, max: 10 },
          { name: "language", label: "Language", labelTh: "ภาษา", type: "select", options: ["English", "Thai", "Both"], required: true },
          { name: "purpose", label: "Purpose", labelTh: "วัตถุประสงค์", type: "text", required: false },
          { name: "deliveryMethod", label: "Delivery Method", labelTh: "วิธีรับเอกสาร", type: "radio", options: ["Pick up at office", "Mail to address", "Email (digital copy)"], required: true },
          { name: "mailingAddress", label: "Mailing Address (if applicable)", labelTh: "ที่อยู่จัดส่ง (ถ้ามี)", type: "textarea", required: false, rows: 2, showIf: { field: "deliveryMethod", value: "Mail to address" } },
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
    titleTh: "ใบคำร้องขอคืนเงิน",
    category: "request",
    icon: "💰",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
        ]
      },
      {
        title: "Refund Details", titleTh: "รายละเอียดการขอคืนเงิน",
        fields: [
          { name: "refundType", label: "Refund Type", labelTh: "ประเภท", type: "select", options: ["Tuition Fee", "Application Fee", "Material Fee", "Other"], required: true },
          { name: "amount", label: "Amount Requested", labelTh: "จำนวนเงิน", type: "text", required: true, placeholder: "e.g., 15,000 THB" },
          { name: "paymentDate", label: "Original Payment Date", labelTh: "วันที่ชำระเงิน", type: "date", required: true },
          { name: "reason", label: "Reason for Refund", labelTh: "เหตุผล", type: "textarea", required: true, rows: 4 },
          { name: "bankName", label: "Bank Name", labelTh: "ธนาคาร", type: "text", required: true },
          { name: "bankAccount", label: "Account Number", labelTh: "เลขบัญชี", type: "text", required: true },
          { name: "accountName", label: "Account Holder Name", labelTh: "ชื่อบัญชี", type: "text", required: true },
          { name: "receipt", label: "Payment Receipt", labelTh: "ใบเสร็จ", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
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
    titleTh: "ข้อร้องเรียน / ข้อเสนอแนะ",
    category: "support",
    icon: "💬",
    requiresAuth: false,
    verifyIdentity: true,
    workflow: "notify",
    sections: [
      {
        title: "Feedback Details", titleTh: "รายละเอียด",
        fields: [
          { name: "fullName", label: "Your Name", type: "text", required: true, verifyField: "name" },
          { name: "email", label: "Email", type: "email", required: true, verifyField: "email" },
          { name: "type", label: "Type", labelTh: "ประเภท", type: "radio", options: ["Complaint", "Suggestion", "Compliment", "General Feedback"], required: true },
          { name: "relatedTo", label: "Related To", labelTh: "เกี่ยวกับ", type: "select", options: ["Course/Program", "Instructor", "Facility", "Administration", "IT/System", "Finance", "Other"], required: true },
          { name: "subject", label: "Subject", labelTh: "หัวข้อ", type: "text", required: true },
          { name: "description", label: "Description", labelTh: "รายละเอียด", type: "textarea", required: true, rows: 5 },
          { name: "anonymous", label: "Submit anonymously", labelTh: "ส่งโดยไม่ระบุชื่อ", type: "checkbox", required: false },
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
    titleTh: "ใบคำร้องขอขยายเวลาส่งงาน",
    category: "academic",
    icon: "⏰",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
        ]
      },
      {
        title: "Extension Details", titleTh: "รายละเอียด",
        fields: [
          { name: "unitName", label: "Unit / Course Name", labelTh: "ชื่อวิชา", type: "text", required: true },
          { name: "assignmentName", label: "Assignment Name", labelTh: "ชื่อชิ้นงาน", type: "text", required: true },
          { name: "originalDeadline", label: "Original Deadline", labelTh: "กำหนดส่งเดิม", type: "date", required: true },
          { name: "requestedDeadline", label: "Requested New Deadline", labelTh: "กำหนดส่งใหม่ที่ต้องการ", type: "date", required: true },
          { name: "reason", label: "Reason", labelTh: "เหตุผล", type: "textarea", required: true, rows: 4 },
          { name: "evidence", label: "Supporting Evidence", labelTh: "หลักฐาน", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: false },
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
    titleTh: "ใบคำร้องเปลี่ยนชื่อ-นามสกุล",
    category: "request",
    icon: "✏️",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Current Information", titleTh: "ข้อมูลปัจจุบัน",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "currentName", label: "Current Name", labelTh: "ชื่อปัจจุบัน", type: "text", required: true, verifyField: "name" },
        ]
      },
      {
        title: "New Name", titleTh: "ชื่อใหม่",
        fields: [
          { name: "newNameEn", label: "New Name (English)", labelTh: "ชื่อใหม่ (อังกฤษ)", type: "text", required: true },
          { name: "newNameTh", label: "New Name (Thai)", labelTh: "ชื่อใหม่ (ไทย)", type: "text", required: false },
          { name: "reason", label: "Reason for Name Change", labelTh: "เหตุผล", type: "select", options: ["Marriage", "Divorce", "Legal Name Change", "Correction", "Other"], required: true },
          { name: "legalDoc", label: "Legal Document (e.g., marriage certificate)", labelTh: "เอกสารทางกฎหมาย", type: "file", accept: "image/*,.pdf", maxSizeMB: 2, required: true },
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
    titleTh: "ใบคำร้องขอลาออก",
    category: "request",
    icon: "🚪",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "programName", label: "Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Withdrawal Details", titleTh: "รายละเอียด",
        fields: [
          { name: "effectiveDate", label: "Requested Effective Date", labelTh: "วันที่ต้องการให้มีผล", type: "date", required: true },
          { name: "reason", label: "Reason for Withdrawal", labelTh: "เหตุผลในการลาออก", type: "select", options: ["Personal reasons", "Financial difficulty", "Transferred to another institution", "Health issues", "Employment conflict", "Dissatisfaction with program", "Other"], required: true },
          { name: "details", label: "Additional Details", labelTh: "รายละเอียดเพิ่มเติม", type: "textarea", required: false, rows: 4 },
          { name: "refundRequested", label: "Request a refund (if applicable)", labelTh: "ต้องการขอคืนเงินหรือไม่", type: "checkbox", required: false },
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
    titleTh: "ใบคำร้องขอกลับเข้าเรียน",
    category: "academic",
    icon: "🔙",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
          { name: "programName", label: "Previous Program", type: "text", required: true, verifyField: "program" },
        ]
      },
      {
        title: "Re-enrollment Details", titleTh: "รายละเอียด",
        fields: [
          { name: "lastAttendedDate", label: "Last Date of Attendance", labelTh: "วันที่เรียนล่าสุด", type: "date", required: true },
          { name: "reasonForLeaving", label: "Reason for Previous Departure", labelTh: "เหตุผลที่ออกก่อนหน้า", type: "textarea", required: true, rows: 3 },
          { name: "preferredIntake", label: "Preferred Intake", labelTh: "รอบที่ต้องการกลับเข้าเรียน", type: "select", options: ["January", "May", "September"], required: true },
          { name: "sameProgram", label: "Same Program", labelTh: "หลักสูตรเดิม", type: "radio", options: ["Yes, same program", "No, different program"], required: true },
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
    titleTh: "ใบคำร้องขอสิ่งอำนวยความสะดวกพิเศษ",
    category: "support",
    icon: "♿",
    requiresAuth: false,
    verifyIdentity: true, // email + ref number verification
    workflow: "approval",
    sections: [
      {
        title: "Student Information", titleTh: "ข้อมูลนักศึกษา",
        fields: [
          { name: "studentId", label: "Student ID", type: "text", required: true, verifyField: "studentId" },
          { name: "fullName", label: "Full Name", type: "text", required: true, verifyField: "name" },
        ]
      },
      {
        title: "Accommodation Details", titleTh: "รายละเอียด",
        fields: [
          { name: "accommodationType", label: "Type of Accommodation", labelTh: "ประเภท", type: "select", options: ["Extended exam time", "Alternative exam format", "Note-taking assistance", "Accessible seating", "Assistive technology", "Other"], required: true },
          { name: "description", label: "Description of Need", labelTh: "อธิบายความต้องการ", type: "textarea", required: true, rows: 4 },
          { name: "medicalDoc", label: "Medical Documentation", labelTh: "เอกสารทางการแพทย์", type: "file", accept: "image/*,.pdf", maxSizeMB: 5, required: false },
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
    titleTh: "ใบสมัครพาร์ทเนอร์",
    category: "application",
    icon: "🤝",
    requiresAuth: false,
    workflow: "approval",
    notifyEmail: "admin@advex.ac.th",
    successMessage: "Your partner application has been submitted. Our partnership team will review and contact you.",
    successMessageTh: "ส่งใบสมัครพาร์ทเนอร์เรียบร้อย ทีมพาร์ทเนอร์ชิพจะตรวจสอบและติดต่อกลับ",
    sections: [
      {
        title: "Organization Information", titleTh: "ข้อมูลองค์กร",
        fields: [
          { name: "orgName", label: "Organization Name", labelTh: "ชื่อองค์กร", type: "text", required: true },
          { name: "orgType", label: "Organization Type", labelTh: "ประเภท", type: "select", options: ["Education Agency", "Corporate Training", "Government", "NGO", "University", "Other"], required: true },
          { name: "country", label: "Country", labelTh: "ประเทศ", type: "text", required: true },
          { name: "website", label: "Website", type: "text", required: false },
        ]
      },
      {
        title: "Contact Person", titleTh: "ผู้ติดต่อ",
        fields: [
          { name: "contactName", label: "Contact Person Name", labelTh: "ชื่อผู้ติดต่อ", type: "text", required: true },
          { name: "contactEmail", label: "Email", type: "email", required: true },
          { name: "contactPhone", label: "Phone", type: "tel", required: true },
          { name: "contactPosition", label: "Position / Title", labelTh: "ตำแหน่ง", type: "text", required: false },
        ]
      },
      {
        title: "Partnership Details", titleTh: "รายละเอียดการเป็นพาร์ทเนอร์",
        fields: [
          { name: "partnershipType", label: "Partnership Interest", labelTh: "ประเภทพาร์ทเนอร์ชิพที่สนใจ", type: "select", options: ["Student Recruitment", "Corporate Training", "Research Collaboration", "Joint Program", "Other"], required: true },
          { name: "expectedStudents", label: "Expected Number of Students Per Year", labelTh: "จำนวนนักศึกษาต่อปีที่คาด", type: "number", required: false, min: 0 },
          { name: "notes", label: "Additional Notes", labelTh: "หมายเหตุ", type: "textarea", required: false, rows: 4 },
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
