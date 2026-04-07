import { useState } from "react";

const FORM_EMAIL_URL     = "/api/form-email";
const PAYMENT_PORTAL_URL = "/.netlify/functions/payment-portal";

const C = { navy: "#1E2D5A", green: "#06C755", bg: "#F0F4FF", card: "#FFFFFF", border: "#E2E8F0", text: "#1E293B", muted: "#64748B", rose: "#DC2626" };

export default function LineLinkPage({ lineUserId, logoSrc }) {
  const [step, setStep] = useState("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [studentName, setStudentName] = useState("");

  const sendOTP = async () => {
    if (!email || !email.includes("@")) { setError("Please enter a valid email"); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch(FORM_EMAIL_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send-otp", email, formTitle: "Link LINE Account" }) });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed to send code");
      setStep("otp");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const verifyAndLink = async () => {
    if (!otpCode || otpCode.length !== 6) { setError("Please enter the 6-digit code"); return; }
    setBusy(true); setError("");
    try {
      const otpRes = await fetch(FORM_EMAIL_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify-otp", email, code: otpCode, purpose: "payment" }) });
      const otpData = await otpRes.json();
      if (!otpData.ok) throw new Error(otpData.error || "Invalid code");
      const lookupRes = await fetch(PAYMENT_PORTAL_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lookup", email, sessionToken: otpData.sessionToken }) });
      const lookupData = await lookupRes.json();
      if (!lookupData.ok) throw new Error(lookupData.error || "No student found for this email");
      const linkRes = await fetch("/.netlify/functions/line-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, sessionToken: otpData.sessionToken, lineUserId, studentId: lookupData.student.id }) });
      const linkData = await linkRes.json();
      if (!linkData.ok) throw new Error(linkData.error || "Linking failed");
      setStudentName(`${lookupData.student.firstName} ${lookupData.student.lastName}`);
      setStep("success");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const pageWrap = { minHeight: "100vh", background: `linear-gradient(180deg, ${C.bg} 0%, #E0E7FF 100%)`, display: "flex", flexDirection: "column", fontFamily: "'Inter', -apple-system, sans-serif" };
  const header = { background: C.navy, padding: "16px 24px", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" };
  const container = { flex: 1, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 20px 60px" };
  const card = { background: C.card, borderRadius: 16, padding: 40, maxWidth: 480, width: "100%", boxShadow: "0 10px 40px rgba(30,45,90,0.12)", border: `1px solid ${C.border}` };
  const input = { width: "100%", padding: "12px 14px", border: `1.5px solid ${C.border}`, borderRadius: 10, fontSize: 14, color: C.text, background: "#fff", boxSizing: "border-box", outline: "none", fontFamily: "inherit" };
  const btnPrimary = { width: "100%", padding: "14px", background: C.green, color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
  const errorBox = { background: "#FEF2F2", border: "1px solid #FECACA", color: C.rose, padding: "10px 14px", borderRadius: 8, fontSize: 13, margin: "0 0 16px" };

  return (
    <div style={pageWrap}>
      <div style={header}>
        {logoSrc && <img src={logoSrc} alt="ADVEX" style={{ height: 36, filter: "brightness(0) invert(1)" }} />}
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>ADVEX Management School</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,.6)" }}>LINE Account Linking</div>
        </div>
      </div>
      <div style={container}>
        {step === "email" && (
          <div style={card}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ fontSize: 48, marginBottom: 8 }}>💬</div>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: C.navy, margin: "0 0 6px" }}>Link Your LINE Account</h2>
              <p style={{ fontSize: 14, color: C.muted, margin: 0 }}>Connect your LINE to receive fee reminders, receipts, and announcements.</p>
            </div>
            {error && <div style={errorBox}>{error}</div>}
            <label style={{ fontSize: 12, fontWeight: 600, color: C.text, textTransform: "uppercase", letterSpacing: ".5px", display: "block", marginBottom: 6 }}>Student Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && sendOTP()} placeholder="your.email@example.com" style={input} autoFocus />
            <div style={{ height: 16 }} />
            <button onClick={sendOTP} disabled={busy} style={{ ...btnPrimary, opacity: busy ? 0.6 : 1 }}>{busy ? "Sending..." : "Send Verification Code"}</button>
            <p style={{ fontSize: 11, color: C.muted, textAlign: "center", marginTop: 16 }}>Use the email registered in your ADVEX student account.</p>
          </div>
        )}
        {step === "otp" && (
          <div style={card}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: C.navy, margin: "0 0 6px" }}>Enter Verification Code</h2>
              <p style={{ fontSize: 14, color: C.muted, margin: 0 }}>We sent a 6-digit code to <strong style={{ color: C.text }}>{email}</strong></p>
            </div>
            {error && <div style={errorBox}>{error}</div>}
            <input type="text" inputMode="numeric" maxLength={6} value={otpCode} onChange={e => setOtpCode(e.target.value.replace(/\D/g, ""))} onKeyDown={e => e.key === "Enter" && verifyAndLink()} placeholder="000000" style={{ ...input, textAlign: "center", fontSize: 28, letterSpacing: 12, fontWeight: 700, fontFamily: "monospace" }} autoFocus />
            <div style={{ height: 16 }} />
            <button onClick={verifyAndLink} disabled={busy || otpCode.length !== 6} style={{ ...btnPrimary, opacity: (busy || otpCode.length !== 6) ? 0.5 : 1 }}>{busy ? "Linking..." : "Verify & Link Account"}</button>
            <div style={{ textAlign: "center", marginTop: 12 }}>
              <button onClick={() => { setStep("email"); setOtpCode(""); setError(""); }} style={{ background: "none", border: "none", color: C.muted, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>Use a different email</button>
            </div>
          </div>
        )}
        {step === "success" && (
          <div style={{ ...card, textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#DCFCE7", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontSize: 36 }}>✓</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: C.green, margin: "0 0 8px" }}>Account Linked!</h2>
            <p style={{ fontSize: 14, color: C.muted, margin: "0 0 20px" }}>Your LINE is now connected to <strong style={{ color: C.text }}>{studentName}</strong>.</p>
            <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 10, padding: 16, marginBottom: 20, textAlign: "left" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", marginBottom: 6 }}>You will now receive:</div>
              <div style={{ fontSize: 12, color: "#15803D", lineHeight: 1.8 }}>- Fee payment reminders (7 days before due)<br />- Overdue notices<br />- Payment confirmation receipts<br />- Important announcements</div>
            </div>
            <p style={{ fontSize: 12, color: C.muted }}>You can close this page and return to LINE.</p>
          </div>
        )}
        {step === "error" && (
          <div style={{ ...card, textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: C.rose, margin: "0 0 8px" }}>Something Went Wrong</h2>
            <p style={{ fontSize: 14, color: C.muted }}>{error}</p>
            <button onClick={() => { setStep("email"); setError(""); }} style={{ ...btnPrimary, background: C.navy, marginTop: 16 }}>Try Again</button>
          </div>
        )}
      </div>
    </div>
  );
}
