import { useState, useEffect } from "react";
import { LOGO_BLUE, LOGO_WHITE } from "./logos.js";
import * as Auth from "./services/auth.js";
import StudentApplicationForm from "./StudentApplicationForm.jsx";
import SupplementaryDocsPortal from "./SupplementaryDocsPortal.jsx";

const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap";

const C = {
  gold:       "#B8943E",
  goldDark:   "#9A7A2E",
  goldLight:  "#D4B060",
  cream:      "#FAF8F3",
  navy:       "#1A2A48",
  navy2:      "#243550",
  text:       "#1A1A2E",
  textBody:   "#3D3D56",
  muted:      "#6B6B80",
  border:     "rgba(0,0,0,.08)",
  borderGold: "rgba(184,148,62,.25)",
  shadowGold: "0 4px 20px rgba(184,148,62,.28)",
};

// ── Form directory data ──
const FORM_SECTIONS = [
  {
    category: "Applications",
    color: "#D4B060",
    cols: 2,
    items: [
      { id: "student-application", icon: "🎓", label: "Student Application", sub: "Start your enrollment", accent: "rgba(52,211,153,.08)", border: "rgba(52,211,153,.2)", action: "apply" },
      { id: "supporting-docs", icon: "📂", label: "Submit Supporting Documents", sub: "Add docs to your application", accent: "rgba(252,211,77,.06)", border: "rgba(252,211,77,.18)", action: "docs" },
      { id: "instructor-application", icon: "👨‍🏫", label: "Instructor Application", sub: "Join our teaching team" },
      { id: "partner-application", icon: "🤝", label: "Partner Application", sub: "Become a partner" },
    ],
  },
  {
    category: "Academic",
    color: "#5DCAA5",
    cols: 3,
    items: [
      { id: "graduation-request", icon: "🎓", label: "Graduation Request" },
      { id: "change-program", icon: "🔄", label: "Change Program" },
      { id: "extension-request", icon: "⏰", label: "Extension Request" },
    ],
  },
  {
    category: "Requests",
    color: "#AFA9EC",
    cols: 3,
    items: [
      { id: "leave-of-absence", icon: "🏖️", label: "Leave of Absence" },
      { id: "graduation-request", icon: "🎓", label: "Graduation Request" },
      { id: "update-information", icon: "📝", label: "Update Information" },
      { id: "withdrawal", icon: "🚪", label: "Withdrawal" },
      { id: "re-enrollment", icon: "🔙", label: "Re-enrollment" },
    ],
  },
  {
    category: "Support",
    color: "#F09595",
    cols: 3,
    items: [
      { id: "helpdesk", icon: "🛠️", label: "Helpdesk" },
      { id: "complaint", icon: "💬", label: "Feedback" },
      { id: "accommodation-request", icon: "♿", label: "Accommodation" },
    ],
  },
];

function GIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 48 48" style={{flexShrink:0}}>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.3C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/>
    </svg>
  );
}

function EyeIcon({ open }) {
  return open ? (
    <svg width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

const inp = (extra = {}) => ({
  width:"100%", padding:".75rem .95rem",
  border:`1.5px solid ${C.border}`, borderRadius:10,
  fontSize:".9rem", fontFamily:"'DM Sans',sans-serif",
  background:"#fff", color:C.text, outline:"none",
  boxSizing:"border-box", transition:"border .2s", ...extra,
});

// ══════════════════════════════════════════════════════════════════════════
export default function LoginPage({ onLogin, onPasswordLogin, loading, programs, awardBodies, billingEntities }) {
  const [email, setEmail]     = useState("");
  const [pw, setPw]           = useState("");
  const [showPw, setShowPw]   = useState(false);
  const [err, setErr]         = useState("");
  const [busy, setBusy]       = useState(false);
  const [narrow, setNarrow]   = useState(window.innerWidth < 900);
  const [lineQR, setLineQR]   = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const [showApply, setShowApply] = useState(false);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet"; link.href = FONT_URL;
    document.head.appendChild(link);
    return () => { try { document.head.removeChild(link); } catch (_) {} };
  }, []);

  useEffect(() => {
    const fn = () => setNarrow(window.innerWidth < 900);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);

  const handleGoogleLogin = async () => {
    if (loading) return;
    setErr(""); setBusy(true);
    try {
      const token      = await Auth.signIn();
      const googleUser = await Auth.getUserInfo(token);
      await onLogin(token, googleUser);
    } catch (e) {
      setErr(e.message || "Google sign-in failed. Please try again.");
    } finally { setBusy(false); }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      await onPasswordLogin(email.trim(), pw);
    } catch (e) {
      setErr(e.message || "Login failed. Check your credentials.");
    } finally { setBusy(false); }
  };

  const handleFormClick = (item) => {
    if (item.action === "apply") { setShowApply(true); return; }
    if (item.action === "docs") { setShowDocs(true); return; }
    if (item.disabled) return;
    if (item.href) { window.open(item.href, "_blank"); return; }
    window.location.href = `/?form=${item.id}`;
  };

  const logoSrc    = LOGO_WHITE || LOGO_BLUE;
  const logoFilter = LOGO_WHITE ? "none" : "brightness(0) invert(1)";

  // ── Supplementary Docs full-screen ──
  if (showDocs) {
    return <SupplementaryDocsPortal onClose={() => setShowDocs(false)} />;
  }

  // ── Student Application full-screen ──
  if (showApply) {
    return (
      <div style={{minHeight:"100vh",background:"#F0F4FF",display:"flex",flexDirection:"column"}}>
        <div style={{
          position:"sticky",top:0,zIndex:100,
          background:C.navy,
          display:"flex",alignItems:"center",gap:14,
          padding:".9rem 1.5rem",
          boxShadow:"0 2px 12px rgba(0,0,0,.25)",
        }}>
          <button onClick={()=>setShowApply(false)}
            style={{
              display:"flex",alignItems:"center",gap:8,
              background:"rgba(255,255,255,.12)",
              border:"1px solid rgba(255,255,255,.2)",
              borderRadius:8,padding:".45rem 1rem",
              color:"#fff",fontSize:".88rem",fontWeight:600,
              fontFamily:"'DM Sans',sans-serif",cursor:"pointer",
              transition:"background .2s",
            }}
            onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.2)"}
            onMouseOut ={e=>e.currentTarget.style.background="rgba(255,255,255,.12)"}>
            ← Back
          </button>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <img src={logoSrc} alt="ADVEX"
              style={{height:30,objectFit:"contain",filter:logoFilter}}/>
            <span style={{color:"rgba(255,255,255,.75)",fontSize:".85rem",fontWeight:500}}>
              Student Application Form
            </span>
          </div>
        </div>
        <div style={{flex:1,display:"flex",justifyContent:"center",
          padding:"2rem 1rem 4rem",overflowY:"auto"}}>
          <StudentApplicationForm
            programs={programs}
            awardBodies={awardBodies}
            billingEntities={billingEntities}
            onClose={()=>setShowApply(false)}
          />
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════
  // MAIN LAYOUT
  // ══════════════════════════════════════════════════════════════
  return (
    <div style={{
      minHeight:"100vh", display:"flex",
      flexDirection: narrow ? "column" : "row",
      fontFamily:"'DM Sans',sans-serif",
      background: C.cream,
    }}>

      {/* ══ LEFT PANEL — Public Forms Directory (60%) ══ */}
      <div style={{
        flex: narrow ? "none" : "0 0 60%",
        background:`linear-gradient(155deg, ${C.navy} 0%, ${C.navy2} 100%)`,
        display:"flex", flexDirection:"column",
        padding: narrow ? "2rem 1.2rem" : "2rem 2.2rem",
        position:"relative", overflow:"hidden",
        minHeight: narrow ? "auto" : "100vh",
      }}>
        {/* Decorative */}
        <div style={{position:"absolute",width:500,height:500,borderRadius:"50%",
          background:"radial-gradient(circle,rgba(184,148,62,.06),transparent 70%)",
          top:-130,right:-130,pointerEvents:"none"}}/>
        <div style={{position:"absolute",inset:0,opacity:.3,
          backgroundImage:"radial-gradient(circle at 1px 1px,rgba(184,148,62,.08) 1px,transparent 0)",
          backgroundSize:"32px 32px",pointerEvents:"none"}}/>

        <div style={{position:"relative",zIndex:2,flex:1,display:"flex",flexDirection:"column"}}>
          {/* Logo + Title */}
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
            <img src={logoSrc} alt="ADVEX" style={{height:38,objectFit:"contain",filter:logoFilter}}/>
            <div>
              <div style={{color:"#fff",fontWeight:600,fontSize:"1rem"}}>ADVEX Management School</div>
              <div style={{color:"rgba(255,255,255,.4)",fontSize:".72rem"}}>Online Forms & Services</div>
            </div>
          </div>

          {/* ── Pay Tuition Hero ── */}
          <div
            onClick={()=>{ /* payment portal link here */ }}
            style={{
              background:"linear-gradient(135deg, rgba(184,148,62,.2), rgba(184,148,62,.08))",
              border:`1px solid ${C.borderGold}`,
              borderRadius:11, padding:"14px 18px", marginBottom:18,
              cursor:"pointer", display:"flex", alignItems:"center", gap:14,
              transition:"background .2s",
            }}
            onMouseOver={e=>e.currentTarget.style.background="linear-gradient(135deg, rgba(184,148,62,.3), rgba(184,148,62,.12))"}
            onMouseOut={e=>e.currentTarget.style.background="linear-gradient(135deg, rgba(184,148,62,.2), rgba(184,148,62,.08))"}>
            <span style={{fontSize:"1.6rem"}}>💳</span>
            <div style={{flex:1}}>
              <div style={{color:C.goldLight,fontSize:".95rem",fontWeight:600}}>Pay Tuition Fee</div>
              <div style={{color:"rgba(255,255,255,.4)",fontSize:".72rem",marginTop:2}}>Secure online payment portal</div>
            </div>
            <span style={{color:C.goldLight,fontSize:"1.1rem"}}>→</span>
          </div>

          {/* ── Form Sections ── */}
          {FORM_SECTIONS.map(sec => (
            <div key={sec.category} style={{marginBottom:14}}>
              <div style={{fontSize:".65rem",color:sec.color,textTransform:"uppercase",
                letterSpacing:1.5,fontWeight:600,marginBottom:6,paddingLeft:2}}>
                {sec.category}
              </div>
              <div style={{display:"grid",gridTemplateColumns:`repeat(${sec.cols}, 1fr)`,gap:5}}>
                {sec.items.map(item => (
                  <button key={item.id + item.label} onClick={()=>handleFormClick(item)}
                    style={{
                      background: item.accent || "rgba(255,255,255,.06)",
                      border:`1px solid ${item.border || "rgba(255,255,255,.1)"}`,
                      borderRadius:9, padding: sec.cols === 2 ? "11px 12px" : "8px 10px",
                      textAlign:"left", cursor:"pointer",
                      transition:"background .15s",
                      fontFamily:"'DM Sans',sans-serif",
                    }}
                    onMouseOver={e=>e.currentTarget.style.background="rgba(255,255,255,.14)"}
                    onMouseOut={e=>e.currentTarget.style.background=item.accent||"rgba(255,255,255,.06)"}>
                    {sec.cols === 2 ? (
                      <>
                        <div style={{fontSize:"1.1rem",marginBottom:3}}>{item.icon}</div>
                        <div style={{color:"#fff",fontSize:".8rem",fontWeight:500,lineHeight:1.3}}>{item.label}</div>
                        {item.sub && <div style={{color:"rgba(255,255,255,.35)",fontSize:".65rem",marginTop:2}}>{item.sub}</div>}
                      </>
                    ) : (
                      <div style={{color:"#fff",fontSize:".72rem",fontWeight:500}}>
                        {item.icon} {item.label}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {/* ── Quick Links Footer ── */}
          <div style={{display:"flex",gap:6,marginTop:"auto",paddingTop:10,
            borderTop:"1px solid rgba(255,255,255,.08)"}}>
            <a href="https://lms.advex.ac.th" target="_blank" rel="noreferrer"
              style={{flex:1,textAlign:"center",fontSize:".7rem",color:"#93C5FD",
                background:"rgba(255,255,255,.05)",padding:"7px 6px",borderRadius:6,
                textDecoration:"none",border:"1px solid rgba(255,255,255,.08)"}}>
              💻 Learning Portal
            </a>
            <div style={{flex:1,position:"relative"}}>
              <button onClick={()=>setLineQR(v=>!v)}
                style={{width:"100%",textAlign:"center",fontSize:".7rem",color:"#4ADE80",
                  background:"rgba(255,255,255,.05)",padding:"7px 6px",borderRadius:6,
                  border:"1px solid rgba(255,255,255,.08)",cursor:"pointer",
                  fontFamily:"'DM Sans',sans-serif"}}>
                💬 LINE @advex
              </button>
              {lineQR && (
                <div style={{position:"absolute",bottom:"calc(100% + 8px)",left:"50%",
                  transform:"translateX(-50%)",background:"#fff",borderRadius:12,
                  padding:12,boxShadow:"0 8px 30px rgba(0,0,0,.25)",zIndex:10,textAlign:"center"}}>
                  <img src="https://qr-official.line.me/gs/M_618qmszx_GW.png?oat_content=qr"
                    alt="LINE QR" style={{width:110,height:110,borderRadius:8}}/>
                  <div style={{fontSize:".65rem",color:C.muted,marginTop:4}}>Scan with LINE app</div>
                  <a href="https://lin.ee/QN7W8Ic" target="_blank" rel="noreferrer"
                    style={{display:"inline-block",marginTop:6,background:"#06C755",color:"#fff",
                      borderRadius:6,padding:"4px 14px",fontSize:".7rem",fontWeight:600,
                      textDecoration:"none"}}>
                    Add Friend →
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        <style>{`@keyframes lpulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
      </div>

      {/* ══ RIGHT PANEL — Staff & Partner Login (40%) ══ */}
      <div style={{
        flex:1, display:"flex", flexDirection:"column",
        justifyContent:"center", alignItems:"center",
        padding: narrow ? "2rem 1.2rem 3rem" : "2.5rem 2rem",
        background:C.cream,
      }}>
        <div style={{width:"100%",maxWidth:360}}>

          {/* Header */}
          <div style={{marginBottom:"2rem",textAlign:"center"}}>
            {!narrow && (
              <img src={LOGO_BLUE} alt="ADVEX" style={{height:36,marginBottom:12}}/>
            )}
            <h2 style={{fontFamily:"'Playfair Display',serif",
              fontSize:"1.6rem",fontWeight:700,color:C.text,
              margin:"0 0 6px"}}>
              Staff &amp; Partner Login
            </h2>
            <p style={{color:C.muted,fontSize:".82rem",margin:0}}>
              Authorized personnel only
            </p>
          </div>

          {/* Google sign-in */}
          <div style={{marginBottom:"1rem"}}>
            <button
              onClick={handleGoogleLogin}
              disabled={busy||loading}
              style={{
                width:"100%",padding:".8rem",
                border:`1px solid ${C.border}`,borderRadius:10,
                background:"#fff",
                cursor:(busy||loading)?"not-allowed":"pointer",
                display:"flex",alignItems:"center",justifyContent:"center",gap:10,
                fontSize:".9rem",fontFamily:"'DM Sans',sans-serif",
                color:"#3c4043",fontWeight:500,
                boxShadow:"0 1px 4px rgba(0,0,0,.07)",
                opacity:(busy||loading)?.7:1,
                transition:"all .2s",
              }}
              onMouseOver={e=>{if(!busy&&!loading)e.currentTarget.style.background="#F8FAFC";}}
              onMouseOut ={e=>{e.currentTarget.style.background="#fff";}}>
              <GIcon/>
              {loading ? "Loading…" : busy ? "Signing in…" : "Sign in with Google"}
            </button>
          </div>

          {/* Divider */}
          <div style={{display:"flex",alignItems:"center",gap:12,margin:"1rem 0"}}>
            <div style={{flex:1,height:1,background:C.border}}/>
            <span style={{color:C.muted,fontSize:".75rem",whiteSpace:"nowrap"}}>or email</span>
            <div style={{flex:1,height:1,background:C.border}}/>
          </div>

          {/* Email/password form */}
          <form onSubmit={handleEmailSubmit} style={{margin:0}}>
            <div style={{marginBottom:".8rem"}}>
              <label style={{display:"block",marginBottom:4,fontSize:".72rem",
                fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:".5px"}}>
                Email Address
              </label>
              <input type="email" value={email}
                onChange={e=>setEmail(e.target.value)}
                placeholder="you@advex.ac.th" required
                style={inp()}
                onFocus={e=>e.target.style.borderColor=C.gold}
                onBlur ={e=>e.target.style.borderColor=C.border}/>
            </div>

            <div style={{marginBottom:"1rem"}}>
              <label style={{display:"block",marginBottom:4,fontSize:".72rem",
                fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:".5px"}}>
                Password
              </label>
              <div style={{position:"relative"}}>
                <input type={showPw?"text":"password"} value={pw}
                  onChange={e=>setPw(e.target.value)}
                  placeholder="••••••••" required
                  style={inp({paddingRight:42})}
                  onFocus={e=>e.target.style.borderColor=C.gold}
                  onBlur ={e=>e.target.style.borderColor=C.border}/>
                <button type="button" onClick={()=>setShowPw(v=>!v)}
                  style={{position:"absolute",right:10,top:"50%",
                    transform:"translateY(-50%)",background:"none",
                    border:"none",color:C.muted,cursor:"pointer",
                    display:"flex",alignItems:"center",padding:4}}>
                  <EyeIcon open={showPw}/>
                </button>
              </div>
            </div>

            {err && (
              <div style={{background:"rgba(220,38,38,.07)",
                border:"1px solid rgba(220,38,38,.2)",borderRadius:8,
                padding:".6rem .9rem",marginBottom:".9rem",
                color:"#B91C1C",fontSize:".82rem",lineHeight:1.5}}>
                ⚠️ {err}
              </div>
            )}

            <button type="submit" disabled={busy||loading}
              style={{width:"100%",padding:".8rem",
                background:(busy||loading)?C.muted:C.gold,
                color:"#fff",border:"none",borderRadius:10,
                fontSize:".9rem",fontWeight:600,
                fontFamily:"'DM Sans',sans-serif",
                cursor:(busy||loading)?"not-allowed":"pointer",
                boxShadow:(busy||loading)?"none":C.shadowGold,
                transition:"all .3s"}}
              onMouseOver={e=>{if(!busy&&!loading)e.currentTarget.style.background=C.goldDark;}}
              onMouseOut ={e=>{if(!busy&&!loading)e.currentTarget.style.background=C.gold;}}>
              {busy ? "Signing in…" : "Sign In →"}
            </button>

            <p style={{textAlign:"center",fontSize:".7rem",
              color:C.muted,marginTop:8,marginBottom:0}}>
              Default password:&nbsp;
              <strong style={{color:C.textBody,fontFamily:"monospace"}}>Advex@d204</strong>
            </p>
          </form>

          {/* Footer */}
          <p style={{textAlign:"center",marginTop:"1.8rem",
            color:C.muted,fontSize:".7rem",lineHeight:1.9,margin:"1.8rem 0 0"}}>
            ADVEX Management School · SMS v2026<br/>
            <a href="https://www.advex.ac.th" target="_blank" rel="noreferrer"
              style={{color:C.gold,textDecoration:"none"}}>www.advex.ac.th</a>
            {"  ·  "}
            <a href="https://lms.advex.ac.th" target="_blank" rel="noreferrer"
              style={{color:C.gold,textDecoration:"none"}}>LMS Platform</a>
          </p>
        </div>
      </div>
    </div>
  );
}
