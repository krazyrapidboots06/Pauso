/**
 * ADVEX SMS — Dynamic Form Renderer
 * ──────────────────────────────────
 * All-public, config-driven. Features:
 *   - verifyIdentity: email + ref number lookup
 *   - emailVerify: OTP code sent to email before submit
 *   - Confirmation email after submit (all forms)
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
};

const readFile64 = (f) => new Promise((res, rej) => {
  if (f.size > 5242880) return rej(new Error("File > 5MB"));
  const r = new FileReader(); r.onload = () => res({ name: f.name, type: f.type, size: f.size, data: r.result }); r.onerror = () => rej(new Error("Read failed")); r.readAsDataURL(f);
});
const fmtSz = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB";

/* ═══════════ VERIFY IDENTITY ═══════════ */
const VerifyStep = ({ data, onOk, logoSrc, cfg }) => {
  const [email, setEmail] = useState("");
  const [ref, setRef] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const go = () => {
    setErr("");
    if (!email.trim() || !ref.trim()) { setErr("กรุณากรอก Email และ Reference Number"); return; }
    const stu = (data?.students || []).find(s => s.email?.toLowerCase() === email.trim().toLowerCase() && s.id?.toUpperCase() === ref.trim().toUpperCase());
    if (stu) { const prog = (data?.programs || []).find(p => p.id === stu.programId); onOk({ studentId: stu.id, name: stu.name || stu.nameTh || "", email: stu.email, program: prog?.name || stu.programId || "", programId: stu.programId || "" }); return; }
    if (name.trim()) { onOk({ studentId: ref.trim(), name: name.trim(), email: email.trim(), program: "", programId: "" }); return; }
    setErr("ไม่พบข้อมูลที่ตรงกัน — กรุณาตรวจสอบ Email และ Reference Number หรือกรอก \"ชื่อ-นามสกุล\" เพิ่มเติม");
  };
  return (
    <div style={S.container}>
      <div style={S.header}>{logoSrc && <img src={logoSrc} alt="Logo" style={S.logo} />}<h1 style={S.title}>{cfg.icon} {cfg.titleTh || cfg.title}</h1><p style={S.subtitle}>{cfg.title}</p></div>
      <div style={S.section}>
        <div style={S.secTitle}>🔐 ยืนยันตัวตน / Verify Identity</div>
        <div style={{ ...S.secDesc, marginBottom: 20 }}>กรุณากรอก Email และ Reference Number (รหัสนักศึกษา เช่น STU-XXXXX) ที่ได้รับทางอีเมล</div>
        <div style={S.fg}><label style={S.label}>Email <span style={S.req}>*</span></label><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" style={S.inp} /></div>
        <div style={S.fg}><label style={S.label}>Reference Number <span style={S.req}>*</span></label><input type="text" value={ref} onChange={e => setRef(e.target.value)} placeholder="e.g. STU-M4PQ2X" style={S.inp} /></div>
        <div style={S.fg}><label style={S.label}>ชื่อ-นามสกุล <span style={{ fontSize: 11, color: "#94A3B8" }}>(กรอกเพิ่มถ้าไม่พบข้อมูล)</span></label><input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Full name" style={S.inp} /></div>
        {err && <div style={{ padding: "10px 14px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, color: "#DC2626", fontSize: 13, marginBottom: 12 }}>{err}</div>}
        <div style={S.btnRow}><button onClick={go} style={S.btn1}>ถัดไป →</button></div>
      </div>
    </div>
  );
};

/* ═══════════ OTP STEP ═══════════ */
const OTPStep = ({ email, formTitle, onVerified, onBack }) => {
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [err, setErr] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const sendOTP = async () => {
    setSending(true); setErr("");
    try {
      const res = await fetch(FORM_EMAIL_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send-otp", email, formTitle }) });
      const data = await res.json();
      if (data.ok) { setSent(true); setCooldown(60); const iv = setInterval(() => setCooldown(c => { if (c <= 1) { clearInterval(iv); return 0; } return c - 1; }), 1000); }
      else setErr(data.error || "Failed to send code");
    } catch { setErr("Network error — please try again"); }
    finally { setSending(false); }
  };

  const verifyOTP = async () => {
    if (!code.trim()) { setErr("กรุณากรอกรหัส 6 หลัก"); return; }
    setVerifying(true); setErr("");
    try {
      const res = await fetch(FORM_EMAIL_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify-otp", email, code: code.trim() }) });
      const data = await res.json();
      if (data.ok && data.verified) onVerified();
      else setErr(data.error || "รหัสไม่ถูกต้อง");
    } catch { setErr("Network error"); }
    finally { setVerifying(false); }
  };

  return (
    <div style={S.section}>
      <div style={S.secTitle}>📧 ยืนยันอีเมล / Email Verification</div>
      <div style={S.secDesc}>เราจะส่งรหัส 6 หลักไปที่ <strong>{email}</strong> เพื่อยืนยันตัวตนก่อนส่งแบบฟอร์ม</div>
      {!sent ? (
        <div style={S.btnRow}>
          {onBack && <button onClick={onBack} style={S.btn2}>← ย้อนกลับ</button>}
          <button onClick={sendOTP} disabled={sending} style={{ ...S.btn1, ...(sending ? S.dis : {}) }}>{sending ? "กำลังส่ง..." : "📩 ส่งรหัสยืนยัน"}</button>
        </div>
      ) : (
        <>
          <div style={{ padding: "12px 16px", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 8, fontSize: 13, color: "#166534", marginBottom: 16 }}>
            ✅ ส่งรหัสไปที่ {email} แล้ว — กรุณาตรวจสอบอีเมลของคุณ (รวมถึง spam folder)
          </div>
          <div style={S.fg}>
            <label style={S.label}>Verification Code / รหัสยืนยัน <span style={S.req}>*</span></label>
            <input type="text" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" maxLength={6}
              style={{ ...S.inp, fontSize: 24, textAlign: "center", letterSpacing: 8, fontWeight: 700, maxWidth: 240 }} />
          </div>
          {err && <div style={{ padding: "10px 14px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, color: "#DC2626", fontSize: 13, marginBottom: 12 }}>{err}</div>}
          <div style={S.btnRow}>
            {onBack && <button onClick={onBack} style={S.btn2}>← ย้อนกลับ</button>}
            <button onClick={sendOTP} disabled={cooldown > 0 || sending} style={{ ...S.btn2, fontSize: 12, ...(cooldown > 0 ? S.dis : {}) }}>{cooldown > 0 ? `ส่งอีกครั้ง (${cooldown}s)` : "ส่งรหัสใหม่"}</button>
            <button onClick={verifyOTP} disabled={verifying || code.length < 6} style={{ ...S.btn1, background: "#10B981", ...(verifying || code.length < 6 ? S.dis : {}) }}>{verifying ? "กำลังตรวจสอบ..." : "✓ ยืนยัน"}</button>
          </div>
        </>
      )}
    </div>
  );
};

/* ═══════════ MAIN FORM ═══════════ */
const DynamicForm = ({ formId, data, setData, onClose, standalone, logoSrc, saveData }) => {
  const config = useMemo(() => getFormConfig(formId), [formId]);
  const [vals, setVals] = useState({});
  const [files, setFiles] = useState({});
  const [errs, setErrs] = useState({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [subErr, setSubErr] = useState(null);
  const [verified, setVerified] = useState(!config?.verifyIdentity);
  const [vInfo, setVInfo] = useState(null);
  const [otpVerified, setOtpVerified] = useState(!config?.emailVerify);
  const [showOTP, setShowOTP] = useState(false);

  if (!config) return <div style={{ textAlign: "center", padding: 40, color: "#EF4444" }}>Form not found: {formId}</div>;

  const handleVerified = (info) => {
    setVInfo(info); setVerified(true);
    const pf = {};
    config.sections.forEach(sec => sec.fields.forEach(f => {
      if (f.verifyField === "studentId") pf[f.name] = info.studentId || "";
      if (f.verifyField === "name") pf[f.name] = info.name || "";
      if (f.verifyField === "email") pf[f.name] = info.email || "";
      if (f.verifyField === "program") pf[f.name] = info.program || "";
    }));
    setVals(prev => ({ ...pf, ...prev }));
  };

  if (!verified) return <VerifyStep data={data} onOk={handleVerified} logoSrc={logoSrc} cfg={config} />;

  const secs = config.sections;
  const cur = secs[step];
  const isVis = (f) => !f.showIf || vals[f.showIf.field] === f.showIf.value;
  const setV = (n, v) => { setVals(p => ({ ...p, [n]: v })); setErrs(p => { const x = { ...p }; delete x[n]; return x; }); };

  const hFile = async (n, file, mx) => {
    if (!file) { setFiles(p => { const x = { ...p }; delete x[n]; return x; }); return; }
    if (file.size > (mx || 2) * 1048576) { setErrs(p => ({ ...p, [n]: `ไฟล์ใหญ่เกินไป (สูงสุด ${mx || 2}MB)` })); return; }
    try { const d = await readFile64(file); setFiles(p => ({ ...p, [n]: d })); setErrs(p => { const x = { ...p }; delete x[n]; return x; }); }
    catch (e) { setErrs(p => ({ ...p, [n]: e.message })); }
  };

  const validate = () => {
    const e = {};
    cur.fields.forEach(f => {
      if (!isVis(f)) return;
      if (f.required) {
        if (f.type === "file" && !files[f.name]) e[f.name] = "จำเป็นต้องแนบไฟล์";
        else if (f.type === "checkbox" && !vals[f.name]) e[f.name] = "กรุณายืนยัน";
        else if (f.type !== "file" && f.type !== "checkbox" && (!vals[f.name] || (typeof vals[f.name] === "string" && !vals[f.name].trim()))) e[f.name] = "กรุณากรอกข้อมูล";
      }
      if (f.type === "email" && vals[f.name] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals[f.name])) e[f.name] = "Email ไม่ถูกต้อง";
    });
    setErrs(e); return Object.keys(e).length === 0;
  };

  // Get email for OTP from either vInfo or form values
  const getEmail = () => vInfo?.email || vals.email || vals.contactEmail || "";

  const submit = async () => {
    setBusy(true); setSubErr(null);
    try {
      const subId = generateSubmissionId();
      const sub = {
        id: subId, formId: config.id, formTitle: config.title,
        data: { ...vals },
        files: Object.keys(files).length > 0 ? Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { name: v.name, type: v.type, size: v.size, data: v.data }])) : undefined,
        status: "new", submittedAt: new Date().toISOString(),
        submittedBy: vInfo ? { email: vInfo.email, name: vInfo.name, refNumber: vInfo.studentId } : { email: vals.email || vals.contactEmail || "anonymous", name: vals.fullNameEn || vals.fullName || vals.contactName || "Anonymous" },
        workflow: config.workflow, category: config.category,
        emailVerified: config.emailVerify ? true : false,
      };
      const upd = { ...data }; if (!upd.formSubmissions) upd.formSubmissions = [];
      upd.formSubmissions.unshift(sub);
      if (saveData) await saveData(upd); else if (setData) setData(upd);

      // Send confirmation email (async, don't block)
      const email = getEmail();
      if (email) {
        fetch(FORM_EMAIL_API, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send-confirmation", email,
            formTitle: config.titleTh || config.title, submissionId: subId,
            submittedData: vals, submittedAt: sub.submittedAt,
            submitterName: sub.submittedBy.name,
          }),
        }).catch(e => console.warn("Confirmation email failed:", e));
      }
      setDone(true);
    } catch (e) { console.error(e); setSubErr("ส่งแบบฟอร์มไม่สำเร็จ กรุณาลองอีกครั้ง"); }
    finally { setBusy(false); }
  };

  // Handle "next" on last form section: if emailVerify → show OTP, else submit
  const handleLastNext = () => {
    if (!validate()) return;
    if (config.emailVerify && !otpVerified) { setShowOTP(true); return; }
    submit();
  };

  if (done) return (
    <div style={S.container}><div style={S.ok}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: "#10B981", marginBottom: 8 }}>ส่งเรียบร้อยแล้ว!</div>
      <div style={{ fontSize: 14, color: "#64748B", lineHeight: 1.6 }}>{config.successMessageTh || config.successMessage || "Form submitted successfully."}</div>
      <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 8 }}>📧 อีเมลยืนยันถูกส่งไปที่ {getEmail()}</div>
      <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center" }}>
        {onClose && <button onClick={onClose} style={S.btn2}>ปิด</button>}
        <button onClick={() => { setVals({}); setFiles({}); setErrs({}); setStep(0); setDone(false); setVerified(!config.verifyIdentity); setVInfo(null); setOtpVerified(!config.emailVerify); setShowOTP(false); }} style={S.btn1}>ส่งอีกครั้ง</button>
      </div>
    </div></div>
  );

  // ── OTP screen ──
  if (showOTP && !otpVerified) {
    const email = getEmail();
    return (
      <div style={S.container}>
        <div style={S.header}>{logoSrc && <img src={logoSrc} alt="Logo" style={S.logo} />}<h1 style={S.title}>{config.icon} {config.titleTh || config.title}</h1></div>
        <OTPStep email={email} formTitle={config.titleTh || config.title} onVerified={() => { setOtpVerified(true); setShowOTP(false); submit(); }} onBack={() => setShowOTP(false)} />
        {standalone && <div style={{ textAlign: "center", marginTop: 32, fontSize: 11, color: "#94A3B8" }}>© {new Date().getFullYear()} ADVEX Management School</div>}
      </div>
    );
  }

  const renderField = (f) => {
    if (!isVis(f)) return null;
    const v = vals[f.name] || ""; const er = errs[f.name]; const is = { ...S.inp, ...(er ? S.inpErr : {}) }; const af = f.verifyField && vInfo;
    let inp;
    switch (f.type) {
      case "text": case "email": case "tel": case "number": case "date":
        inp = <input type={f.type} value={v} onChange={e => setV(f.name, e.target.value)} placeholder={f.placeholder || ""} style={{ ...is, ...(af ? { background: "#F0F9FF", color: "#3B82F6" } : {}) }} readOnly={!!af} min={f.min} max={f.max} />; break;
      case "select":
        inp = <select value={v} onChange={e => setV(f.name, e.target.value)} style={{ ...S.sel, ...(er ? S.inpErr : {}) }}><option value="">— เลือก —</option>{(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}</select>; break;
      case "program-select":
        inp = <select value={v} onChange={e => setV(f.name, e.target.value)} style={{ ...S.sel, ...(er ? S.inpErr : {}) }}><option value="">— เลือกหลักสูตร —</option>{(data?.programs || []).filter(p => p.status !== "Inactive").map(p => <option key={p.id} value={p.id}>{p.name}{p.awardBody ? ` (${p.awardBody})` : ""}</option>)}</select>; break;
      case "agency-select":
        inp = <select value={v} onChange={e => setV(f.name, e.target.value)} style={S.sel}><option value="">— ไม่มี —</option>{(data?.agencies || []).filter(a => a.status === "Active").map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>; break;
      case "textarea":
        inp = <textarea value={v} onChange={e => setV(f.name, e.target.value)} rows={f.rows || 3} placeholder={f.placeholder || ""} style={{ ...S.ta, ...(er ? S.inpErr : {}) }} />; break;
      case "radio":
        inp = <div style={S.rdGrp}>{(f.options || []).map(o => <label key={o} style={{ ...S.rdLbl, ...(v === o ? S.rdSel : {}) }} onClick={() => setV(f.name, o)}><input type="radio" name={f.name} checked={v === o} onChange={() => setV(f.name, o)} style={{ margin: 0 }} />{o}</label>)}</div>; break;
      case "checkbox":
        inp = <label style={S.cbLbl}><input type="checkbox" checked={!!v} onChange={e => setV(f.name, e.target.checked)} />{f.labelTh || f.label}</label>; break;
      case "file":
        inp = <div><input type="file" accept={f.accept || "*"} onChange={e => hFile(f.name, e.target.files[0], f.maxSizeMB)} style={S.fInp} />{files[f.name] && <div style={S.fPrev}>📎 {files[f.name].name} ({fmtSz(files[f.name].size)})<span onClick={() => setFiles(p => { const x = { ...p }; delete x[f.name]; return x; })} style={{ cursor: "pointer", marginLeft: "auto", color: "#EF4444" }}>✕</span></div>}</div>; break;
      default: inp = <input type="text" value={v} onChange={e => setV(f.name, e.target.value)} style={is} />;
    }
    return (
      <div key={f.name} style={S.fg}>
        {f.type !== "checkbox" && <label style={S.label}>{f.labelTh || f.label}{f.required && <span style={S.req}>*</span>}{af && <span style={{ fontSize: 10, color: "#3B82F6", marginLeft: 6 }}>✓ auto</span>}</label>}
        {inp}{er && <div style={S.err}>{er}</div>}
      </div>
    );
  };

  const cat = FORM_CATEGORIES[config.category];
  const tSteps = secs.length + (config.verifyIdentity ? 1 : 0) + (config.emailVerify ? 1 : 0);
  const dStep = step + (config.verifyIdentity ? 1 : 0);
  const isLastSection = step === secs.length - 1;

  return (
    <div style={S.container}>
      <div style={S.header}>
        {logoSrc && <img src={logoSrc} alt="Logo" style={S.logo} />}
        <h1 style={S.title}>{config.icon} {config.titleTh || config.title}</h1>
        <p style={S.subtitle}>{config.title}</p>
        {cat && <span style={{ fontSize: 11, color: cat.color, background: cat.color + "15", padding: "2px 10px", borderRadius: 12, fontWeight: 500 }}>{cat.icon} {cat.labelTh}</span>}
        {vInfo && <div style={{ marginTop: 8, fontSize: 12, color: "#3B82F6", background: "rgba(59,130,246,0.06)", padding: "4px 12px", borderRadius: 8, display: "inline-block" }}>👤 {vInfo.name} ({vInfo.email})</div>}
      </div>
      {tSteps > 1 && <div><div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748B", marginBottom: 4 }}><span>ขั้นตอน {dStep + 1} / {tSteps}</span><span>{cur.titleTh || cur.title}</span></div><div style={{ display: "flex", gap: 4, marginBottom: 24 }}>{Array.from({ length: tSteps }).map((_, i) => <div key={i} style={S.stepItem(i === dStep, i < dStep)} />)}</div></div>}
      <div style={S.section}>
        <div style={S.secTitle}>{cur.titleTh || cur.title}</div>
        {(cur.descriptionTh || cur.description) && <div style={S.secDesc}>{cur.descriptionTh || cur.description}</div>}
        <div style={{ marginTop: 16 }}>{cur.fields.map(renderField)}</div>
      </div>
      {subErr && <div style={{ padding: "10px 16px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, color: "#DC2626", fontSize: 13, marginBottom: 16 }}>{subErr}</div>}
      {config.emailVerify && isLastSection && <div style={{ padding: "10px 16px", background: "#FFF7ED", border: "1px solid #FED7AA", borderRadius: 8, fontSize: 12, color: "#9A3412", marginBottom: 8 }}>📧 ฟอร์มนี้ต้องยืนยันอีเมลก่อนส่ง — ระบบจะส่งรหัส 6 หลักไปที่อีเมลของคุณ</div>}
      <div style={S.btnRow}>
        {onClose && step === 0 && <button onClick={onClose} style={S.btn2}>ยกเลิก</button>}
        {step > 0 && <button onClick={() => setStep(step - 1)} style={S.btn2}>← ย้อนกลับ</button>}
        {!isLastSection ? (
          <button onClick={() => { if (validate()) setStep(step + 1); }} style={S.btn1}>ถัดไป →</button>
        ) : (
          <button onClick={handleLastNext} disabled={busy} style={{ ...S.btn1, background: config.emailVerify ? "#F59E0B" : "#10B981", ...(busy ? S.dis : {}) }}>
            {busy ? "กำลังส่ง..." : config.emailVerify ? "📧 ยืนยันอีเมลและส่ง" : "✓ ส่งแบบฟอร์ม"}
          </button>
        )}
      </div>
      {standalone && <div style={{ textAlign: "center", marginTop: 32, fontSize: 11, color: "#94A3B8" }}>© {new Date().getFullYear()} ADVEX Management School • sms.advex.ac.th</div>}
    </div>
  );
};

export default DynamicForm;
