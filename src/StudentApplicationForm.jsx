// StudentApplicationForm.jsx — Public admission application form
// Extracted from App.jsx — self-contained, no dependency on App.jsx internals
import { useState, useEffect, useRef } from "react";
import { LOGO_BLUE } from "./logos.js";

// Stripe publishable keys (also used in App.jsx — duplicated here for isolation)
const STRIPE_HK_PK = localStorage.getItem("stripePk") || "";
const STRIPE_TH_PK = "pk_live_51OGzYtE9jVF3WdmlpJSPdinHa6yZBM4Dj4hwiBDHRRXsou6SZXNqTsOXXivzsSVKyi9eUvc1dRPQnW0FRg4zgOlU00xKDlM2n1";

// ── Reusable field wrapper (extracted from App.jsx) ──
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

export default function StudentApplicationForm({ programs, awardBodies, billingEntities, onClose }) {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [refNo, setRefNo] = useState("");
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    dobDay: "", dobMonth: "", dobYear: "", gender: "", nationality: "", passport: "", address: "",
    awardBodyId: "", programId: "",
    referrerName: "", referrerEmail: "", referrerPhone: "",
    scholarshipCode: "", howHeard: "",
    docs: {}, photo: null,
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const selectedProgram = programs.find(p => p.id === form.programId);
  const selectedAB = awardBodies.find(a => a.id === selectedProgram?.awardBodyId);
  const docList = (selectedProgram?.requiredDocs && selectedProgram.requiredDocs.length > 0) ? selectedProgram.requiredDocs : (selectedAB?.requiredDocs || []);

  // Payment state
  const [payMethod, setPayMethod] = useState(""); // "card" | "slip"
  const [slipPreview, setSlipPreview] = useState(null);
  const [slipFile, setSlipFile] = useState(null);
  const [payStatus, setPayStatus] = useState("");
  const [thbEquivalent, setThbEquivalent] = useState(null);
  const [usdCharge, setUsdCharge] = useState(null);
  const [processingFee, setProcessingFee] = useState(null);
  const [totalCharge, setTotalCharge] = useState(null);
  const [cardError, setCardError] = useState("");
  const [payLoading, setPayLoading] = useState(false);
  const stripeRef = useRef(null);
  const stripeElRef = useRef(null);
  const cardMountRef = useRef(null);
  const appFee = Number(selectedProgram?.applicationFee || 0);
  const feeCurrency = selectedProgram?.feeCurrency || "HKD";
  const hasFee = appFee > 0;

  // Billing Entity for this program → determines payment gateway
  const appBillingEntity = (billingEntities || []).find(be => be.id === selectedProgram?.billingEntityId) || null;
  const appGateway = appBillingEntity?.gateway || "stripe";
  const appIsThaiStripe = appGateway === "stripe_th" || appBillingEntity?.id === "BE-001";
  const appSurcharge = Number(appBillingEntity?.cardSurcharge || 0);

  // Debug: log what we found (remove after testing)
  if (selectedProgram) {
    console.log("[ApplyForm] program:", selectedProgram?.name, "billingEntityId:", selectedProgram?.billingEntityId, "→ entity:", appBillingEntity?.name, "gateway:", appGateway);
  }

  // Pre-fetch THB equivalent when entering step 5
  useEffect(() => {
    if (step !== 5 || !hasFee || feeCurrency === "THB") return;
    fetch(`https://open.er-api.com/v6/latest/${feeCurrency}`)
      .then(r => r.json())
      .then(data => {
        const rate = data?.rates?.THB;
        if (rate) setThbEquivalent(Math.round(appFee * rate));
      })
      .catch(() => {
        const fallback = { HKD: 4.6, USD: 35.8, GBP: 45.5, MYR: 7.7 };
        const rate = fallback[feeCurrency] || 4.6;
        setThbEquivalent(Math.round(appFee * rate));
      });
  }, [step, feeCurrency, appFee]);

  // Load Stripe.js once
  useEffect(() => {
    if (!document.getElementById("stripe-js-cdn")) {
      const s = document.createElement("script");
      s.id = "stripe-js-cdn";
      s.src = "https://js.stripe.com/v3/";
      document.head.appendChild(s);
    }
  }, []);

  // Mount/unmount Stripe card element when payMethod changes
  useEffect(() => {
    if (payMethod !== "card" || !cardMountRef.current) return;
    let card;
    const initCard = () => {
      if (!window.Stripe) { setTimeout(initCard, 150); return; }
      if (stripeRef.current) return;
      // Choose publishable key: stripe_th or BE-001 → TH key, else HK key
      const isThaiStripe = appBillingEntity?.gateway === "stripe_th" || appBillingEntity?.id === "BE-001";
      const pk = isThaiStripe ? STRIPE_TH_PK : (localStorage.getItem("stripePk") || STRIPE_HK_PK);
      if (!pk) { setCardError("Stripe not configured. Please set Publishable Key in Finance → Settings."); return; }
      const stripe = window.Stripe(pk);
      stripeRef.current = stripe;
      const elements = stripe.elements({ locale: "en" });
      card = elements.create("card", {
        style: {
          base: { fontSize: "16px", color: "#1E293B", fontFamily: "system-ui,sans-serif", "::placeholder": { color: "#94A3B8" } },
          invalid: { color: "#EF4444" }
        }
      });
      card.mount(cardMountRef.current);
      card.on("change", e => setCardError(e.error?.message || ""));
      stripeElRef.current = card;
    };
    initCard();
    return () => { try { if (stripeElRef.current) { stripeElRef.current.unmount(); stripeElRef.current = null; stripeRef.current = null; } } catch(e){} };
  }, [payMethod]);

  const payByCard = async () => {
    if (!stripeRef.current || !stripeElRef.current) { setCardError("Stripe not ready, please wait..."); return; }
    setPayLoading(true); setCardError("");
    try {
      const res = await fetch("/.netlify/functions/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: appFee, currency: feeCurrency.toLowerCase(), description: `Application Fee — ${form.firstName} ${form.lastName}`, email: form.email, billingEntityId: appBillingEntity?.id || "", gateway: appBillingEntity?.gateway || "stripe" })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Cannot create payment. Please try again.");
      }
      const { clientSecret, thbAmount, processingFee: pFee, totalAmount: tAmt, chargedCurrency } = await res.json();
      if (pFee != null) setProcessingFee(pFee);
      if (tAmt != null) setTotalCharge(tAmt);
      const { error, paymentIntent } = await stripeRef.current.confirmCardPayment(clientSecret, {
        payment_method: { card: stripeElRef.current, billing_details: { name: `${form.firstName} ${form.lastName}`, email: form.email } }
      });
      if (error) { setCardError(error.message); setPayLoading(false); return; }
      if (paymentIntent?.status === "succeeded") {
        setPayStatus("paid");
        if (thbAmount) setThbEquivalent(thbAmount);
        await submitWithPayment({ paymentMethod: "stripe_card", paymentIntentId: paymentIntent.id, paymentStatus: "succeeded", amountPaid: tAmt || appFee, currency: chargedCurrency || feeCurrency, thbAmount });
      }
    } catch (e) { setCardError("Payment error: " + e.message); }
    setPayLoading(false);
  };

  const submitWithSlip = async () => {
    if (!slipPreview) { alert("Please upload your bank transfer receipt first"); return; }
    setPayLoading(true);
    await submitWithPayment({ paymentMethod: "bank_transfer_slip", slipFileName: slipFile?.name, slipData: slipPreview, paymentStatus: "slip_uploaded", amountPaid: appFee, currency: feeCurrency });
    setPayLoading(false);
  };

  const payByAirwallex = async () => {
    setPayLoading(true);
    try {
      const totalAmount = appSurcharge > 0 ? appFee * (1 + appSurcharge / 100) : appFee;
      const res = await fetch("/.netlify/functions/create-airwallex-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: totalAmount,
          currency: feeCurrency.toUpperCase(),
          title: `ADVEX Application Fee — ${form.firstName} ${form.lastName}`,
          description: `Program: ${selectedProgram?.name || "N/A"}`,
          reference: `APP-${Date.now()}`,
          studentEmail: form.email,
        })
      });
      const result = await res.json();
      if (!res.ok || !result.paymentUrl) {
        alert("Payment link creation failed: " + (result.error || "Unknown error"));
        setPayLoading(false);
        return;
      }
      await submitWithPayment({
        paymentMethod: "airwallex",
        paymentLinkId: result.paymentLinkId,
        paymentUrl: result.paymentUrl,
        paymentStatus: "pending_redirect",
        amountPaid: totalAmount,
        currency: feeCurrency,
      });
      window.open(result.paymentUrl, "_self");
    } catch (err) {
      alert("Payment error: " + err.message);
      setPayLoading(false);
    }
  };

  const validate = (s) => {
    const e = {};
    if (s === 1) {
      if (!form.programId) e.programId = "Please select a program";
    }
    if (s === 2) {
      if (!form.firstName.trim()) e.firstName = "Required";
      if (!form.lastName.trim()) e.lastName = "Required";
      if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email)) e.email = "Valid email required";
      if (!form.phone.trim()) e.phone = "Required";
      if (!form.dobDay || !form.dobMonth || !form.dobYear) e.dob = "Date of birth is required";
      if (!form.gender) e.gender = "Required";
    }
    if (s === 3) {
      if (!form.docs["photo_portrait"]) e.photo_portrait = "Photo portrait is required";
      if (!form.docs["id_card"]) e.id_card = "ID Card / Passport copy is required";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (validate(step)) setStep(s => s + 1); };
  const back = () => { setErrors({}); setStep(s => s - 1); };

  // File upload via Google Drive (public upload not available — store as base64 metadata note)
  const [uploadedFiles, setUploadedFiles] = useState({});
  const [otherDocName, setOtherDocName] = useState("");
  const handleFileSelect = (docId, file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { alert(file.name + " exceeds 10MB"); return; }
    setUploadedFiles(u => ({ ...u, [docId]: { name: file.name, size: file.size } }));
    const reader = new FileReader();
    reader.onload = ev => {
      set("docs", { ...form.docs, [docId]: { name: file.name, size: file.size, data: ev.target.result, uploadedAt: new Date().toISOString() } });
      if (docId === "photo_portrait") set("photo", ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  const submitWithPayment = async (paymentData = {}) => {
    setSubmitting(true);
    const ref = "APP-" + Date.now().toString(36).toUpperCase().slice(-6);
    setRefNo(ref);

    const dob = (form.dobYear && form.dobMonth && form.dobDay)
      ? [form.dobYear, String(form.dobMonth).padStart(2,"0"), String(form.dobDay).padStart(2,"0")].join("-")
      : "";

    // 1. Build the full application record (including slipData for Blobs)
    const newApplication = {
      id: ref,
      ref,
      status: "new",
      submittedAt: new Date().toISOString(),
      // Personal
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      phone: form.phone,
      dob,
      gender: form.gender,
      nationality: form.nationality || "",
      passport: form.passport || "",
      address: form.address || "",
      photo: form.docs?.photo_portrait?.data || form.photo || null,
      // Program
      programId: form.programId,
      programName: selectedProgram?.name || "",
      awardBodyId: selectedAB?.id || "",
      awardBodyName: selectedAB?.name || "",
      intake: form.intake || "",
      // Partner / referral
      agencyName: form.referrerName || "",
      referrerName: form.referrerName || "",
      referrerEmail: form.referrerEmail || "",
      referrerPhone: form.referrerPhone || "",
      scholarshipCode: form.scholarshipCode || "",
      howHeard: form.howHeard || "",
      // Documents (names only — base64 stored separately if needed)
      docs: form.docs || {},
      // Payment
      paymentMethod: paymentData.paymentMethod || "none",
      paymentStatus: paymentData.paymentStatus || "",
      paymentIntentId: paymentData.paymentIntentId || "",
      amountPaid: paymentData.amountPaid || 0,
      paymentCurrency: paymentData.currency || "",
      thbEquivalent: paymentData.thbAmount || "",
      // Bank transfer slip — stored as base64 in the application record
      slipData: paymentData.slipData || null,
      slipFileName: paymentData.slipFileName || null,
    };

    // 2. Write directly to Netlify Blobs via data function (atomic update)
    try {
      const readRes = await fetch("/.netlify/functions/data", { method: "GET" });
      if (readRes.ok) {
        const currentData = await readRes.json();
        const updatedData = {
          ...currentData,
          applications: [...(currentData.applications || []), newApplication],
        };
        await fetch("/.netlify/functions/data", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatedData),
        });
      }
    } catch (e) {
      console.warn("Direct Blobs write error (non-fatal):", e);
    }

    // 3. Also post to Netlify Forms for email notification (text fields only)
    try {
      const body = new URLSearchParams({
        "form-name": "student-application",
        ref,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        dob,
        gender: form.gender,
        nationality: form.nationality || "",
        passport: form.passport || "",
        address: form.address || "",
        programId: form.programId,
        programName: selectedProgram?.name || "",
        awardBodyId: selectedAB?.id || "",
        awardBodyName: selectedAB?.name || "",
        intake: form.intake || "",
        referrerName: form.referrerName || "",
        referrerEmail: form.referrerEmail || "",
        referrerPhone: form.referrerPhone || "",
        scholarshipCode: form.scholarshipCode || "",
        howHeard: form.howHeard || "",
        docCount: String(Object.keys(form.docs || {}).length),
        submittedAt: new Date().toISOString(),
        paymentMethod: paymentData.paymentMethod || "none",
        paymentStatus: paymentData.paymentStatus || "",
        paymentIntentId: paymentData.paymentIntentId || "",
        amountPaid: String(paymentData.amountPaid || 0),
        paymentCurrency: paymentData.currency || "",
        thbEquivalent: String(paymentData.thbAmount || ""),
        slipFileName: paymentData.slipFileName || "",
      });
      await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
    } catch (e) {
      console.warn("Netlify Forms submit error (non-fatal):", e);
    }

    setSubmitting(false);
    setSubmitted(true);
  };
  // Alias for no-fee submissions
  const submit = () => submitWithPayment();



  const stepLabels = ["Program", "Personal Info", "Documents", "Review", "Payment"];

  // ── SUCCESS ──
  if (submitted) return (
    <div style={{ minHeight: "100vh", background: "#F0F4FF", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 20px" }}>
      <img src={LOGO_BLUE} alt="ADVEX" style={{ width: 200, marginBottom: 32 }} />
      <div style={{ background: "#fff", borderRadius: 16, padding: "48px 40px", maxWidth: 500, width: "100%", textAlign: "center", boxShadow: "0 8px 40px rgba(0,0,0,0.1)" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#F0FDF4", border: "2px solid #A7F3D0", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 700, color: "#1E293B", marginBottom: 10 }}>Application Submitted!</h2>
        <p style={{ fontSize: 14, color: "#64748B", lineHeight: 1.7, marginBottom: 4 }}>
          Thank you, <strong style={{ color: "#1E293B" }}>{form.firstName}</strong>. Our admissions team will review your application and contact you at <strong style={{ color: "#1E293B" }}>{form.email}</strong> within 2–3 business days.
        </p>
        <div style={{ display: "inline-block", margin: "16px auto", padding: "10px 28px", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 10, fontSize: 22, fontWeight: 800, color: "#3B82F6", letterSpacing: 3 }}>{refNo}</div>
        <p style={{ fontSize: 12, color: "#94A3B8" }}>Please save your reference number.</p>
        <div style={{ marginTop: 28, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={onClose} style={{ padding: "10px 24px", background: "#3B82F6", border: "none", borderRadius: 8, color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>Back to Login</button>
          <button onClick={() => { setSubmitted(false); setStep(1); setForm({ firstName:"",lastName:"",email:"",phone:"",dobDay:"",dobMonth:"",dobYear:"",gender:"",nationality:"",passport:"",address:"",programId:"",awardBodyId:"",referrerName:"",referrerEmail:"",referrerPhone:"",scholarshipCode:"",howHeard:"",docs:{},photo:null }); setUploadedFiles({}); }} style={{ padding: "10px 24px", background: "transparent", border: "1px solid #E2E8F0", borderRadius: 8, color: "#64748B", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>New Application</button>
        </div>
      </div>
    </div>
  );

  // ── FULL PAGE FORM ──
  return (
    <div style={{ minHeight: "100vh", background: "#F0F4FF" }}>
      {/* Top bar */}
      <div style={{ background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
        <img src={LOGO_BLUE} alt="ADVEX" style={{ width: 160 }} />
        <button onClick={onClose} style={{ background: "transparent", border: "1px solid #E2E8F0", borderRadius: 8, padding: "6px 16px", fontSize: 13, color: "#64748B", cursor: "pointer", fontFamily: "var(--font-body)" }}>
          ← Back to Login
        </button>
      </div>

      {/* Steps indicator */}
      <div style={{ background: "#fff", borderBottom: "1px solid #E2E8F0", display: "flex" }}>
        {stepLabels.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const active = n === step;
          return (
            <div key={n} style={{ flex: 1, padding: "12px 8px", textAlign: "center", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px", color: done ? "#10B981" : active ? "#3B82F6" : "#94A3B8", borderBottom: `2px solid ${done ? "#10B981" : active ? "#3B82F6" : "transparent"}`, transition: "all 0.2s" }}>
              {done ? "✓ " : `${n}. `}{label}
            </div>
          );
        })}
      </div>

      {/* Form content */}
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "32px 24px 80px" }}>

        {/* ── STEP 1 — Award Body → Program ── */}
        {step === 1 && (() => {
          const selABId = form.awardBodyId || "";
          const selAB = awardBodies.find(a => a.id === selABId);
          const filteredProgs = selABId ? programs.filter(p => p.awardBodyId === selABId) : [];
          const selProg = programs.find(p => p.id === form.programId);
          const docListForAB = (selProg?.requiredDocs && selProg.requiredDocs.length > 0) ? selProg.requiredDocs : (selAB?.requiredDocs || []);
          return (
            <div>
              <div style={{ marginBottom: 24 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>Choose Your Program</h2>
                <p style={{ fontSize: 14, color: "#64748B" }}>First select an Award Body, then choose your program.</p>
              </div>

              {/* 1. Award Body selection */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>Step 1 — Select Award Body</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {awardBodies.filter(ab => ab.status !== "Inactive" && programs.some(p => p.awardBodyId === ab.id)).map(ab => {
                    const sel = selABId === ab.id;
                    return (
                      <div key={ab.id} onClick={() => { set("awardBodyId", ab.id); set("programId", ""); }} style={{ border: `2px solid ${sel?"#3B82F6":"#E2E8F0"}`, borderRadius: 10, padding: "14px 16px", cursor: "pointer", background: sel?"#EFF6FF":"#fff", transition: "all 0.15s", display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ width: 44, height: 44, borderRadius: 8, background: sel?"#EFF6FF":"#F8FAFC", border: `1px solid ${sel?"#BFDBFE":"#E2E8F0"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
                          {ab.logo
                            ? <img src={ab.logo} alt={ab.name} style={{width:"100%",height:"100%",objectFit:"contain",padding:4}} />
                            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={sel?"#3B82F6":"#94A3B8"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6"/><path d="M12 14v7"/><path d="M9 17h6"/></svg>
                          }
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: sel?"#1E40AF":"#1E293B" }}>{ab.name}</div>
                          <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 1 }}>{programs.filter(p=>p.awardBodyId===ab.id).length} program(s)</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {awardBodies.filter(ab => ab.status !== "Inactive" && programs.some(p => p.awardBodyId === ab.id)).length === 0 && (
                  <div style={{ padding: "16px", background: "#F8FAFC", borderRadius: 8, color: "#94A3B8", fontSize: 13, textAlign: "center" }}>No programs configured yet.</div>
                )}
              </div>

              {/* 2. Program selection (shown after AB selected) */}
              {selABId && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>Step 2 — Select Program ({selAB?.name})</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {filteredProgs.length === 0 ? (
                      <div style={{ padding: "16px", background: "#F8FAFC", borderRadius: 8, color: "#94A3B8", fontSize: 13, textAlign: "center" }}>No programs available for this award body.</div>
                    ) : filteredProgs.map(p => {
                      const sel = form.programId === p.id;
                      return (
                        <div key={p.id} onClick={() => set("programId", p.id)} style={{ border: `2px solid ${sel?"#3B82F6":"#E2E8F0"}`, borderRadius: 10, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, background: sel?"#EFF6FF":"#fff", transition: "all 0.15s" }}>
                          <div style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${sel?"#3B82F6":"#CBD5E1"}`, background: sel?"#3B82F6":"transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            {sel && <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#fff" }} />}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 14, fontWeight: 600, color: sel?"#1E3A8A":"#475569" }}>{p.name}</div>
                            <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2 }}>{p.framework}{p.level ? ` · Level ${p.level}` : ""}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {errors.programId && <span style={{ fontSize: 12, color: "#F43F5E", marginTop: 4, display: "block" }}>{errors.programId}</span>}
                </div>
              )}

              {/* 3. Document info box (shown after program selected) */}
              {selABId && form.programId && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ background: "#EFF6FF", border: "1.5px solid #BFDBFE", borderRadius: 10, padding: "16px 18px", marginBottom: 10 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: "#1E40AF", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      Documents to Prepare — {selAB?.name}
                    </div>
                    {docListForAB.length > 0 ? (
                      <ul style={{ paddingLeft: 18, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                        {docListForAB.map((doc, i) => (
                          <li key={i} style={{ fontSize: 13, color: "#1E40AF" }}>
                            <span style={{ fontWeight: 600 }}>{doc.label}</span>
                            {doc.required ? <span style={{ marginLeft: 4, fontSize: 10, background: "rgba(244,63,94,0.12)", color: "#F43F5E", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>Required</span> : <span style={{ marginLeft: 4, fontSize: 10, color: "#94A3B8" }}>(Optional)</span>}
                            {doc.hint && <div style={{ fontSize: 11, color: "#64748B", marginTop: 1 }}>{doc.hint}</div>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div style={{ fontSize: 13, color: "#3B82F6" }}>Our admissions team will contact you with the full document checklist.</div>
                    )}
                  </div>
                  <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "#92400E" }}>
                    📧 If documents are not ready, you can email them later to <strong>admission@advex.ac.th</strong>. Just include your reference number.
                  </div>
                </div>
              )}

              {/* Referrer section */}
              <div style={{ marginBottom: 24, background:"#F8FAFC", border:"1px solid #E2E8F0", borderRadius:12, padding:"16px 18px" }}>
                <div style={{ fontWeight:700, fontSize:13, color:"#475569", marginBottom:14, display:"flex", alignItems:"center", gap:6 }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  Referred by (optional)
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
                  <ApplyField label="Referrer Name">
                    <input style={applyInputStyle} value={form.referrerName} onChange={e=>set("referrerName",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="Agent / advisor name" />
                  </ApplyField>
                  <ApplyField label="Referrer Email">
                    <input style={applyInputStyle} type="email" value={form.referrerEmail} onChange={e=>set("referrerEmail",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="referrer@email.com" />
                  </ApplyField>
                  <div style={{ gridColumn:"1 / -1" }}>
                    <ApplyField label="Referrer Telephone">
                      <input style={applyInputStyle} type="tel" value={form.referrerPhone} onChange={e=>set("referrerPhone",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="+66 81 234 5678" />
                    </ApplyField>
                  </div>
                </div>
              </div>

              {/* Scholarship Code */}
              <div style={{ marginBottom: 24 }}>
                <ApplyField label="Scholarship Code (if any)">
                  <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                    <input style={{...applyInputStyle, flex:1}} value={form.scholarshipCode} onChange={e=>set("scholarshipCode",e.target.value.toUpperCase())} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="e.g. ADVEX2025" />
                    {form.scholarshipCode && (
                      <span style={{ fontSize:12, color:"#10B981", fontWeight:600, background:"#D1FAE5", padding:"4px 10px", borderRadius:6, whiteSpace:"nowrap" }}>✓ Code entered</span>
                    )}
                  </div>
                </ApplyField>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                <button onClick={back} style={{ padding: "12px 24px", background: "transparent", border: "1.5px solid #E2E8F0", borderRadius: 10, color: "#64748B", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>← Back</button>
                <button onClick={next} disabled={!form.programId} style={{ padding: "12px 32px", background: form.programId?"#3B82F6":"#CBD5E1", border: "none", borderRadius: 10, color: "#fff", fontSize: 14, fontWeight: 700, cursor: form.programId?"pointer":"not-allowed", fontFamily: "var(--font-body)" }}>Continue — Documents →</button>
              </div>
            </div>
          );
        })()}

        {/* ── STEP 2 — Personal Info ── */}
        {step === 2 && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>Personal Information</h2>
              <p style={{ fontSize: 14, color: "#64748B" }}>Please fill in your personal details as they appear on your passport or ID.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <ApplyField label="First Name" req error={errors.firstName}>
                <input style={applyInputStyle} value={form.firstName} onChange={e=>set("firstName",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="As on passport" />
              </ApplyField>
              <ApplyField label="Last Name" req error={errors.lastName}>
                <input style={applyInputStyle} value={form.lastName} onChange={e=>set("lastName",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="As on passport" />
              </ApplyField>
              <ApplyField label="Email Address" req error={errors.email}>
                <input style={applyInputStyle} type="email" value={form.email} onChange={e=>set("email",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="your@email.com" />
              </ApplyField>
              <ApplyField label="Phone / WhatsApp" req error={errors.phone}>
                <input style={applyInputStyle} type="tel" value={form.phone} onChange={e=>set("phone",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="+66 81 234 5678" />
              </ApplyField>
              <ApplyField label="Date of Birth" req error={errors.dob}>
                <div style={{ display:"flex", gap:8 }}>
                  <select style={{...applyInputStyle, flex:"0 0 80px", cursor:"pointer"}} value={form.dobDay} onChange={e=>set("dobDay",e.target.value)}>
                    <option value="">DD</option>
                    {Array.from({length:31},(_,i)=>i+1).map(d=><option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}
                  </select>
                  <select style={{...applyInputStyle, flex:"0 0 110px", cursor:"pointer"}} value={form.dobMonth} onChange={e=>set("dobMonth",e.target.value)}>
                    <option value="">MM</option>
                    {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m,i)=>(
                      <option key={i+1} value={i+1}>{m}</option>
                    ))}
                  </select>
                  <select style={{...applyInputStyle, flex:1, cursor:"pointer"}} value={form.dobYear} onChange={e=>set("dobYear",e.target.value)}>
                    <option value="">YYYY</option>
                    {Array.from({length:80},(_,i)=>new Date().getFullYear()-i).map(y=><option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              </ApplyField>
              <ApplyField label="Gender" req error={errors.gender}>
                <select style={{...applyInputStyle, cursor:"pointer"}} value={form.gender} onChange={e=>set("gender",e.target.value)}>
                  <option value="">Select...</option>
                  <option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option>
                </select>
              </ApplyField>
              <ApplyField label="Nationality">
                <input style={applyInputStyle} value={form.nationality} onChange={e=>set("nationality",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="e.g. Thai, Chinese, Indian" />
              </ApplyField>
              <ApplyField label="Passport / ID Number">
                <input style={applyInputStyle} value={form.passport} onChange={e=>set("passport",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="Optional" />
              </ApplyField>
              <div style={{ gridColumn: "1 / -1" }}>
                <ApplyField label="Current Address">
                  <textarea style={{...applyInputStyle, minHeight:80, resize:"vertical"}} value={form.address} onChange={e=>set("address",e.target.value)} onFocus={applyOnFocus} onBlur={applyOnBlur} placeholder="Street, City, Country (optional)" />
                </ApplyField>
              </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    {form.photo ? (
                      <div style={{ position: "relative" }}>
                        <img src={form.photo} alt="Preview" style={{ width: 80, height: 80, borderRadius: 8, objectFit: "cover", border: "1.5px solid #E2E8F0", display: "block" }} />
                        <button type="button" onClick={() => set("photo", null)} style={{ position: "absolute", top: -8, right: -8, width: 20, height: 20, borderRadius: "50%", background: "#F43F5E", border: "none", color: "#fff", fontSize: 10, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
                      </div>
                    ) : (
                      <div style={{ width: 80, height: 80, borderRadius: 8, border: "2px dashed #E2E8F0", background: "#F8FAFC", display: "flex", alignItems: "center", justifyContent: "center", color: "#CBD5E1", fontSize: 32, flexShrink: 0 }}>👤</div>
                    )}
                    <div>
                      <label style={{ display: "inline-block", padding: "9px 20px", background: "#EFF6FF", border: "1.5px solid #BFDBFE", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#3B82F6", cursor: "pointer" }}>
                        {form.photo ? "Change Photo" : "Upload Photo"}
                        <input type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
                          const file = e.target.files[0];
                          if (!file) return;
                          if (file.size > 3 * 1024 * 1024) { alert("Photo must be under 3MB"); return; }
                          const reader = new FileReader();
                          reader.onload = ev => set("photo", ev.target.result);
                          reader.readAsDataURL(file);
                          e.target.value = "";
                        }} />
                      </label>
                      <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 5 }}>JPG or PNG · Max 3MB</div>
                    </div>
                  </div>
                </ApplyField>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
              <button onClick={next} style={{ padding: "12px 32px", background: "#3B82F6", border: "none", borderRadius: 10, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "var(--font-body)" }}>
                Continue — Choose Program →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3 — Documents ── */}
        {step === 3 && (() => {
          // Fixed docs always shown (ID Card = mandatory, Highest Education = optional)
          const fixedDocs = [
            { id: "photo_portrait", label: "Photo Portrait", required: true, hint: "Recent passport-style photo · JPG/PNG · Max 3MB" },
            { id: "id_card", label: "ID Card / Passport Copy", required: true, hint: "Thai nationals: ID card · International: passport scan" },
            { id: "highest_education", label: "Highest Education Certificate / Transcript", required: false, hint: "Degree certificate, diploma, or transcript" },
          ];
          // Program/AB docs — exclude any that overlap with fixed docs
          const fixedIds = new Set(fixedDocs.map(d => d.id));
          const programDocs = docList.filter(d => !fixedIds.has(d.id));
          // Other (custom) docs uploaded by user
          const otherKeys = Object.keys(form.docs).filter(k => k.startsWith("other_"));

          const DocRow = ({ docId, label, hint, required }) => {
            const uploaded = form.docs[docId];
            return (
              <div style={{ border: `1.5px solid ${uploaded ? "#A7F3D0" : required ? "#FCA5A5" : "#E2E8F0"}`, borderRadius: 10, padding: "14px 16px", background: uploaded ? "#F0FDF4" : "#fff", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 36, height: 40, borderRadius: 6, background: uploaded ? "#D1FAE5" : "#EFF6FF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>
                  {uploaded ? "✓" : "📄"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#1E293B" }}>
                    {label}
                    {required && <span style={{ marginLeft: 6, fontSize: 10, background: "rgba(244,63,94,0.12)", color: "#F43F5E", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>Required</span>}
                  </div>
                  <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>{uploaded ? `${uploaded.name} · ${(uploaded.size / 1024).toFixed(0)} KB` : hint}</div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {uploaded && <span style={{ fontSize: 11, fontWeight: 600, color: "#10B981", background: "#D1FAE5", padding: "2px 8px", borderRadius: 6 }}>Uploaded</span>}
                  <label style={{ padding: "6px 14px", background: uploaded ? "#F1F5F9" : "#EFF6FF", border: `1px solid ${uploaded ? "#E2E8F0" : "#BFDBFE"}`, borderRadius: 7, fontSize: 12, fontWeight: 600, color: uploaded ? "#64748B" : "#3B82F6", cursor: "pointer", whiteSpace: "nowrap" }}>
                    {uploaded ? "Replace" : "Upload"}
                    <input type="file" style={{ display: "none" }} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={e => { handleFileSelect(docId, e.target.files[0]); e.target.value = ""; }} />
                  </label>
                  {uploaded && !required && (
                    <button type="button" onClick={() => { setUploadedFiles(u => { const n = { ...u }; delete n[docId]; return n; }); set("docs", (() => { const d = { ...form.docs }; delete d[docId]; return d; })()); }} style={{ width: 24, height: 24, borderRadius: "50%", background: "#FEE2E2", border: "none", color: "#EF4444", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
                  )}
                </div>
              </div>
            );
          };

          return (
            <div>
              <div style={{ marginBottom: 24 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>Supporting Documents</h2>
                <p style={{ fontSize: 14, color: "#64748B" }}>
                  Upload required documents below. Items marked <span style={{ color: "#F43F5E", fontWeight: 700 }}>Required</span> must be provided. Others can be submitted later.
                </p>
              </div>

              {/* Mandatory + Standard docs */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                {fixedDocs.map(doc => (
                  <DocRow key={doc.id} docId={doc.id} label={doc.label} hint={doc.hint} required={doc.required} />
                ))}
              </div>

              {/* Program-configured docs */}
              {programDocs.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>Program Documents — {selectedAB?.name || "Additional"}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {programDocs.map(doc => (
                      <DocRow key={doc.id} docId={doc.id} label={doc.label} hint={doc.hint || ""} required={!!doc.required} />
                    ))}
                  </div>
                </div>
              )}

              {/* Other custom docs */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>Other Documents (Optional)</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {otherKeys.map(k => (
                    <DocRow key={k} docId={k} label={form.docs[k]?.label || k.replace("other_", "").replace(/_/g, " ")} hint="" required={!!doc.required} />
                  ))}
                </div>
                {/* Add another document */}
                <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center" }}>
                  <input type="text" value={otherDocName} onChange={e => setOtherDocName(e.target.value)} placeholder="Document name (e.g. Work Experience Letter)" style={{ ...applyInputStyle, flex: 1 }} onFocus={applyOnFocus} onBlur={applyOnBlur} />
                  <label style={{ padding: "10px 16px", background: otherDocName.trim() ? "#EFF6FF" : "#F1F5F9", border: `1px solid ${otherDocName.trim() ? "#BFDBFE" : "#E2E8F0"}`, borderRadius: 8, fontSize: 12, fontWeight: 600, color: otherDocName.trim() ? "#3B82F6" : "#CBD5E1", cursor: otherDocName.trim() ? "pointer" : "not-allowed", whiteSpace: "nowrap" }}>
                    + Upload
                    <input type="file" style={{ display: "none" }} disabled={!otherDocName.trim()} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={e => {
                      const file = e.target.files[0];
                      if (!file || !otherDocName.trim()) return;
                      const docId = "other_" + Date.now();
                      const rdr = new FileReader();
                      rdr.onload = ev => {
                        setUploadedFiles(u => ({ ...u, [docId]: { name: file.name, size: file.size } }));
                        set("docs", { ...form.docs, [docId]: { name: file.name, size: file.size, data: ev.target.result, label: otherDocName.trim(), uploadedAt: new Date().toISOString() } });
                      };
                      rdr.readAsDataURL(file);
                      setOtherDocName("");
                      e.target.value = "";
                    }} />
                  </label>
                </div>
                <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 6 }}>Type a document name, then click Upload to add any additional supporting document.</div>
              </div>

              <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "10px 14px", marginBottom: 24, fontSize: 12, color: "#92400E" }}>
                💡 Photo Portrait and ID Card / Passport are mandatory. Other documents can be submitted later via email to <strong>admission@advex.ac.th</strong> with your reference number.
              </div>

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <button onClick={back} style={{ padding: "12px 24px", background: "transparent", border: "1.5px solid #E2E8F0", borderRadius: 10, color: "#64748B", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>← Back</button>
                <button onClick={next} style={{ padding: "12px 32px", background: "#3B82F6", border: "none", borderRadius: 10, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "var(--font-body)" }}>Review & Submit →</button>
              </div>
            </div>
          );
        })()}

        {/* ── STEP 4 — Review ── */}
        {step === 4 && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>Review Your Application</h2>
              <p style={{ fontSize: 14, color: "#64748B" }}>Please check your details before submitting.</p>
            </div>

            {/* Personal */}
            <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 12, padding: "20px", marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 12 }}>Personal Details</div>
              {(form.docs?.photo_portrait?.data || form.photo) && <div style={{marginBottom:12}}><img src={form.docs?.photo_portrait?.data || form.photo} alt="Photo" style={{width:60,height:60,borderRadius:8,objectFit:"cover",border:"1px solid #E2E8F0"}} /></div>}
              {[["Name", `${form.firstName} ${form.lastName}`], ["Email", form.email], ["Phone", form.phone], ["Date of Birth", form.dob], ["Gender", form.gender], form.nationality&&["Nationality", form.nationality], form.passport&&["Passport / ID", form.passport], form.address&&["Address", form.address]].filter(Boolean).map(([l,v]) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #F8FAFC", fontSize: 13 }}>
                  <span style={{ color: "#64748B" }}>{l}</span><span style={{ color: "#1E293B", fontWeight: 500, maxWidth: "60%", textAlign: "right" }}>{v}</span>
                </div>
              ))}
            </div>

            {/* Program */}
            <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 12, padding: "20px", marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 12 }}>Program & Intake</div>
              {[["Program", selectedProgram?.name], ["Award Body", selectedAB?.name], form.agencyName&&["Agency", form.agencyName]].filter(Boolean).map(([l,v]) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #F8FAFC", fontSize: 13 }}>
                  <span style={{ color: "#64748B" }}>{l}</span><span style={{ color: "#1E293B", fontWeight: 500 }}>{v}</span>
                </div>
              ))}
              {Object.keys(form.docs||{}).length > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", fontSize: 13 }}>
                  <span style={{ color: "#64748B" }}>Documents</span><span style={{ color: "#10B981", fontWeight: 500 }}>{Object.keys(form.docs).length} file{Object.keys(form.docs).length!==1?"s":""} attached</span>
                </div>
              )}
            </div>

            {/* Missing documents warning */}
            {(() => {
              const allExpected = [
                { id: "id_card", label: "ID Card / Passport Copy" },
                ...docList.filter(d => d.id !== "id_card"),
              ];
              const missing = allExpected.filter(d => !form.docs[d.id]);
              if (missing.length === 0) return null;
              return (
                <div style={{ background: "#FFFBEB", border: "1.5px solid #FDE68A", borderRadius: 12, padding: "16px 18px", marginBottom: 16 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "#92400E", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                    Documents not yet uploaded ({missing.length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {missing.map(d => (
                      <div key={d.id} style={{ fontSize: 12, color: "#92400E", display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#F59E0B", flexShrink: 0 }} />
                        {d.label}
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: "#B45309", marginTop: 8 }}>
                    You can still submit now and email documents later to <strong>admission@advex.ac.th</strong>.
                  </div>
                </div>
              );
            })()}

            {/* How heard */}
            {form.howHeard && (
              <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 12, padding: "20px", marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 8 }}>How they found us</div>
                <div style={{ fontSize: 13, color: "#1E293B" }}>{form.howHeard}</div>
              </div>
            )}

            <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 8, padding: "12px 16px", marginBottom: 24, fontSize: 12, color: "#1E40AF", lineHeight: 1.6 }}>
              Advanced Executive Management School (ADVEX) and its affiliates do not give credit, and do not represent that any institution other than the degree-granting institution will recognize the credit or credential conferred by the institution; the decision to grant, accept or transfer credit is subject to the sole and absolute discretion of an educational institution. The applicant agrees and accepts terms and conditions as stated in company policy, student contract, and disclaimer on the website <a href="https://www.advex.ac.th" target="_blank" rel="noopener noreferrer" style={{color:"#1E40AF"}}>www.advex.ac.th</a> policy section. The non-refundable application fee will be charged upon submitting this application.
              <br/><br/>
              Your data will be sent to University of Geomatika Malaysia (UGM) or EduQual or SQA to enter you for an EduQual and/or SQA and/or UGM qualification, certification, and maintenance of your record of attainment. For more information on how our partners will use the information collected from you, please visit: <a href="https://www.sqa.org.uk/sqa/97458.html" target="_blank" rel="noopener noreferrer" style={{color:"#1E40AF"}}>SQA Privacy Policy</a>, <a href="https://eduqual.org.uk/wp-content/uploads/2025/03/Confidentiality_Privacy_Pol_v7.1_pblc.pdf" target="_blank" rel="noopener noreferrer" style={{color:"#1E40AF"}}>EduQual Privacy Policy</a>, and <a href="https://geomatika.edu.my" target="_blank" rel="noopener noreferrer" style={{color:"#1E40AF"}}>geomatika.edu.my</a>. For any questions, please contact <a href="mailto:admission@advex.ac.th" style={{color:"#1E40AF"}}>admission@advex.ac.th</a>.
              <br/><br/>
              <strong>By submitting this form, I accept all terms and conditions.</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <button onClick={back} style={{ padding: "12px 24px", background: "transparent", border: "1.5px solid #E2E8F0", borderRadius: 10, color: "#64748B", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>← Back</button>
              {hasFee ? (
                <button onClick={next} style={{ padding: "12px 36px", background: "#3B82F6", border: "none", borderRadius: 10, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "var(--font-body)" }}>
                  Continue to Payment →
                </button>
              ) : (
                <button onClick={submit} disabled={submitting} style={{ padding: "12px 36px", background: "linear-gradient(135deg,#10B981,#059669)", border: "none", borderRadius: 10, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "var(--font-body)", opacity: submitting?0.7:1 }}>
                  {submitting ? "Submitting…" : "Submit Application ✓"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 5 — Payment ── */}
        {step === 5 && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>Application Fee Payment</h2>
              <p style={{ fontSize: 14, color: "#64748B" }}>Pay the application fee to complete your submission.</p>
            </div>

            {/* Fee banner */}
            <div style={{ background: "linear-gradient(135deg,#1E3A5F,#2563EB)", borderRadius: 16, padding: "22px 28px", marginBottom: 24, color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.75, textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 4 }}>Application Fee</div>
                <div style={{ fontSize: 38, fontWeight: 800, letterSpacing: "-0.5px" }}>{feeCurrency} {appFee.toLocaleString()}</div>
                {payMethod === "card" && (
                  <div style={{ marginTop: 8, fontSize: 12, opacity: 0.85, background: "rgba(255,255,255,0.12)", borderRadius: 8, padding: "6px 12px", display: "inline-block" }}>
                    <span>+ Processing fee (5%): {feeCurrency} {(appFee * 0.05).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    <span style={{ marginLeft: 10, fontWeight: 700, fontSize: 13 }}>
                      → Total: {feeCurrency} {(appFee * 1.05).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
                {thbEquivalent && feeCurrency !== "THB" && (
                  <div style={{ fontSize: 13, opacity: 0.8, marginTop: 6 }}>
                    ≈ ฿{thbEquivalent.toLocaleString()} THB <span style={{ fontSize: 11, opacity: 0.65 }}>(estimated, rate updated daily)</span>
                  </div>
                )}
              </div>
              <div style={{ textAlign: "right", opacity: 0.8, fontSize: 13 }}>
                <div style={{ fontWeight: 600 }}>{selectedProgram?.name}</div>
                <div style={{ marginTop: 2 }}>{selectedAB?.name}</div>
              </div>
            </div>

            {!payStatus && (
              <>
                {/* Non-refundable notice */}
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: "#FEF9C3", border: "1px solid #FDE047", borderRadius: 10, padding: "12px 16px", marginBottom: 20 }}>
                  <span style={{ fontSize: 18, flexShrink: 0 }}>⚠️</span>
                  <div style={{ fontSize: 13, color: "#713F12" }}>
                    <strong>Application Fee is non-refundable under all circumstances.</strong> By proceeding with payment, you acknowledge and accept that the application fee will not be refunded regardless of the admission outcome or any other reason.
                  </div>
                </div>

                {/* Method selector */}
                <div style={{ fontSize: 13, fontWeight: 700, color: "#1E293B", marginBottom: 12 }}>Select Payment Method</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
                  {[
                        ...(appGateway === "airwallex" ? [
                          { key: "airwallex", icon: "🌐", label: "Pay Online", sub: "Card, Apple Pay, Google Pay via Airwallex" },
                        ] : [
                          { key: "card", icon: "💳", label: "Pay by Card", sub: "Visa, Mastercard via Stripe" },
                        ]),
                        { key: "slip", icon: "🏦", label: "Bank Transfer", sub: "Upload your bank transfer receipt" },
                  ].map(opt => (
                    <div key={opt.key} onClick={() => { setPayMethod(opt.key); setCardError(""); setSlipPreview(null); }}
                      style={{ border: `2px solid ${payMethod === opt.key ? "#3B82F6" : "#E2E8F0"}`, borderRadius: 14, padding: "20px 16px", cursor: "pointer", background: payMethod === opt.key ? "#EFF6FF" : "#fff", transition: "all 0.15s", textAlign: "center" }}>
                      <div style={{ fontSize: 32, marginBottom: 10 }}>{opt.icon}</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: payMethod === opt.key ? "#1E40AF" : "#1E293B" }}>{opt.label}</div>
                      <div style={{ fontSize: 12, color: "#64748B", marginTop: 3 }}>{opt.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Stripe Card */}
                {payMethod === "card" && (
                  <div style={{ background: "#fff", border: "1.5px solid #E2E8F0", borderRadius: 14, padding: "22px", marginBottom: 16 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#1E293B", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                      💳 Card Details
                    </div>
                    <div ref={cardMountRef} style={{ padding: "14px 16px", border: "1.5px solid #E2E8F0", borderRadius: 10, background: "#FAFAFA", minHeight: 48 }} />
                    {cardError && (
                      <div style={{ color: "#EF4444", fontSize: 12, marginTop: 8, display: "flex", alignItems: "center", gap: 4 }}>⚠ {cardError}</div>
                    )}
                    <button onClick={payByCard} disabled={payLoading}
                      style={{ marginTop: 18, width: "100%", padding: "14px", background: payLoading ? "#94A3B8" : "linear-gradient(135deg,#3B82F6,#2563EB)", border: "none", borderRadius: 10, color: "#fff", fontSize: 15, fontWeight: 700, cursor: payLoading ? "not-allowed" : "pointer", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                      {payLoading ? "Processing…" : `🔒 Pay ${feeCurrency} ${appSurcharge>0?(appFee*(1+appSurcharge/100)).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}):(appFee*1.05).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`}
                    </button>
                    <div style={{ marginTop: 10, fontSize: 11, color: "#94A3B8", textAlign: "center" }}>
                      Includes 5% processing fee · 🔒 Secured by Stripe — card details never stored
                    </div>
                  </div>
                )}

                {/* Airwallex Online Payment */}
                {payMethod === "airwallex" && (
                  <div style={{ background: "#fff", border: "1.5px solid #E2E8F0", borderRadius: 14, padding: "22px", marginBottom: 16 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#1E293B", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                      🌐 Online Payment via Airwallex
                    </div>
                    <div style={{ fontSize: 13, color: "#64748B", marginBottom: 16, lineHeight: 1.6 }}>
                      You will be redirected to a secure Airwallex checkout page where you can pay with <strong>Credit/Debit Card, Apple Pay, or Google Pay</strong>.
                    </div>
                    <button onClick={payByAirwallex} disabled={payLoading}
                      style={{ width: "100%", padding: "14px", background: payLoading ? "#94A3B8" : "linear-gradient(135deg,#6366F1,#4F46E5)", border: "none", borderRadius: 10, color: "#fff", fontSize: 15, fontWeight: 700, cursor: payLoading ? "not-allowed" : "pointer", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                      {payLoading ? "Redirecting…" : `🔒 Pay ${feeCurrency} ${appSurcharge > 0 ? (appFee * (1 + appSurcharge / 100)).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2}) : appFee.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`}
                    </button>
                    <div style={{ marginTop: 10, fontSize: 11, color: "#94A3B8", textAlign: "center" }}>
                      {appSurcharge > 0 ? `Includes ${appSurcharge}% processing fee · ` : ""}Secured by Airwallex — card details never stored on our servers
                    </div>
                  </div>
                )}

                                {/* Slip Upload */}
                {payMethod === "slip" && (
                  <div style={{ background: "#fff", border: "1.5px solid #E2E8F0", borderRadius: 14, padding: "22px", marginBottom: 16 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>🏦 Bank Transfer Receipt</div>
                    <div style={{ fontSize: 12, color: "#64748B", marginBottom: 16 }}>
                      Please transfer <strong>{feeCurrency} {appFee.toLocaleString()}</strong> to our bank account, then upload your slip below.
                    </div>
                    {/* Bank details */}
                    <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 10, padding: "14px 16px", marginBottom: 16, fontSize: 13 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>Bank Transfer Details</div>
                      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px" }}>
                        {[["Bank","Government Savings Bank (ธนาคารออมสิน)"],["Beneficiary","Advanced Executive Management School"],["Account No.","020414848471"]].map(([l,v]) => (
                          <><span style={{ color: "#94A3B8" }} key={l+"-l"}>{l}</span><span style={{ fontWeight: 600, color: "#1E293B" }} key={l+"-v"}>{v}</span></>
                        ))}
                      </div>
                    </div>
                    {slipPreview ? (
                      <div style={{ position: "relative", display: "inline-block", marginBottom: 16 }}>
                        {slipFile?.type === "application/pdf" ? (
                          <div style={{ padding: "16px 24px", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 10, display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ fontSize: 28 }}>📄</span>
                            <div><div style={{ fontWeight: 600, color: "#1E40AF", fontSize: 13 }}>{slipFile.name}</div><div style={{ fontSize: 11, color: "#64748B" }}>PDF uploaded</div></div>
                          </div>
                        ) : (
                          <img src={slipPreview} alt="Slip" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 10, border: "1.5px solid #E2E8F0", objectFit: "contain", display: "block" }} />
                        )}
                        <button onClick={() => { setSlipPreview(null); setSlipFile(null); }}
                          style={{ position: "absolute", top: -10, right: -10, width: 26, height: 26, borderRadius: "50%", background: "#EF4444", border: "2px solid #fff", color: "#fff", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>✕</button>
                      </div>
                    ) : (
                      <label style={{ display: "block", border: "2px dashed #BFDBFE", borderRadius: 12, padding: "32px", textAlign: "center", cursor: "pointer", background: "#F8FAFC", marginBottom: 16, transition: "all 0.15s" }}>
                        <div style={{ fontSize: 36, marginBottom: 8 }}>📁</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#3B82F6" }}>Click to upload receipt</div>
                        <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 4 }}>JPG, PNG or PDF · Max 5MB</div>
                        <input type="file" accept="image/*,.pdf" style={{ display: "none" }}
                          onChange={e => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            if (f.size > 5*1024*1024) { alert("File must be under 5MB"); return; }
                            setSlipFile(f);
                            const reader = new FileReader();
                            reader.onload = ev => setSlipPreview(ev.target.result);
                            reader.readAsDataURL(f);
                            e.target.value = "";
                          }}/>
                      </label>
                    )}
                    <button onClick={submitWithSlip} disabled={!slipPreview || payLoading}
                      style={{ width: "100%", padding: "14px", background: slipPreview ? "linear-gradient(135deg,#10B981,#059669)" : "#E2E8F0", border: "none", borderRadius: 10, color: slipPreview ? "#fff" : "#94A3B8", fontSize: 15, fontWeight: 700, cursor: slipPreview ? "pointer" : "not-allowed", fontFamily: "var(--font-body)" }}>
                      {payLoading ? "Submitting…" : "Submit with Receipt ✓"}
                    </button>
                    <div style={{ marginTop: 10, fontSize: 11, color: "#94A3B8", textAlign: "center" }}>
                      Your application will be submitted and our admissions team will verify the payment
                    </div>
                  </div>
                )}
              </>
            )}

            {payStatus === "paid" && (
              <div style={{ background: "#ECFDF5", border: "2px solid #6EE7B7", borderRadius: 14, padding: "28px", textAlign: "center" }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#065F46" }}>Payment Successful!</div>
                <div style={{ fontSize: 13, color: "#047857", marginTop: 6 }}>
                {feeCurrency} {appFee.toLocaleString()} received
                {thbEquivalent ? ` ≈ ฿${thbEquivalent.toLocaleString()} THB` : ""}
                {" · "} Your application has been submitted
              </div>
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <button onClick={back} style={{ padding: "10px 20px", background: "transparent", border: "1.5px solid #E2E8F0", borderRadius: 10, color: "#64748B", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>← Back to Review</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
