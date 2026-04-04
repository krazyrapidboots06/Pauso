// SupplementaryDocsPortal.jsx
// Public portal — students upload additional documents after applying
// No login required; verified by firstName + lastName + email
import { useState } from "react";
import { LOGO_BLUE, LOGO_WHITE } from "./logos.js";

const C = {
  gold:      "#B8943E",
  goldDark:  "#9A7A2E",
  navy:      "#1A2A48",
  navy2:     "#243550",
  cream:     "#FAF8F3",
  text:      "#1A1A2E",
  muted:     "#6B6B80",
  border:    "rgba(0,0,0,.08)",
};

const inp = (extra={}) => ({
  width:"100%", padding:".75rem .95rem",
  border:`1.5px solid ${C.border}`, borderRadius:10,
  fontSize:".9rem", fontFamily:"'DM Sans',sans-serif",
  background:"#fff", color:C.text, outline:"none",
  boxSizing:"border-box", transition:"border .2s", ...extra,
});

// ── Helpers ────────────────────────────────────────────────────────────────
const fmtSize = (b) => b > 1024*1024 ? (b/1024/1024).toFixed(1)+" MB" : Math.round(b/1024)+" KB";

const readAsBase64 = (file) => new Promise((res,rej) => {
  const r = new FileReader();
  r.onload = e => res(e.target.result);
  r.onerror = rej;
  r.readAsDataURL(file);
});

// ── Single upload row ──────────────────────────────────────────────────────
function DocUploadRow({ label, docId, existing, onUpload }) {
  const [busy, setBusy] = useState(false);

  const handleFile = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 10*1024*1024) { alert(f.name+" exceeds 10MB"); return; }
    setBusy(true);
    const data = await readAsBase64(f);
    onUpload(docId, { name: f.name, size: f.size, data, uploadedAt: new Date().toISOString(), label });
    setBusy(false);
    e.target.value = "";
  };

  return (
    <div style={{
      display:"flex", alignItems:"center", gap:12,
      padding:".75rem 1rem",
      background: existing ? "rgba(16,185,129,.04)" : "rgba(248,250,252,1)",
      border: `1px solid ${existing ? "rgba(16,185,129,.2)" : C.border}`,
      borderRadius:10, marginBottom:8,
    }}>
      <span style={{fontSize:"1.1rem",flexShrink:0}}>{existing ? "✅" : "📄"}</span>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontWeight:600,fontSize:".88rem",color:C.text}}>{label}</div>
        {existing
          ? <div style={{fontSize:".75rem",color:"#059669",marginTop:2}}>
              {existing.name} · {fmtSize(existing.size)}
              {existing.uploadedAt && ` · ${new Date(existing.uploadedAt).toLocaleDateString()}`}
            </div>
          : <div style={{fontSize:".75rem",color:C.muted,marginTop:2}}>Not yet submitted</div>
        }
      </div>
      <label style={{
        flexShrink:0,
        padding:"5px 14px",
        background: existing ? "rgba(16,185,129,.12)" : C.gold,
        color: existing ? "#065F46" : "#fff",
        borderRadius:7, fontSize:".78rem", fontWeight:600,
        cursor: busy ? "not-allowed" : "pointer",
        opacity: busy ? .7 : 1,
        fontFamily:"'DM Sans',sans-serif",
        whiteSpace:"nowrap",
      }}>
        {busy ? "Uploading…" : existing ? "Replace" : "Upload"}
        <input type="file" accept="image/*,.pdf" style={{display:"none"}} onChange={handleFile} disabled={busy}/>
      </label>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
export default function SupplementaryDocsPortal({ onClose }) {
  const [step,       setStep]       = useState("lookup"); // lookup | docs | done
  const [firstName,  setFirstName]  = useState("");
  const [lastName,   setLastName]   = useState("");
  const [email,      setEmail]      = useState("");
  const [err,        setErr]        = useState("");
  const [busy,       setBusy]       = useState(false);
  const [application, setApplication] = useState(null);
  const [allData,    setAllData]    = useState(null);
  const [saving,     setSaving]     = useState(false);
  const [saved,      setSaved]      = useState(false);

  const logoSrc    = LOGO_WHITE || LOGO_BLUE;
  const logoFilter = LOGO_WHITE ? "none" : "brightness(0) invert(1)";

  // ── Step 1: Look up application ────────────────────────────────────────
  const handleLookup = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const res = await fetch("/.netlify/functions/data", { method: "GET" });
      if (!res.ok) throw new Error("Unable to reach server. Please try again.");
      const data = await res.json();
      setAllData(data);
      const app = (data.applications || []).find(a =>
        a.email?.toLowerCase().trim() === email.toLowerCase().trim() &&
        a.firstName?.toLowerCase().trim() === firstName.toLowerCase().trim() &&
        a.lastName?.toLowerCase().trim() === lastName.toLowerCase().trim()
      );
      if (!app) throw new Error("No application found matching those details. Please check your name and email exactly as entered when you applied.");
      setApplication(app);
      setStep("docs");
    } catch (e) {
      setErr(e.message);
    } finally { setBusy(false); }
  };

  // ── Upload handler: update doc in local state + save to Blobs ──────────
  const handleDocUpload = async (docId, docObj) => {
    const updatedApp = {
      ...application,
      docs: { ...(application.docs || {}), [docId]: docObj },
    };
    setApplication(updatedApp);
    setSaving(true);
    try {
      const updatedData = {
        ...allData,
        applications: (allData.applications || []).map(a =>
          a.id === application.id ? updatedApp : a
        ),
      };
      setAllData(updatedData);
      await fetch("/.netlify/functions/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedData),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (_) {
      alert("Upload saved locally but could not sync to server. Please try again.");
    } finally { setSaving(false); }
  };

  // ── Build required doc list ─────────────────────────────────────────────
  const FIXED_DOCS = [
    { id: "id_card",         label: "ID Card / Passport" },
    { id: "highest_edu",     label: "Highest Education Certificate" },
    { id: "transcript",      label: "Academic Transcript" },
    { id: "cv",              label: "CV / Resume" },
    { id: "photo",           label: "Passport-size Photo" },
  ];

  const customDocs = Object.entries(application?.docs || {})
    .filter(([k]) => k.startsWith("other_"))
    .map(([k, v]) => ({ id: k, label: v.label || k.replace("other_","").replace(/_/g," ") }));

  const allDocs = [...FIXED_DOCS, ...customDocs];
  const submittedCount = allDocs.filter(d => application?.docs?.[d.id]?.data).length;

  // ── NEW custom doc ──────────────────────────────────────────────────────
  const [newDocName, setNewDocName] = useState("");
  const handleNewDoc = async (e) => {
    const f = e.target.files?.[0]; if (!f || !newDocName.trim()) return;
    if (f.size > 10*1024*1024) { alert(f.name+" exceeds 10MB"); return; }
    const docId = "other_" + newDocName.trim().toLowerCase().replace(/\s+/g,"_") + "_" + Date.now();
    const data = await readAsBase64(f);
    await handleDocUpload(docId, { name:f.name, size:f.size, data, label:newDocName.trim(), uploadedAt:new Date().toISOString() });
    setNewDocName("");
    e.target.value = "";
  };

  // ══════════════════════════════════════════════════════════════════════
  return (
    <div style={{minHeight:"100vh",background:"#F0F4FF",display:"flex",flexDirection:"column"}}>
      {/* Top bar */}
      <div style={{
        position:"sticky",top:0,zIndex:100,
        background:C.navy,
        display:"flex",alignItems:"center",gap:14,
        padding:".9rem 1.5rem",
        boxShadow:"0 2px 12px rgba(0,0,0,.25)",
      }}>
        <button onClick={onClose}
          style={{
            display:"flex",alignItems:"center",gap:8,
            background:"rgba(255,255,255,.12)",
            border:"1px solid rgba(255,255,255,.2)",
            borderRadius:8,padding:".45rem 1rem",
            color:"#fff",fontSize:".88rem",fontWeight:600,
            fontFamily:"'DM Sans',sans-serif",cursor:"pointer",
          }}
          onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.2)"}
          onMouseOut ={e=>e.currentTarget.style.background="rgba(255,255,255,.12)"}>
          ← Back
        </button>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <img src={logoSrc} alt="ADVEX"
            style={{height:30,objectFit:"contain",filter:logoFilter}}/>
          <span style={{color:"rgba(255,255,255,.75)",fontSize:".85rem",fontWeight:500}}>
            Upload Supporting Documents
          </span>
        </div>
        {saving && (
          <span style={{marginLeft:"auto",background:"rgba(251,191,36,.2)",
            border:"1px solid rgba(251,191,36,.4)",color:"#FCD34D",
            borderRadius:20,padding:"3px 12px",fontSize:".78rem",fontWeight:600}}>
            Saving…
          </span>
        )}
        {saved && (
          <span style={{marginLeft:"auto",background:"rgba(16,185,129,.2)",
            border:"1px solid rgba(16,185,129,.4)",color:"#6EE7B7",
            borderRadius:20,padding:"3px 12px",fontSize:".78rem",fontWeight:600}}>
            ✓ Saved
          </span>
        )}
      </div>

      {/* Content */}
      <div style={{flex:1,display:"flex",justifyContent:"center",
        padding:"2.5rem 1rem 4rem",overflowY:"auto"}}>
        <div style={{width:"100%",maxWidth:520}}>

          {/* ── Step 1: Lookup ── */}
          {step === "lookup" && (
            <div style={{background:"#fff",borderRadius:16,padding:"2rem",
              boxShadow:"0 4px 24px rgba(0,0,0,.08)",border:"1px solid rgba(0,0,0,.06)"}}>
              <div style={{textAlign:"center",marginBottom:"1.8rem"}}>
                <div style={{fontSize:40,marginBottom:10}}>📂</div>
                <h2 style={{fontSize:"1.4rem",fontWeight:700,color:C.text,margin:"0 0 6px"}}>
                  Submit Additional Documents
                </h2>
                <p style={{color:C.muted,fontSize:".88rem",margin:0}}>
                  Enter your details exactly as used when applying
                </p>
              </div>

              <form onSubmit={handleLookup}>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
                  <div>
                    <label style={{display:"block",marginBottom:5,fontSize:".78rem",
                      fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:".5px"}}>
                      First Name
                    </label>
                    <input value={firstName} onChange={e=>setFirstName(e.target.value)}
                      placeholder="e.g. Somchai" required style={inp()}
                      onFocus={e=>e.target.style.borderColor=C.gold}
                      onBlur ={e=>e.target.style.borderColor=C.border}/>
                  </div>
                  <div>
                    <label style={{display:"block",marginBottom:5,fontSize:".78rem",
                      fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:".5px"}}>
                      Last Name
                    </label>
                    <input value={lastName} onChange={e=>setLastName(e.target.value)}
                      placeholder="e.g. Wongsuk" required style={inp()}
                      onFocus={e=>e.target.style.borderColor=C.gold}
                      onBlur ={e=>e.target.style.borderColor=C.border}/>
                  </div>
                </div>

                <div style={{marginBottom:"1.4rem"}}>
                  <label style={{display:"block",marginBottom:5,fontSize:".78rem",
                    fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:".5px"}}>
                    Email Address (used when applying)
                  </label>
                  <input type="email" value={email} onChange={e=>setEmail(e.target.value)}
                    placeholder="your@email.com" required style={inp()}
                    onFocus={e=>e.target.style.borderColor=C.gold}
                    onBlur ={e=>e.target.style.borderColor=C.border}/>
                </div>

                {err && (
                  <div style={{background:"rgba(220,38,38,.07)",
                    border:"1px solid rgba(220,38,38,.2)",borderRadius:8,
                    padding:".65rem 1rem",marginBottom:"1rem",
                    color:"#B91C1C",fontSize:".85rem",lineHeight:1.5}}>
                    ⚠️ {err}
                  </div>
                )}

                <button type="submit" disabled={busy}
                  style={{width:"100%",padding:".85rem",
                    background: busy ? C.muted : C.gold,
                    color:"#fff",border:"none",borderRadius:10,
                    fontSize:".95rem",fontWeight:600,
                    fontFamily:"'DM Sans',sans-serif",
                    cursor: busy ? "not-allowed" : "pointer",
                    boxShadow: busy ? "none" : "0 4px 16px rgba(184,148,62,.28)"}}>
                  {busy ? "Looking up…" : "Find My Application →"}
                </button>
              </form>
            </div>
          )}

          {/* ── Step 2: Upload Docs ── */}
          {step === "docs" && application && (
            <>
              {/* Application header */}
              <div style={{background:"linear-gradient(135deg,#1A2A48,#243550)",
                borderRadius:16,padding:"1.2rem 1.5rem",marginBottom:16,color:"#fff"}}>
                <div style={{fontSize:".7rem",color:"rgba(255,255,255,.5)",
                  textTransform:"uppercase",letterSpacing:2,marginBottom:4}}>
                  Application Found
                </div>
                <div style={{fontWeight:700,fontSize:"1.05rem"}}>
                  {application.firstName} {application.lastName}
                </div>
                <div style={{fontSize:".85rem",color:"rgba(255,255,255,.6)",marginTop:2}}>
                  Ref: <strong style={{color:"#D4B060"}}>{application.ref}</strong>
                  {" · "}{application.programName}
                </div>
                <div style={{marginTop:10,display:"flex",alignItems:"center",gap:8}}>
                  <div style={{flex:1,height:6,background:"rgba(255,255,255,.15)",borderRadius:3}}>
                    <div style={{
                      height:6,borderRadius:3,
                      background: submittedCount === allDocs.length ? "#10B981" : C.gold,
                      width:`${Math.round(submittedCount/allDocs.length*100)}%`,
                      transition:"width .3s",
                    }}/>
                  </div>
                  <span style={{fontSize:".75rem",color:"rgba(255,255,255,.6)",whiteSpace:"nowrap"}}>
                    {submittedCount}/{allDocs.length} docs
                  </span>
                </div>
              </div>

              {/* Document list */}
              <div style={{background:"#fff",borderRadius:16,padding:"1.5rem",
                boxShadow:"0 4px 24px rgba(0,0,0,.08)",border:"1px solid rgba(0,0,0,.06)",
                marginBottom:16}}>
                <div style={{fontWeight:700,fontSize:".9rem",color:C.text,marginBottom:12}}>
                  Required Documents
                </div>
                {allDocs.map(d => (
                  <DocUploadRow
                    key={d.id}
                    label={d.label}
                    docId={d.id}
                    existing={application.docs?.[d.id]?.data ? application.docs[d.id] : null}
                    onUpload={handleDocUpload}
                  />
                ))}
              </div>

              {/* Add new doc */}
              <div style={{background:"#fff",borderRadius:16,padding:"1.5rem",
                boxShadow:"0 4px 24px rgba(0,0,0,.08)",border:"1px solid rgba(0,0,0,.06)"}}>
                <div style={{fontWeight:700,fontSize:".9rem",color:C.text,marginBottom:4}}>
                  Additional Documents
                </div>
                <p style={{color:C.muted,fontSize:".82rem",margin:"0 0 12px"}}>
                  Upload any other supporting documents requested by admissions.
                </p>
                <div style={{display:"flex",gap:8}}>
                  <input value={newDocName} onChange={e=>setNewDocName(e.target.value)}
                    placeholder="Document name (e.g. Work Certificate)"
                    style={inp({flex:1})}
                    onFocus={e=>e.target.style.borderColor=C.gold}
                    onBlur ={e=>e.target.style.borderColor=C.border}/>
                  <label style={{
                    flexShrink:0,padding:".75rem 1.1rem",
                    background: newDocName.trim() ? C.navy : "#E2E8F0",
                    color: newDocName.trim() ? "#fff" : "#94A3B8",
                    borderRadius:10,fontSize:".85rem",fontWeight:600,
                    cursor: newDocName.trim() ? "pointer" : "not-allowed",
                    fontFamily:"'DM Sans',sans-serif",whiteSpace:"nowrap",
                  }}>
                    📎 Upload
                    <input type="file" accept="image/*,.pdf" style={{display:"none"}}
                      onChange={handleNewDoc} disabled={!newDocName.trim()}/>
                  </label>
                </div>
              </div>

              <p style={{textAlign:"center",color:C.muted,fontSize:".78rem",marginTop:16}}>
                Documents are saved automatically after each upload.<br/>
                Questions? Email <a href="mailto:admission@advex.ac.th"
                  style={{color:C.gold}}>admission@advex.ac.th</a> with your ref: <strong>{application.ref}</strong>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
