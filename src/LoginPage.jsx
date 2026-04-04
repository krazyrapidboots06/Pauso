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

const PUBLIC_LINKS = [
  {
    icon: "🎓", label: "Apply Now",
    sub: "Start your application",
    color: "#34D399", action: "apply",
  },
  {
    icon: "📂", label: "Upload Documents",
    sub: "Submit missing application docs",
    color: "#FCD34D", action: "docs",
  },
  {
    icon: "💳", label: "Pay Tuition Fee",
    sub: "Payment portal — coming soon",
    color: "rgba(255,255,255,.45)", disabled: true,
  },
  {
    icon: "💻", label: "Learning Portal",
    sub: "lms.advex.ac.th",
    color: "#93C5FD", href: "https://lms.advex.ac.th", external: true,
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
export default function LoginPage({ onLogin, onPasswordLogin, loading,
  programs=[], awardBodies=[], billingEntities=[] }) {

  const [email,     setEmail]     = useState("");
  const [pw,        setPw]        = useState("");
  const [showPw,    setShowPw]    = useState(false);
  const [err,       setErr]       = useState("");
  const [busy,      setBusy]      = useState(false);
  const [narrow,    setNarrow]    = useState(window.innerWidth < 860);
  const [lineQR,    setLineQR]    = useState(false);
  const [showApply, setShowApply] = useState(false);
  const [showDocs,  setShowDocs]  = useState(false);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet"; link.href = FONT_URL;
    document.head.appendChild(link);
    return () => { try { document.head.removeChild(link); } catch (_) {} };
  }, []);

  useEffect(() => {
    const fn = () => setNarrow(window.innerWidth < 860);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);

  // ── Google login ───────────────────────────────────────────────────────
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

  // ── Email/password login ───────────────────────────────────────────────
  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      await onPasswordLogin(email.trim(), pw);
    } catch (e) {
      setErr(e.message || "Login failed. Check your credentials.");
    } finally { setBusy(false); }
  };

  const handleLinkClick = (l) => {
    if (l.disabled) return;
    if (l.action === "apply") { setShowApply(true); return; }
    if (l.action === "docs")  { setShowDocs(true);  return; }
    if (l.href) window.open(l.href, "_blank");
  };

  const logoSrc    = LOGO_WHITE || LOGO_BLUE;
  const logoFilter = LOGO_WHITE ? "none" : "brightness(0) invert(1)";

  // ── Supplementary Docs full-screen ────────────────────────────────────
  if (showDocs) {
    return <SupplementaryDocsPortal onClose={() => setShowDocs(false)} />;
  }

  // ── Student Application full-screen ────────────────────────────────────
  if (showApply) {
    return (
      <div style={{minHeight:"100vh",background:"#F0F4FF",display:"flex",flexDirection:"column"}}>
        {/* Back bar */}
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
            ← Back to Login
          </button>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <img src={logoSrc} alt="ADVEX"
              style={{height:30,objectFit:"contain",filter:logoFilter}}/>
            <span style={{color:"rgba(255,255,255,.75)",fontSize:".85rem",fontWeight:500}}>
              Student Application Form
            </span>
          </div>
        </div>

        {/* Form content */}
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

  // ── Main login layout ──────────────────────────────────────────────────
  return (
    <div style={{
      minHeight:"100vh",display:"flex",
      flexDirection: narrow ? "column" : "row",
      fontFamily:"'DM Sans',sans-serif",
      background:C.cream,
    }}>

      {/* ══ LEFT PANEL — Public Area ══ */}
      <div style={{
        flex: narrow ? "none" : "0 0 42%",
        background:`linear-gradient(155deg, ${C.navy} 0%, ${C.navy2} 100%)`,
        display:"flex",flexDirection:"column",
        justifyContent:"center",alignItems:"center",
        padding: narrow ? "2rem 1.5rem" : "3.5rem 3rem",
        position:"relative",overflow:"hidden",
        minHeight: narrow ? "auto" : "100vh",
      }}>
        {/* Decorative glows */}
        <div style={{position:"absolute",width:500,height:500,borderRadius:"50%",
          background:"radial-gradient(circle,rgba(184,148,62,.08),transparent 70%)",
          top:-130,right:-130,pointerEvents:"none"}}/>
        <div style={{position:"absolute",width:360,height:360,borderRadius:"50%",
          background:"radial-gradient(circle,rgba(46,196,182,.05),transparent 70%)",
          bottom:-90,left:-90,pointerEvents:"none"}}/>
        <div style={{position:"absolute",inset:0,opacity:.35,
          backgroundImage:"radial-gradient(circle at 1px 1px,rgba(184,148,62,.1) 1px,transparent 0)",
          backgroundSize:"32px 32px",pointerEvents:"none"}}/>

        <div style={{position:"relative",zIndex:2,width:"100%",maxWidth:380}}>
          {/* Logo */}
          <div style={{textAlign:"center",marginBottom:"1.4rem"}}>
            <img src={logoSrc} alt="ADVEX Management School"
              style={{height:50,objectFit:"contain",filter:logoFilter}}/>
          </div>

          {/* "Public Area" badge */}
          <div style={{textAlign:"center",marginBottom:"1.2rem"}}>
            <span style={{display:"inline-flex",alignItems:"center",gap:7,
              background:"rgba(184,148,62,.18)",border:`1px solid ${C.borderGold}`,
              padding:".35rem 1rem",borderRadius:50}}>
              <span style={{width:5,height:5,borderRadius:"50%",background:C.gold,
                display:"inline-block",animation:"lpulse 2s infinite"}}/>
              <span style={{fontSize:".7rem",color:C.goldLight,
                textTransform:"uppercase",letterSpacing:2,fontWeight:600}}>
                Public Area
              </span>
            </span>
          </div>

          {/* Title — show on desktop only */}
          {!narrow && (
            <h1 style={{fontFamily:"'Playfair Display',serif",
              fontSize:"2rem",fontWeight:700,color:"#fff",
              lineHeight:1.15,margin:"0 0 1.2rem",textAlign:"center"}}>
              ADVEX&nbsp;<em style={{fontStyle:"normal",color:C.goldLight}}>SMS</em>
            </h1>
          )}

          {/* Public quick links — always visible (desktop + mobile) */}
          <div style={{marginBottom:"1rem"}}>
            {PUBLIC_LINKS.map(l => (
              <button key={l.label} onClick={()=>handleLinkClick(l)}
                disabled={l.disabled}
                style={{
                  display:"flex",alignItems:"center",gap:12,width:"100%",
                  background:"rgba(255,255,255,.07)",
                  border:"1px solid rgba(255,255,255,.12)",
                  borderRadius:11,padding:".7rem 1rem",marginBottom:8,
                  textAlign:"left",cursor:l.disabled?"default":"pointer",
                  opacity:l.disabled?.5:1,transition:"background .2s",
                }}
                onMouseOver={e=>{if(!l.disabled)e.currentTarget.style.background="rgba(255,255,255,.14)";}}
                onMouseOut ={e=>{e.currentTarget.style.background="rgba(255,255,255,.07)";}}>
                <span style={{fontSize:"1.15rem",lineHeight:1}}>{l.icon}</span>
                <div style={{flex:1}}>
                  <div style={{color:"#fff",fontWeight:600,fontSize:".9rem",lineHeight:1.2}}>
                    {l.label}
                  </div>
                  <div style={{color:"rgba(255,255,255,.5)",fontSize:".72rem",marginTop:2}}>
                    {l.sub}
                  </div>
                </div>
                {!l.disabled && (
                  <span style={{color:"rgba(255,255,255,.4)",fontSize:".9rem"}}>→</span>
                )}
              </button>
            ))}

            {/* LINE */}
            <div style={{
              background:"rgba(255,255,255,.07)",
              border:"1px solid rgba(255,255,255,.12)",
              borderRadius:11,padding:".7rem 1rem",
            }}>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <span style={{fontSize:"1.15rem",lineHeight:1}}>💬</span>
                <div style={{flex:1}}>
                  <div style={{color:"#fff",fontWeight:600,fontSize:".9rem"}}>Add LINE Official</div>
                  <div style={{color:"rgba(255,255,255,.5)",fontSize:".72rem",marginTop:2}}>
                    @advex · Ask admissions questions
                  </div>
                </div>
                <div style={{display:"flex",gap:6,flexShrink:0}}>
                  <button onClick={()=>setLineQR(v=>!v)}
                    style={{background:"rgba(61,208,104,.18)",
                      border:"1px solid rgba(61,208,104,.35)",
                      color:"#4ADE80",borderRadius:7,padding:"4px 10px",
                      fontSize:".72rem",fontWeight:600,cursor:"pointer",
                      fontFamily:"'DM Sans',sans-serif",whiteSpace:"nowrap"}}>
                    {lineQR?"Hide":"QR"}
                  </button>
                  <a href="https://lin.ee/QN7W8Ic" target="_blank" rel="noreferrer"
                    style={{background:"#06C755",color:"#fff",borderRadius:7,
                      padding:"4px 10px",fontSize:".72rem",fontWeight:600,
                      textDecoration:"none",display:"inline-block",whiteSpace:"nowrap"}}>
                    Add →
                  </a>
                </div>
              </div>
              {lineQR && (
                <div style={{textAlign:"center",marginTop:10,paddingTop:10,
                  borderTop:"1px solid rgba(255,255,255,.1)"}}>
                  <img
                    src="https://qr-official.line.me/gs/M_618qmszx_GW.png?oat_content=qr"
                    alt="LINE QR Code"
                    style={{width:120,height:120,borderRadius:10,
                      background:"#fff",padding:6,boxSizing:"border-box"}}/>
                  <p style={{color:"rgba(255,255,255,.5)",fontSize:".7rem",margin:"6px 0 0"}}>
                    Scan with LINE app to add
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
        <style>{`@keyframes lpulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
      </div>

      {/* ══ RIGHT PANEL — Login ══ */}
      <div style={{flex:1,display:"flex",flexDirection:"column",
        justifyContent:"center",alignItems:"center",
        padding: narrow ? "2rem 1.2rem 3rem" : "3rem",
        background:C.cream}}>

        <div style={{width:"100%",maxWidth:400}}>

          {/* Header — Staff & Partner Login as main title */}
          <div style={{marginBottom:"2rem",textAlign:"center"}}>
            <h2 style={{fontFamily:"'Playfair Display',serif",
              fontSize:"1.9rem",fontWeight:700,color:C.text,
              margin:"0 0 6px"}}>
              Staff &amp; Partner Login
            </h2>
            <p style={{color:C.muted,fontSize:".88rem",margin:0}}>
              Sign in to access the SMS portal
            </p>
          </div>

          {/* Google sign-in */}
          <div style={{marginBottom:"1rem"}}>
            <button
              onClick={handleGoogleLogin}
              disabled={busy||loading}
              style={{
                width:"100%",padding:".85rem",
                border:`1px solid ${C.border}`,borderRadius:10,
                background:"#fff",
                cursor:(busy||loading)?"not-allowed":"pointer",
                display:"flex",alignItems:"center",justifyContent:"center",gap:10,
                fontSize:".95rem",fontFamily:"'DM Sans',sans-serif",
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
          <div style={{display:"flex",alignItems:"center",gap:12,margin:"1.1rem 0"}}>
            <div style={{flex:1,height:1,background:C.border}}/>
            <span style={{color:C.muted,fontSize:".78rem",whiteSpace:"nowrap"}}>
              or sign in with email
            </span>
            <div style={{flex:1,height:1,background:C.border}}/>
          </div>

          {/* Email/password form */}
          <form onSubmit={handleEmailSubmit} style={{margin:0}}>
            <div style={{marginBottom:".9rem"}}>
              <label style={{display:"block",marginBottom:5,fontSize:".78rem",
                fontWeight:600,color:C.muted,
                textTransform:"uppercase",letterSpacing:".5px"}}>
                Email Address
              </label>
              <input type="email" value={email}
                onChange={e=>setEmail(e.target.value)}
                placeholder="you@advex.ac.th" required
                style={inp()}
                onFocus={e=>e.target.style.borderColor=C.gold}
                onBlur ={e=>e.target.style.borderColor=C.border}/>
            </div>

            <div style={{marginBottom:"1.2rem"}}>
              <label style={{display:"block",marginBottom:5,fontSize:".78rem",
                fontWeight:600,color:C.muted,
                textTransform:"uppercase",letterSpacing:".5px"}}>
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
                padding:".65rem 1rem",marginBottom:"1rem",
                color:"#B91C1C",fontSize:".85rem",lineHeight:1.5}}>
                ⚠️ {err}
              </div>
            )}

            <button type="submit" disabled={busy||loading}
              style={{width:"100%",padding:".85rem",
                background:(busy||loading)?C.muted:C.gold,
                color:"#fff",border:"none",borderRadius:10,
                fontSize:".95rem",fontWeight:600,
                fontFamily:"'DM Sans',sans-serif",
                cursor:(busy||loading)?"not-allowed":"pointer",
                boxShadow:(busy||loading)?"none":C.shadowGold,
                transition:"all .3s"}}
              onMouseOver={e=>{if(!busy&&!loading)e.currentTarget.style.background=C.goldDark;}}
              onMouseOut ={e=>{if(!busy&&!loading)e.currentTarget.style.background=C.gold;}}>
              {busy ? "Signing in…" : "Sign In →"}
            </button>
          </form>

          {/* Footer */}
          <p style={{textAlign:"center",marginTop:"1.8rem",
            color:C.muted,fontSize:".73rem",lineHeight:1.9,margin:"1.8rem 0 0"}}>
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
