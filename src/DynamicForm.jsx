/**
 * ADVEX SMS — Dynamic Form Renderer
 * ──────────────────────────────────
 * Flow:
 *   1. Enter email (required by all forms with emailVerify)
 *   2. If emailMustExist: lookup in data.students + data.users
 *      (must match personal/school email). If not found → error.
 *   3. Send OTP → verify → (auto-fill if found in system) → show form
 *   4. Submit → save + send confirmation email
 */
import { useState, useMemo } from "react";
import { getFormConfig, FORM_CATEGORIES, generateSubmissionId } from "./formConfigs";

const FORM_EMAIL_API = "/api/form-email";

/* ── Styles ── */
const S = {
  container: { maxWidth: 720, margin: "0 auto", padding: "24px 16px", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" },
  header: { textAlign: "center", marginBottom: 32 },
  logo: { width: 120, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: 700, color: "#1E293B", margin: "0 0 4px" },
  subtitle: { fontSize: 14, color: "#64748B", margin: 0 },
  section: { background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: "20px 24px", marginBottom: 16 },
  secTitle: { fontSize: 15, fontWeight: 600, color: "#1E293B", margin: "0 0 4px" },
  secDesc: { fontSize: 12, color: "#64748B", margin: "0 0 16px" },
  fg: { marginBottom: 16 },
  label: { display: "block", fontSize: 13, fontWeight: 500, color: "#334155", marginBottom: 4 },
  req: { color: "#EF4444", marginLeft: 2 },
  inp: { width: "100%", padding: "8px 12px", fontSize: 14, border: "1px solid #CBD5E1", borderRadius: 8, outline: "none", boxSizing: "border-box", background: "#fff" },
  inpErr: { borderColor: "#EF4444" },
  sel: { width: "100%", padding: "8px 12px", fontSize: 14, border: "1px solid #CBD5E1", borderRadius: 8, outline: "none", background: "#fff", cursor: "pointer", boxSizing: "border-box" },
  ta: { width: "100%", padding: "8px 12px", fontSize: 14, border: "1px solid #CBD5E1", borderRadius: 8, outline: "none", resize: "vertical", fontFamily: "inherit", boxSizing: "border-box", background: "#fff" },
  rdGrp: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 },
  rdLbl: { display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 8, border: "1px solid #CBD5E1", cursor: "pointer", fontSize: 13, background: "#fff" },
  rdSel: { borderColor: "#3B82F6", background: "rgba(59,130,246,0.05)", color: "#3B82F6", fontWeight: 500 },
  cbLbl: { display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#334155", cursor: "pointer", padding: "4px 0" },
  fInp: { display: "block", width: "100%", padding: "8px 12px", fontSize: 13, border: "1px dashed #CBD5E1", borderRadius: 8, cursor: "pointer", boxSizing: "border-box", background: "#F8FAFC" },
  fPrev: { display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: "#F0F9FF", borderRadius: 6, fontSize: 12, color: "#3B82F6", marginTop: 6 },
  err: { fontSize: 11, color: "#EF4444", marginTop: 2 },
  stepItem: (a, d) => ({ flex: 1, height: 4, borderRadius: 2, background: d ? "#3B82F6" : a ? "#93C5FD" : "#E2E8F0" }),
  btnRow: { display: "flex", gap: 12, marginTop: 24, justifyContent: "flex-end" },
  btn1: { padding: "10px 28px", fontSize: 14, fontWeight: 600, border: "none", borderRadius: 8, background: "#3B82F6", color: "#fff", cursor: "pointer" },
  btn2: { padding: "10px 28px", fontSize: 14, fontWeight: 500, border: "1px solid #CBD5E1", borderRadius: 8, background: "#fff", color: "#334155", cursor: "pointer" },
  dis: { opacity: 0.5, cursor: "not-allowed" },
  ok: { textAlign: "center", padding: "48px 24px", background: "#fff", borderRadius: 16, border: "1px solid #E2E8F0", maxWidth: 480, margin: "0 auto" },
  alertOk: { padding: "10px 14px", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 8, fontSize: 13, color: "#166534", marginBottom: 16 },
  alertErr: { padding: "10px 14px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, color: "#DC2626", fontSize: 13, marginBottom: 12 },
};

const readFile64 = (f) => new Promise((res, rej) => {
  if (f.size > 5242880) return rej(new Error("File > 5MB"));
  const r = new FileReader(); r.onload = () => res({ name: f.name, type: f.type, size: f.size, data: r.result }); r.onerror = () => rej(new Error("Read failed")); r.readAsDataURL(f);
});
const fmtSz = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";

/* ═══════════ EMAIL LOOKUP ═══════════ */
function findPersonByEmail(data, email) {
  const e = email.toLowerCase().trim();
  const stu = (data?.students || []).find(s =>
    s.email?.toLowerCase() === e ||
    s.schoolEmail?.toLowerCase() === e ||
    s.personalEmail?.toLowerCase() === e
  );
  if (stu) {
    const prog = (data?.programs || []).find(p => p.id === stu.programId);
    return { found: true, type: "student", studentId: stu.id, name: stu.name || stu.nameTh || "", email: e, program: prog?.name || "", programId: stu.programId || "" };
  }
  const usr = (data?.users || []).find(u => u.email?.toLowerCase() === e);
  if (usr) return { found: true, type: "user", name: usr.name || "", email: e, role: usr.role || "" };
  return { found: false, email: e };
}

/* ═══════════ EMAIL + OTP STEP ═══════════ */
const EmailOTPStep = ({ data, onVerified, logoSrc, cfg }) => {
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState("email"); // email | otp
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [personInfo, setPersonInfo] = useState(null);

  const startCooldown = () => {
    setCooldown(60);
    const iv = setInterval(() => setCooldown(c => { if (c <= 1) { clearInterval(iv); return 0; } return c - 1; }), 1000);
  };

  const handleSubmitEmail = async () => {
    setErr("");
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr("Please enter a valid email address."); return;
    }
    // Check if email must exist in system
    if (cfg.emailMustExist) {
      const person = findPersonByEmail(data, email);
      if (!person.found) {
        setErr("This email is not registered in our system. Please use the email address associated with your student or staff account.");
        return;
      }
      setPersonInfo(person);
    } else {
      setPersonInfo({ found: false, email: email.trim().toLowerCase() });
    }
    setBusy(true);
    try {
      const res = await fetch(FORM_EMAIL_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send-otp", email: email.trim(), formTitle: cfg.title }) });
      const d = await res.json();
      if (d.ok) { setPhase("otp"); startCooldown(); }
      else setErr(d.error || "Failed to send verification code.");
    } catch { setErr("Network error. Please try again."); }
    finally { setBusy(false); }
  };

  const handleVerifyOTP = async () => {
    if (!code.trim() || code.length < 6) { setErr("Please enter the 6-digit code."); return; }
    setBusy(true); setErr("");
    try {
      const res = await fetch(FORM_EMAIL_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify-otp", email: email.trim(), code: code.trim() }) });
      const d = await res.json();
      if (d.ok && d.verified) onVerified(personInfo);
      else setErr(d.error || "Invalid code. Please try again.");
    } catch { setErr("Network error."); }
    finally { setBusy(false); }
  };

  const resendOTP = async () => {
    setBusy(true); setErr("");
    try {
      const res = await fetch(FORM_EMAIL_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send-otp", email: email.trim(), formTitle: cfg.title }) });
      const d = await res.json();
      if (d.ok) startCooldown();
      else setErr(d.error || "Failed to resend.");
    } catch { setErr("Network error."); }
    finally { setBusy(false); }
  };

  return (
    <div style={S.container}>
      <div style={S.header}>
        {logoSrc && <img src={logoSrc} alt="Logo" style={S.logo} />}
        <h1 style={S.title}>{cfg.icon} {cfg.title}</h1>
        <p style={S.subtitle}>Email verification required</p>
      </div>
      <div style={S.section}>
        {phase === "email" ? (
          <>
            <div style={S.secTitle}>📧 Enter your email</div>
            <div style={S.secDesc}>
              {cfg.emailMustExist
                ? "Please enter the email address associated with your account (personal or school email). We will send a verification code to confirm your identity."
                : "Please enter your email address. We will send a verification code to confirm it's you."}
            </div>
            <div style={S.fg}>
              <label style={S.label}>Email address <span style={S.req}>*</span></label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" style={S.inp}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleSubmitEmail(); } }} />
            </div>
            {err && <div style={S.alertErr}>{err}</div>}
            <div style={S.btnRow}>
              <button onClick={handleSubmitEmail} disabled={busy} style={{ ...S.btn1, ...(busy ? S.dis : {}) }}>
                {busy ? "Sending..." : "Send verification code →"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={S.secTitle}>📨 Enter verification code</div>
            <div style={S.alertOk}>✅ Code sent to <strong>{email}</strong> — please check your inbox (and spam folder).</div>
            <div style={S.fg}>
              <label style={S.label}>6-digit code <span style={S.req}>*</span></label>
              <input type="text" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000" maxLength={6}
                style={{ ...S.inp, fontSize: 24, textAlign: "center", letterSpacing: 8, fontWeight: 700, maxWidth: 240 }}
                onKeyDown={e => { if (e.key === "Enter" && code.length === 6) { e.preventDefault(); handleVerifyOTP(); } }} />
            </div>
            {err && <div style={S.alertErr}>{err}</div>}
            <div style={S.btnRow}>
              <button onClick={() => { setPhase("email"); setCode(""); setErr(""); }} style={S.btn2}>← Change email</button>
              <button onClick={resendOTP} disabled={cooldown > 0 || busy} style={{ ...S.btn2, fontSize: 12, ...(cooldown > 0 ? S.dis : {}) }}>
                {cooldown > 0 ? `Resend (${cooldown}s)` : "Resend code"}
              </button>
              <button onClick={handleVerifyOTP} disabled={busy || code.length < 6} style={{ ...S.btn1, background: "#10B981", ...(busy || code.length < 6 ? S.dis : {}) }}>
                {busy ? "Verifying..." : "✓ Verify & continue"}
              </button>
            </div>
          </>
        )}
      </div>
      <div style={{ textAlign: "center", marginTop: 16, fontSize: 11, color: "#94A3B8" }}>
        © {new Date().getFullYear()} ADVEX Management School
      </div>
    </div>
  );
};

/* ═══════════ MAIN FORM ═══════════ */
const DynamicForm = ({ formId, data, setData, onClose, standalone, logoSrc, saveData }) => {
  const config = useMemo(() => getFormConfig(formId, data), [formId, data]);
  const [vals, setVals] = useState({});
  const [files, setFiles] = useState({});
  const [errs, setErrs] = useState({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [subErr, setSubErr] = useState(null);
  const [verified, setVerified] = useState(!config?.emailVerify);
  const [vInfo, setVInfo] = useState(null);

  if (!config) return <div style={{ textAlign: "center", padding: 40, color: "#EF4444" }}>Form not found: {formId}</div>;

  const handleVerified = (info) => {
    setVInfo(info); setVerified(true);
    // Auto-fill from system lookup if found
    if (info.found) {
      const pf = {};
      config.sections.forEach(sec => sec.fields.forEach(f => {
        if (f.name === "email" || f.name === "contactEmail") pf[f.name] = info.email || "";
        if (f.name === "fullName" || f.name === "fullNameEn" || f.name === "contactName") pf[f.name] = info.name || "";
        if (f.name === "studentId") pf[f.name] = info.studentId || "";
        if (f.name === "programName" || f.name === "currentProgram") pf[f.name] = info.program || "";
        if (f.name === "programId") pf[f.name] = info.programId || "";
      }));
      setVals(pf);
    } else {
      // Just pre-fill email for application forms
      const pf = {};
      config.sections.forEach(sec => sec.fields.forEach(f => {
        if (f.name === "email" || f.name === "contactEmail") pf[f.name] = info.email || "";
      }));
      setVals(pf);
    }
  };

  if (!verified) return <EmailOTPStep data={data} onVerified={handleVerified} logoSrc={logoSrc} cfg={config} />;

  const secs = config.sections;
  const cur = secs[step];
  const isVis = (f) => !f.showIf || vals[f.showIf.field] === f.showIf.value;
  const setV = (n, v) => { setVals(p => ({ ...p, [n]: v })); setErrs(p => { const x = { ...p }; delete x[n]; return x; }); };

  const hFile = async (n, file, mx) => {
    if (!file) { setFiles(p => { const x = { ...p }; delete x[n]; return x; }); return; }
    if (file.size > (mx || 2) * 1048576) { setErrs(p => ({ ...p, [n]: `File too large (max ${mx || 2}MB)` })); return; }
    try { const d = await readFile64(file); setFiles(p => ({ ...p, [n]: d })); setErrs(p => { const x = { ...p }; delete x[n]; return x; }); }
    catch (e) { setErrs(p => ({ ...p, [n]: e.message })); }
  };

  const validate = () => {
    const e = {};
    cur.fields.forEach(f => {
      if (!isVis(f)) return;
      if (f.required) {
        if (f.type === "file" && !files[f.name]) e[f.name] = "File required";
        else if (f.type === "checkbox" && !vals[f.name]) e[f.name] = "Please confirm";
        else if (f.type !== "file" && f.type !== "checkbox" && (!vals[f.name] || (typeof vals[f.name] === "string" && !vals[f.name].trim()))) e[f.name] = "Required";
      }
      if (f.type === "email" && vals[f.name] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals[f.name])) e[f.name] = "Invalid email";
    });
    setErrs(e); return Object.keys(e).length === 0;
  };

  const getEmail = () => vInfo?.email || vals.email || vals.contactEmail || "";

  const submit = async () => {
    if (!validate()) return;
    setBusy(true); setSubErr(null);
    try {
      const subId = generateSubmissionId();
      const sub = {
        id: subId, formId: config.id, formTitle: config.title,
        data: { ...vals },
        files: Object.keys(files).length > 0 ? Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { name: v.name, type: v.type, size: v.size, data: v.data }])) : undefined,
        status: "new", submittedAt: new Date().toISOString(),
        submittedBy: vInfo && vInfo.found
          ? { email: vInfo.email, name: vInfo.name, studentId: vInfo.studentId, type: vInfo.type }
          : { email: getEmail(), name: vals.fullNameEn || vals.fullName || vals.contactName || "Anonymous" },
        workflow: config.workflow, category: config.category,
        emailVerified: true,
      };
      const upd = { ...data }; if (!upd.formSubmissions) upd.formSubmissions = [];
      upd.formSubmissions.unshift(sub);
      if (saveData) await saveData(upd); else if (setData) setData(upd);

      // Send confirmation email (async)
      const email = getEmail();
      if (email) {
        fetch(FORM_EMAIL_API, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send-confirmation", email,
            formTitle: config.title, submissionId: subId,
            submittedData: vals, submittedAt: sub.submittedAt,
            submitterName: sub.submittedBy.name,
          }),
        }).catch(e => console.warn("Confirmation email failed:", e));
      }
      setDone(true);
    } catch (e) { console.error(e); setSubErr("Failed to submit. Please try again."); }
    finally { setBusy(false); }
  };

  if (done) return (
    <div style={S.container}><div style={S.ok}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: "#10B981", marginBottom: 8 }}>Submitted successfully!</div>
      <div style={{ fontSize: 14, color: "#64748B", lineHeight: 1.6 }}>{config.successMessage || "Your submission has been received."}</div>
      <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 8 }}>📧 A confirmation email has been sent to {getEmail()}</div>
      <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center" }}>
        {onClose && <button onClick={onClose} style={S.btn2}>Close</button>}
        <button onClick={() => { setVals({}); setFiles({}); setErrs({}); setStep(0); setDone(false); setVerified(!config.emailVerify); setVInfo(null); }} style={S.btn1}>Submit another</button>
      </div>
    </div></div>
  );

  const renderField = (f) => {
    if (!isVis(f)) return null;
    const v = vals[f.name] || ""; const er = errs[f.name]; const is = { ...S.inp, ...(er ? S.inpErr : {}) };
    const isAuto = vInfo?.found && (["email","fullName","fullNameEn","contactName","studentId","programName","currentProgram","programId"].includes(f.name));
    let inp;
    switch (f.type) {
      case "text": case "email": case "tel": case "number":
        inp = <input type={f.type} value={v} onChange={e => setV(f.name, e.target.value)} placeholder={f.placeholder || ""} style={{ ...is, ...(isAuto ? { background: "#F0F9FF", color: "#3B82F6" } : {}) }} readOnly={!!isAuto} min={f.min} max={f.max} />; break;
      case "date": {
        const parts = (v || "").split("-"); const yy = parts[0] || ""; const mm = parts[1] || ""; const dd = parts[2] || "";
        const setDate = (d, m, y) => { if (d && m && y && y.length === 4) setV(f.name, `${y}-${m.padStart(2,"0")}-${d.padStart(2,"0")}`); else setV(f.name, `${y||""}-${m||""}-${d||""}`); };
        const ds = { ...S.inp, width: 60, textAlign: "center", ...(er ? S.inpErr : {}) };
        const ys = { ...ds, width: 80 };
        inp = (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="text" inputMode="numeric" maxLength={2} placeholder="DD" value={dd} onChange={e => { const x = e.target.value.replace(/\D/g,"").slice(0,2); setDate(x, mm, yy); }} style={ds} />
            <span style={{ color: "#94A3B8", fontSize: 14 }}>/</span>
            <input type="text" inputMode="numeric" maxLength={2} placeholder="MM" value={mm} onChange={e => { const x = e.target.value.replace(/\D/g,"").slice(0,2); setDate(dd, x, yy); }} style={ds} />
            <span style={{ color: "#94A3B8", fontSize: 14 }}>/</span>
            <input type="text" inputMode="numeric" maxLength={4} placeholder="YYYY" value={yy} onChange={e => { const x = e.target.value.replace(/\D/g,"").slice(0,4); setDate(dd, mm, x); }} style={ys} />
          </div>
        ); break;
      }
      case "select":
        inp = <select value={v} onChange={e => setV(f.name, e.target.value)} style={{ ...S.sel, ...(er ? S.inpErr : {}) }}><option value="">— Select —</option>{(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}</select>; break;
      case "program-select":
        inp = <select value={v} onChange={e => setV(f.name, e.target.value)} style={{ ...S.sel, ...(er ? S.inpErr : {}) }}><option value="">— Select Program —</option>{(data?.programs || []).filter(p => p.status !== "Inactive").map(p => <option key={p.id} value={p.id}>{p.name}{p.awardBody ? ` (${p.awardBody})` : ""}</option>)}</select>; break;
      case "agency-select":
        inp = <select value={v} onChange={e => setV(f.name, e.target.value)} style={S.sel}><option value="">— None —</option>{(data?.agencies || []).filter(a => a.status === "Active").map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>; break;
      case "textarea":
        inp = <textarea value={v} onChange={e => setV(f.name, e.target.value)} rows={f.rows || 3} placeholder={f.placeholder || ""} style={{ ...S.ta, ...(er ? S.inpErr : {}) }} />; break;
      case "radio":
        inp = <div style={S.rdGrp}>{(f.options || []).map(o => <label key={o} style={{ ...S.rdLbl, ...(v === o ? S.rdSel : {}) }} onClick={() => setV(f.name, o)}><input type="radio" name={f.name} checked={v === o} onChange={() => setV(f.name, o)} style={{ margin: 0 }} />{o}</label>)}</div>; break;
      case "checkbox":
        inp = <label style={S.cbLbl}><input type="checkbox" checked={!!v} onChange={e => setV(f.name, e.target.checked)} />{f.label}</label>; break;
      case "file":
        inp = <div><input type="file" accept={f.accept || "*"} onChange={e => hFile(f.name, e.target.files[0], f.maxSizeMB)} style={S.fInp} />{files[f.name] && <div style={S.fPrev}>📎 {files[f.name].name} ({fmtSz(files[f.name].size)})<span onClick={() => setFiles(p => { const x = { ...p }; delete x[f.name]; return x; })} style={{ cursor: "pointer", marginLeft: "auto", color: "#EF4444" }}>✕</span></div>}</div>; break;
      default: inp = <input type="text" value={v} onChange={e => setV(f.name, e.target.value)} style={is} />;
    }
    return (
      <div key={f.name} style={S.fg}>
        {f.type !== "checkbox" && <label style={S.label}>{f.label}{f.required && <span style={S.req}>*</span>}{isAuto && <span style={{ fontSize: 10, color: "#3B82F6", marginLeft: 6 }}>✓ auto-filled</span>}</label>}
        {inp}{er && <div style={S.err}>{er}</div>}
      </div>
    );
  };

  const cat = FORM_CATEGORIES[config.category];
  const isLastSection = step === secs.length - 1;

  return (
    <div style={S.container}>
      <div style={S.header}>
        {logoSrc && <img src={logoSrc} alt="Logo" style={S.logo} />}
        <h1 style={S.title}>{config.icon} {config.title}</h1>
        {cat && <span style={{ fontSize: 11, color: cat.color, background: cat.color + "15", padding: "2px 10px", borderRadius: 12, fontWeight: 500 }}>{cat.icon} {cat.label}</span>}
        {vInfo && (
          <div style={{ marginTop: 8, fontSize: 12, color: "#10B981", background: "rgba(16,185,129,0.08)", padding: "4px 12px", borderRadius: 8, display: "inline-block" }}>
            ✅ Verified: {vInfo.email}{vInfo.found && vInfo.name ? ` (${vInfo.name})` : ""}
          </div>
        )}
      </div>
      {secs.length > 1 && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748B", marginBottom: 4 }}>
            <span>Step {step + 1} / {secs.length}</span>
            <span>{cur.title}</span>
          </div>
          <div style={{ display: "flex", gap: 4, marginBottom: 24 }}>
            {secs.map((_, i) => <div key={i} style={S.stepItem(i === step, i < step)} />)}
          </div>
        </div>
      )}
      <div style={S.section}>
        <div style={S.secTitle}>{cur.title}</div>
        {cur.description && <div style={S.secDesc}>{cur.description}</div>}
        <div style={{ marginTop: 16 }}>{cur.fields.map(renderField)}</div>
      </div>
      {subErr && <div style={S.alertErr}>{subErr}</div>}
      <div style={S.btnRow}>
        {onClose && step === 0 && <button onClick={onClose} style={S.btn2}>Cancel</button>}
        {step > 0 && <button onClick={() => setStep(step - 1)} style={S.btn2}>← Back</button>}
        {!isLastSection ? (
          <button onClick={() => { if (validate()) setStep(step + 1); }} style={S.btn1}>Next →</button>
        ) : (
          <button onClick={submit} disabled={busy} style={{ ...S.btn1, background: "#10B981", ...(busy ? S.dis : {}) }}>
            {busy ? "Submitting..." : "✓ Submit"}
          </button>
        )}
      </div>
      {standalone && <div style={{ textAlign: "center", marginTop: 32, fontSize: 11, color: "#94A3B8" }}>© {new Date().getFullYear()} ADVEX Management School • sms.advex.ac.th</div>}
    </div>
  );
};

export default DynamicForm;
