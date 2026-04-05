// PaymentPortal.jsx — Public tuition payment portal
// Flow: Email → OTP → Identity → Fee Dashboard → Pay (Card via Stripe Checkout OR Bank Transfer slip upload)
// Rendered by App.jsx when URL contains ?pay=1 (no login required)

import { useState, useEffect, useRef } from "react";

const FORM_EMAIL_URL       = "/api/form-email";
const PAYMENT_PORTAL_URL   = "/.netlify/functions/payment-portal";
const CHECKOUT_URL         = "/.netlify/functions/create-payment-checkout";
const AIRWALLEX_URL        = "/.netlify/functions/create-airwallex-payment";
const SESSION_STORAGE_KEY  = "advex-pay-pending";

// ── Palette (matches ADVEX brand) ──
const C = {
  navy: "#1E2D5A",
  gold: "#D4B060",
  indigo: "#6366F1",
  bg: "#F0F4FF",
  card: "#FFFFFF",
  border: "#E2E8F0",
  text: "#1E293B",
  muted: "#64748B",
  green: "#16A34A",
  amber: "#D97706",
  rose: "#DC2626",
};

const fmtCur = (amount, currency = "THB") => {
  const symbol = currency === "THB" ? "฿" : currency === "HKD" ? "HK$" : currency === "USD" ? "$" : `${currency} `;
  return `${symbol}${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function PaymentPortal({ logoSrc }) {
  // ── Flow state ──
  const [step, setStep] = useState("email"); // email | otp | identity | dashboard | pay-method | bank-form | success | pending-sent | error
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // ── Auth state ──
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [sessionToken, setSessionToken] = useState("");

  // ── Identity ──
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  // ── Loaded data ──
  const [student, setStudent] = useState(null);
  const [fees, setFees] = useState([]);
  const [pending, setPending] = useState([]);

  // ── Payment selection ──
  const [selectedFeeIds, setSelectedFeeIds] = useState([]);

  // ── Bank transfer form ──
  const [bankRef, setBankRef] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [bankNote, setBankNote] = useState("");
  const [slipFile, setSlipFile] = useState(null); // { name, dataUrl, size }

  // ── Success state (after Stripe redirect) ──
  const [successData, setSuccessData] = useState(null);

  // ── Detect Stripe return URL on mount ──
  const hasHandledReturn = useRef(false);
  useEffect(() => {
    if (hasHandledReturn.current) return;
    hasHandledReturn.current = true;

    const params = new URLSearchParams(window.location.search);

    // Cancelled from Stripe
    if (params.get("cancelled") === "1") {
      setNotice("Payment was cancelled. You can try again below.");
      // clean URL
      window.history.replaceState({}, "", "/?pay=1");
      return;
    }

    // Successful return from Stripe
    if (params.get("success") === "1" && params.get("session_id")) {
      const stripeSessionId = params.get("session_id");
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!saved) {
        setError("Payment completed but session expired. Please contact support@advex.ac.th with your Stripe session ID: " + stripeSessionId);
        setStep("error");
        window.history.replaceState({}, "", "/?pay=1");
        return;
      }
      const ctx = JSON.parse(saved);
      setBusy(true);
      setStep("success");
      fetch(PAYMENT_PORTAL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm-checkout",
          email: ctx.email,
          sessionToken: ctx.sessionToken,
          studentId: ctx.studentId,
          feeIds: ctx.feeIds,
          stripeSessionId,
          isTH: ctx.isTH,
        }),
      })
        .then(r => r.json())
        .then(d => {
          if (d.error) { setError(d.error); setStep("error"); }
          else {
            setSuccessData({ ...d, email: ctx.email, studentName: ctx.studentName });
            sessionStorage.removeItem(SESSION_STORAGE_KEY);
          }
        })
        .catch(e => { setError(e.message); setStep("error"); })
        .finally(() => {
          setBusy(false);
          window.history.replaceState({}, "", "/?pay=1");
        });
    }
  }, []);

  // ═══ Step handlers ═══
  const sendOTP = async () => {
    if (!email || !email.includes("@")) { setError("Please enter a valid email"); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch(FORM_EMAIL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send-otp", email, formTitle: "Pay Tuition Fee" }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed to send code");
      setStep("otp");
      setNotice("A 6-digit code has been sent to your email. Check your inbox (and spam folder).");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const verifyOTP = async () => {
    if (!otpCode || otpCode.length !== 6) { setError("Please enter the 6-digit code"); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch(FORM_EMAIL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify-otp", email, code: otpCode, purpose: "payment" }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Invalid code");
      setSessionToken(data.sessionToken);
      setStep("identity");
      setNotice("");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const lookupStudent = async () => {
    if (!firstName.trim() || !lastName.trim()) { setError("Please enter both first and last name"); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch(PAYMENT_PORTAL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lookup", email, sessionToken, firstName, lastName }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Lookup failed");
      setStudent(data.student);
      setFees(data.fees || []);
      setPending(data.pending || []);
      setStep("dashboard");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const toggleFee = (id) => {
    setSelectedFeeIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const selectedFees = fees.filter(f => selectedFeeIds.includes(f.id));
  const selectedTotal = selectedFees.reduce((s, f) => s + f.balance, 0);
  const selectedCurrency = selectedFees[0]?.currency || "THB";
  const mixedCurrency = new Set(selectedFees.map(f => f.currency)).size > 1;
  const mixedEntity = new Set(selectedFees.map(f => f.billingEntityId)).size > 1;
  const selectedGateway = selectedFees[0]?.gateway || "manual";
  const selectedBillingEntityId = selectedFees[0]?.billingEntityId || "";

  const goToPayMethod = () => {
    if (selectedFeeIds.length === 0) { setError("Please select at least one installment to pay"); return; }
    if (mixedCurrency || mixedEntity) { setError("Please select installments from the same program/entity to pay together"); return; }
    setError("");
    setStep("pay-method");
  };

  const payByCard = async () => {
    setBusy(true); setError("");
    try {
      const description = selectedFees.length === 1
        ? `${selectedFees[0].description} — ${student.firstName} ${student.lastName}`
        : `Tuition Payment (${selectedFees.length} items) — ${student.firstName} ${student.lastName}`;

      // ── Airwallex route (ADVEX HK — multi-currency, FX auto-settled to HKD) ──
      if (selectedGateway === "airwallex") {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
          email,
          sessionToken,
          studentId: student.id,
          studentName: `${student.firstName} ${student.lastName}`,
          feeIds: selectedFeeIds,
          gateway: "airwallex",
        }));

        const res = await fetch(AIRWALLEX_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: selectedTotal,
            currency: selectedCurrency, // student pays in this currency (e.g. THB)
            title: "ADVEX Management School — Tuition Fee",
            description,
            reference: `${student.id}-${selectedFeeIds.join("_")}`,
            studentEmail: email,
            studentId: student.id,
            feeIds: selectedFeeIds,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || "Airwallex checkout failed");
        window.location.href = data.paymentUrl;
        return;
      }

      // ── Stripe Checkout route (ADVEX Thailand) ──
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        email,
        sessionToken,
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        feeIds: selectedFeeIds,
        isTH: selectedCurrency === "THB",
        gateway: "stripe",
      }));

      const res = await fetch(CHECKOUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: selectedTotal,
          currency: selectedCurrency.toLowerCase(),
          description,
          email,
          billingEntityId: selectedBillingEntityId,
          gateway: selectedGateway,
          studentId: student.id,
          feeIds: selectedFeeIds,
          successUrl: window.location.origin + "/?pay=1",
          cancelUrl: window.location.origin + "/?pay=1",
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Checkout failed");
      // Redirect to Stripe
      window.location.href = data.url;
    } catch (e) {
      setError(e.message);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      setBusy(false);
    }
  };

  const handleSlipUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError("File too large (max 5 MB)"); return; }
    const reader = new FileReader();
    reader.onload = (ev) => setSlipFile({ name: file.name, dataUrl: ev.target.result, size: file.size });
    reader.readAsDataURL(file);
  };

  const submitBankTransfer = async () => {
    if (!slipFile) { setError("Please upload your payment slip"); return; }
    if (!bankRef.trim()) { setError("Please enter the bank reference / transaction ID"); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch(PAYMENT_PORTAL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit-bank-transfer",
          email,
          sessionToken,
          studentId: student.id,
          feeIds: selectedFeeIds,
          amount: selectedTotal,
          currency: selectedCurrency,
          bankRef,
          paymentDate: payDate,
          note: bankNote,
          slip: slipFile.dataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Submit failed");
      setStep("pending-sent");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  // ═══ Shared styles ═══
  const pageWrap = { minHeight: "100vh", background: `linear-gradient(180deg, ${C.bg} 0%, #E0E7FF 100%)`, display: "flex", flexDirection: "column", fontFamily: "'Inter', -apple-system, sans-serif" };
  const header = { background: C.navy, padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" };
  const container = { flex: 1, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 20px 60px" };
  const card = { background: C.card, borderRadius: 16, padding: 40, maxWidth: 560, width: "100%", boxShadow: "0 10px 40px rgba(30,45,90,0.12)", border: `1px solid ${C.border}` };
  const dashCard = { ...card, maxWidth: 820 };
  const title = { fontSize: 22, fontWeight: 700, color: C.navy, margin: "0 0 6px" };
  const subtitle = { fontSize: 14, color: C.muted, margin: "0 0 28px" };
  const label = { fontSize: 12, fontWeight: 600, color: C.text, textTransform: "uppercase", letterSpacing: ".5px", display: "block", marginBottom: 6 };
  const input = { width: "100%", padding: "12px 14px", border: `1.5px solid ${C.border}`, borderRadius: 10, fontSize: 14, color: C.text, background: "#fff", boxSizing: "border-box", outline: "none", fontFamily: "inherit" };
  const btnPrimary = { width: "100%", padding: "14px", background: C.navy, color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: "pointer", transition: "all .15s", fontFamily: "inherit" };
  const btnSecondary = { ...btnPrimary, background: "#fff", color: C.navy, border: `1.5px solid ${C.border}` };
  const btnGold = { ...btnPrimary, background: C.gold };
  const errorBox = { background: "#FEF2F2", border: `1px solid #FECACA`, color: C.rose, padding: "10px 14px", borderRadius: 8, fontSize: 13, margin: "0 0 16px" };
  const noticeBox = { background: "#EFF6FF", border: `1px solid #BFDBFE`, color: "#1E40AF", padding: "10px 14px", borderRadius: 8, fontSize: 13, margin: "0 0 16px" };

  const stepBadge = (n, total = 4, label) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
      <div style={{ display: "flex", gap: 6 }}>
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} style={{ width: 28, height: 4, borderRadius: 2, background: i < n ? C.gold : C.border }} />
        ))}
      </div>
      <span style={{ fontSize: 11, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".5px" }}>Step {n} of {total} · {label}</span>
    </div>
  );

  // ═══ RENDER ═══
  return (
    <div style={pageWrap}>
      {/* Header */}
      <div style={header}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {logoSrc && <img src={logoSrc} alt="ADVEX" style={{ height: 40 }} />}
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>ADVEX Management School</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,.6)" }}>Secure Tuition Payment Portal</div>
          </div>
        </div>
        <a href="/" style={{ fontSize: 12, color: "rgba(255,255,255,.7)", textDecoration: "none" }}>← Back to Login</a>
      </div>

      <div style={container}>

        {/* ── STEP 1: EMAIL ── */}
        {step === "email" && (
          <div style={card}>
            {stepBadge(1, 4, "Email Verification")}
            <h2 style={title}>💳 Pay Tuition Fee</h2>
            <p style={subtitle}>Enter your registered email address. We'll send you a 6-digit verification code.</p>
            {error && <div style={errorBox}>{error}</div>}
            <label style={label}>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendOTP()}
              placeholder="student@example.com"
              style={input}
              autoFocus
            />
            <div style={{ height: 20 }} />
            <button onClick={sendOTP} disabled={busy} style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }}>
              {busy ? "Sending..." : "Send Verification Code →"}
            </button>
            <p style={{ fontSize: 11, color: C.muted, textAlign: "center", margin: "20px 0 0" }}>
              Your email must be on file with ADVEX. If you have issues, contact <a href="mailto:support@advex.ac.th" style={{ color: C.indigo }}>support@advex.ac.th</a>
            </p>
          </div>
        )}

        {/* ── STEP 2: OTP ── */}
        {step === "otp" && (
          <div style={card}>
            {stepBadge(2, 4, "Enter Code")}
            <h2 style={title}>Check Your Email</h2>
            <p style={subtitle}>We sent a 6-digit code to <strong style={{ color: C.text }}>{email}</strong>. Valid for 10 minutes.</p>
            {notice && <div style={noticeBox}>{notice}</div>}
            {error && <div style={errorBox}>{error}</div>}
            <label style={label}>Verification Code</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={e => setOtpCode(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => e.key === "Enter" && verifyOTP()}
              placeholder="000000"
              style={{ ...input, textAlign: "center", fontSize: 28, letterSpacing: 12, fontWeight: 700, fontFamily: "monospace" }}
              autoFocus
            />
            <div style={{ height: 20 }} />
            <button onClick={verifyOTP} disabled={busy || otpCode.length !== 6} style={{ ...btnPrimary, opacity: (busy || otpCode.length !== 6) ? 0.5 : 1 }}>
              {busy ? "Verifying..." : "Verify Code →"}
            </button>
            <div style={{ textAlign: "center", marginTop: 16 }}>
              <button onClick={() => { setStep("email"); setOtpCode(""); setError(""); setNotice(""); }} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>
                ← Use a different email
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: IDENTITY ── */}
        {step === "identity" && (
          <div style={card}>
            {stepBadge(3, 4, "Confirm Identity")}
            <h2 style={title}>Confirm Your Identity</h2>
            <p style={subtitle}>Please enter your name exactly as it appears on your student record.</p>
            {error && <div style={errorBox}>{error}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div>
                <label style={label}>First Name</label>
                <input value={firstName} onChange={e => setFirstName(e.target.value)} style={input} autoFocus />
              </div>
              <div>
                <label style={label}>Last Name</label>
                <input value={lastName} onChange={e => setLastName(e.target.value)} onKeyDown={e => e.key === "Enter" && lookupStudent()} style={input} />
              </div>
            </div>
            <div style={{ height: 20 }} />
            <button onClick={lookupStudent} disabled={busy} style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }}>
              {busy ? "Looking up..." : "Continue →"}
            </button>
          </div>
        )}

        {/* ── STEP 4: DASHBOARD ── */}
        {step === "dashboard" && student && (
          <div style={dashCard}>
            {stepBadge(4, 4, "Select & Pay")}
            <div style={{ background: C.navy, borderRadius: 12, padding: "20px 24px", margin: "0 0 24px", color: "#fff" }}>
              <div style={{ fontSize: 11, color: C.gold, textTransform: "uppercase", fontWeight: 600, letterSpacing: ".5px" }}>Student Record</div>
              <div style={{ fontSize: 22, fontWeight: 700, margin: "4px 0 2px" }}>{student.firstName} {student.lastName}</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,.65)" }}>ID: {student.id} · {student.email}</div>
            </div>

            {error && <div style={errorBox}>{error}</div>}
            {notice && <div style={noticeBox}>{notice}</div>}

            {pending.length > 0 && (
              <div style={{ background: "#FEF3C7", border: "1px solid #FCD34D", borderRadius: 10, padding: 14, marginBottom: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#92400E", marginBottom: 4 }}>⏳ {pending.length} Pending Verification</div>
                <div style={{ fontSize: 11, color: "#92400E" }}>You have {pending.length} bank transfer(s) awaiting staff verification. These will be posted within 1 business day.</div>
              </div>
            )}

            <div style={{ fontSize: 14, fontWeight: 700, color: C.navy, margin: "0 0 10px" }}>Fees & Installments</div>

            {fees.length === 0 ? (
              <div style={{ background: "#F8FAFC", borderRadius: 10, padding: 40, textAlign: "center", color: C.muted, fontSize: 13 }}>
                No fees on record. If you believe this is an error, contact support@advex.ac.th
              </div>
            ) : (
              <div style={{ border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#F8FAFC" }}>
                      <th style={{ padding: "10px 12px", width: 36 }}></th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>Description</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>Due</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>Amount</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>Balance</th>
                      <th style={{ padding: "10px 12px", textAlign: "center", fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fees.map(f => {
                      const isPaid = f.status === "Paid" || f.balance <= 0;
                      const isOverdue = f.status === "Overdue";
                      const isPendingVerify = pending.some(p => p.feeIds?.includes(f.id));
                      const disabled = isPaid || isPendingVerify;
                      return (
                        <tr key={f.id} style={{ borderTop: `1px solid ${C.border}`, background: selectedFeeIds.includes(f.id) ? "#EEF2FF" : "#fff" }}>
                          <td style={{ padding: "12px", textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={selectedFeeIds.includes(f.id)}
                              disabled={disabled}
                              onChange={() => toggleFee(f.id)}
                              style={{ width: 16, height: 16, cursor: disabled ? "not-allowed" : "pointer" }}
                            />
                          </td>
                          <td style={{ padding: "12px", color: C.text, fontWeight: 500 }}>
                            {f.description}
                            {f.programName && <div style={{ fontSize: 11, color: C.muted, fontWeight: 400 }}>{f.programName}</div>}
                          </td>
                          <td style={{ padding: "12px", color: C.muted, fontSize: 12 }}>{f.dueDate || "—"}</td>
                          <td style={{ padding: "12px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtCur(f.amount, f.currency)}</td>
                          <td style={{ padding: "12px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 600, color: f.balance > 0 ? C.text : C.muted }}>{fmtCur(f.balance, f.currency)}</td>
                          <td style={{ padding: "12px", textAlign: "center" }}>
                            {isPaid ? (
                              <span style={{ fontSize: 11, background: "#DCFCE7", color: C.green, padding: "3px 8px", borderRadius: 6, fontWeight: 600 }}>✓ Paid</span>
                            ) : isPendingVerify ? (
                              <span style={{ fontSize: 11, background: "#FEF3C7", color: "#92400E", padding: "3px 8px", borderRadius: 6, fontWeight: 600 }}>⏳ Verifying</span>
                            ) : isOverdue ? (
                              <span style={{ fontSize: 11, background: "#FEE2E2", color: C.rose, padding: "3px 8px", borderRadius: 6, fontWeight: 600 }}>Overdue</span>
                            ) : (
                              <span style={{ fontSize: 11, background: "#EFF6FF", color: "#1E40AF", padding: "3px 8px", borderRadius: 6, fontWeight: 600 }}>Due</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {selectedFeeIds.length > 0 && (
              <div style={{ background: "#F8FAFC", border: `1.5px solid ${C.indigo}`, borderRadius: 12, padding: 20, marginTop: 20, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>{selectedFeeIds.length} item{selectedFeeIds.length > 1 ? "s" : ""} selected</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: C.navy, fontVariantNumeric: "tabular-nums" }}>{fmtCur(selectedTotal, selectedCurrency)}</div>
                </div>
                <button onClick={goToPayMethod} style={{ ...btnPrimary, width: "auto", padding: "14px 32px" }}>
                  Pay Now →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 5: PAY METHOD ── */}
        {step === "pay-method" && (
          <div style={card}>
            <button onClick={() => setStep("dashboard")} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", marginBottom: 14 }}>← Back</button>
            <h2 style={title}>Choose Payment Method</h2>
            <div style={{ background: "#F8FAFC", borderRadius: 10, padding: 14, marginBottom: 20 }}>
              <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", fontWeight: 600 }}>Amount Due</div>
              <div style={{ fontSize: 26, fontWeight: 700, color: C.navy, fontVariantNumeric: "tabular-nums" }}>{fmtCur(selectedTotal, selectedCurrency)}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{selectedFees.length} item{selectedFees.length > 1 ? "s" : ""} · {selectedFees[0]?.billingEntityName}</div>
            </div>
            {error && <div style={errorBox}>{error}</div>}

            {/* Card */}
            <button
              onClick={payByCard}
              disabled={busy || selectedGateway === "manual"}
              style={{
                width: "100%",
                padding: 20,
                background: "#fff",
                border: `2px solid ${selectedGateway === "manual" ? C.border : C.indigo}`,
                borderRadius: 12,
                marginBottom: 12,
                cursor: selectedGateway === "manual" ? "not-allowed" : "pointer",
                textAlign: "left",
                opacity: (busy || selectedGateway === "manual") ? 0.5 : 1,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ fontSize: 32 }}>💳</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.navy }}>Credit / Debit Card</div>
                  <div style={{ fontSize: 12, color: C.muted }}>
                    {busy ? "Redirecting to secure payment..." :
                     selectedGateway === "manual" ? "Not available for this program" :
                     selectedGateway === "airwallex" ? "Visa, Mastercard, UnionPay, Amex, Alipay · multi-currency supported" :
                     selectedCurrency === "THB" ? "Visa, Mastercard, JCB · PromptPay supported" :
                     "Visa, Mastercard, UnionPay, Amex"}
                  </div>
                </div>
                <div style={{ fontSize: 20, color: C.indigo }}>→</div>
              </div>
            </button>

            {/* Bank Transfer */}
            <button
              onClick={() => { setError(""); setStep("bank-form"); }}
              disabled={busy}
              style={{ width: "100%", padding: 20, background: "#fff", border: `2px solid ${C.border}`, borderRadius: 12, cursor: "pointer", textAlign: "left" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ fontSize: 32 }}>🏦</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.navy }}>Bank Transfer</div>
                  <div style={{ fontSize: 12, color: C.muted }}>Upload your payment slip · verified by staff within 1 business day</div>
                </div>
                <div style={{ fontSize: 20, color: C.muted }}>→</div>
              </div>
            </button>

            <p style={{ fontSize: 11, color: C.muted, textAlign: "center", margin: "20px 0 0" }}>
              🔒 Card payments are processed securely by Stripe. ADVEX never sees your card details.
            </p>
          </div>
        )}

        {/* ── STEP 6: BANK TRANSFER FORM ── */}
        {step === "bank-form" && (
          <div style={card}>
            <button onClick={() => setStep("pay-method")} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", marginBottom: 14 }}>← Back</button>
            <h2 style={title}>Bank Transfer Details</h2>
            <p style={subtitle}>Transfer to the account below, then upload your slip.</p>

            <div style={{ background: "#F0F9FF", border: "1px solid #BAE6FD", borderRadius: 10, padding: 16, marginBottom: 20 }}>
              <div style={{ fontSize: 11, color: "#0369A1", fontWeight: 700, textTransform: "uppercase", marginBottom: 8 }}>Bank Details · {selectedGateway === "airwallex" ? "ADVEX Hong Kong" : "ADVEX Thailand"}</div>
              {selectedGateway === "airwallex" ? (
                <div style={{ fontSize: 12.5, color: C.text, lineHeight: 1.7 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>DBS Bank (Hong Kong) Limited</div>
                  <div>Account Name: <strong>Advanced Education Management Center (HK) Limited</strong></div>
                  <div>Account No: <strong style={{ fontFamily: "monospace" }}>795030075</strong></div>
                  <div>Bank Code: <strong style={{ fontFamily: "monospace" }}>016</strong> · Branch: <strong style={{ fontFamily: "monospace" }}>478</strong></div>
                  <div>SWIFT: <strong style={{ fontFamily: "monospace" }}>DHBKHKHH</strong></div>
                  <div style={{ marginTop: 6 }}>Accepted Currencies: <strong>HKD, CNY, USD, EUR, AUD, CAD, CHF, GBP, JPY, NZD, SGD</strong></div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Ground Floor, The Center, 99 Queen's Road Central, Hong Kong SAR</div>
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: C.text, lineHeight: 1.7 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Government Savings Bank (GSB)</div>
                  <div>Account Name: <strong>Advanced Executive Management School</strong></div>
                  <div>Account No: <strong style={{ fontFamily: "monospace" }}>020-414-848-471</strong></div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Currency: THB</div>
                </div>
              )}
              <div style={{ fontSize: 14, color: C.navy, fontWeight: 700, marginTop: 12, paddingTop: 10, borderTop: "1px solid #BAE6FD", fontVariantNumeric: "tabular-nums" }}>Amount to Transfer: {fmtCur(selectedTotal, selectedCurrency)}</div>
            </div>

            {error && <div style={errorBox}>{error}</div>}

            <label style={label}>Bank Reference / Transaction ID *</label>
            <input value={bankRef} onChange={e => setBankRef(e.target.value)} placeholder="e.g., TXN1234567" style={{ ...input, marginBottom: 14 }} />

            <label style={label}>Payment Date *</label>
            <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)} max={new Date().toISOString().slice(0, 10)} style={{ ...input, marginBottom: 14 }} />

            <label style={label}>Upload Slip * (image or PDF, max 5 MB)</label>
            <div style={{ border: `2px dashed ${slipFile ? C.green : C.border}`, borderRadius: 10, padding: 20, textAlign: "center", marginBottom: 14, background: slipFile ? "#F0FDF4" : "#F8FAFC" }}>
              <input type="file" accept="image/*,application/pdf" onChange={handleSlipUpload} style={{ display: "none" }} id="slip-upload" />
              <label htmlFor="slip-upload" style={{ cursor: "pointer", display: "block" }}>
                {slipFile ? (
                  <>
                    <div style={{ fontSize: 24 }}>✓</div>
                    <div style={{ fontSize: 13, color: C.green, fontWeight: 600 }}>{slipFile.name}</div>
                    <div style={{ fontSize: 11, color: C.muted }}>{(slipFile.size / 1024).toFixed(1)} KB · Click to replace</div>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 24 }}>📎</div>
                    <div style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>Click to upload slip</div>
                    <div style={{ fontSize: 11, color: C.muted }}>JPG, PNG, or PDF</div>
                  </>
                )}
              </label>
            </div>

            <label style={label}>Note (optional)</label>
            <textarea value={bankNote} onChange={e => setBankNote(e.target.value)} rows={3} placeholder="Any additional information..." style={{ ...input, resize: "vertical", fontFamily: "inherit" }} />

            <div style={{ height: 20 }} />
            <button onClick={submitBankTransfer} disabled={busy} style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }}>
              {busy ? "Submitting..." : "Submit for Verification →"}
            </button>
          </div>
        )}

        {/* ── STEP 7: SUCCESS (card) ── */}
        {step === "success" && (
          <div style={{ ...card, textAlign: "center" }}>
            {busy ? (
              <>
                <div style={{ fontSize: 48, margin: "0 0 16px" }}>⏳</div>
                <h2 style={title}>Confirming Payment...</h2>
                <p style={subtitle}>Please wait while we verify your payment with Stripe.</p>
              </>
            ) : successData ? (
              <>
                <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#DCFCE7", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontSize: 36 }}>✓</div>
                <h2 style={{ ...title, color: C.green }}>Payment Successful!</h2>
                <p style={subtitle}>{successData.duplicate ? "This payment was already processed." : "Your payment has been received."}</p>
                <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 10, padding: 20, margin: "0 0 20px" }}>
                  {successData.totalPaid && (
                    <div style={{ fontSize: 28, fontWeight: 700, color: C.green, fontVariantNumeric: "tabular-nums" }}>
                      {fmtCur(successData.totalPaid, successData.currency)}
                    </div>
                  )}
                  {successData.receiptNo && <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Receipt: <strong>{successData.receiptNo}</strong></div>}
                </div>
                <p style={{ fontSize: 13, color: C.muted, margin: "0 0 20px" }}>📧 A receipt has been sent to <strong style={{ color: C.text }}>{successData.email}</strong></p>
                <button onClick={() => window.location.href = "/"} style={btnSecondary}>Return to Home</button>
              </>
            ) : null}
          </div>
        )}

        {/* ── STEP 8: BANK TRANSFER SUBMITTED ── */}
        {step === "pending-sent" && (
          <div style={{ ...card, textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#FEF3C7", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontSize: 36 }}>⏳</div>
            <h2 style={{ ...title, color: C.amber }}>Submitted for Verification</h2>
            <p style={subtitle}>We've received your bank transfer details. Our staff will verify and post the payment within 1 business day.</p>
            <div style={{ background: "#FFFBEB", border: "1px solid #FCD34D", borderRadius: 10, padding: 16, margin: "0 0 20px", textAlign: "left" }}>
              <div style={{ fontSize: 11, color: "#92400E", fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>What happens next?</div>
              <div style={{ fontSize: 12, color: "#78350F", lineHeight: 1.6 }}>
                1. Staff will review your slip<br />
                2. Upon approval, your fees will be marked paid<br />
                3. An official receipt will be emailed to you<br />
                4. You can check status by logging back in here
              </div>
            </div>
            <button onClick={() => window.location.href = "/"} style={btnSecondary}>Return to Home</button>
          </div>
        )}

        {/* ── ERROR STATE ── */}
        {step === "error" && (
          <div style={{ ...card, textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontSize: 36 }}>⚠️</div>
            <h2 style={{ ...title, color: C.rose }}>Something Went Wrong</h2>
            <p style={subtitle}>{error || "An unexpected error occurred."}</p>
            <button onClick={() => { setError(""); setStep("email"); setOtpCode(""); setSessionToken(""); }} style={btnSecondary}>Start Over</button>
          </div>
        )}

      </div>

      {/* Footer */}
      <div style={{ padding: "20px 24px", textAlign: "center", fontSize: 11, color: C.muted, borderTop: `1px solid ${C.border}`, background: "rgba(255,255,255,.5)" }}>
        ADVEX Management School · Secure Payment Portal<br />
        Questions? Contact <a href="mailto:support@advex.ac.th" style={{ color: C.indigo }}>support@advex.ac.th</a>
      </div>
    </div>
  );
}
