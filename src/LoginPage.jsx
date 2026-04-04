import { useState, useEffect, useRef } from "react";
import { LOGO_BLUE } from "./logos.js";
import * as Auth from "./services/auth.js";

// ─── Google Fonts ──────────────────────────────────────────────────────────
const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap";

// ─── Design tokens (same as landing page) ─────────────────────────────────
const C = {
  gold:        "#B8943E",
  goldDark:    "#9A7A2E",
  goldLight:   "#D4B060",
  cream:       "#FAF8F3",
  navy:        "#1A2A48",
  navy2:       "#243550",
  text:        "#1A1A2E",
  textBody:    "#3D3D56",
  muted:       "#6B6B80",
  border:      "rgba(0,0,0,.08)",
  borderGold:  "rgba(184,148,62,.25)",
  shadowGold:  "0 4px 20px rgba(184,148,62,.28)",
};

// ─── Inline styles helpers ─────────────────────────────────────────────────
const inp = (extra = {}) => ({
  width: "100%", padding: ".8rem 1rem",
  border: `1.5px solid ${C.border}`, borderRadius: 10,
  fontSize: ".95rem", fontFamily: "'DM Sans',sans-serif",
  background: "#fff", color: C.text, outline: "none",
  boxSizing: "border-box", transition: "border .2s", ...extra,
});

// ─── Feature bullets (left panel) ─────────────────────────────────────────
const FEATURES = [
  { icon: "📚", label: "Student & Program Management"   },
  { icon: "💰", label: "Finance & Accounting"           },
  { icon: "📋", label: "Application Processing"         },
  { icon: "🎓", label: "Moodle LMS Integration"        },
  { icon: "🤝", label: "Partner Network"                },
];

// ─── Google SVG ───────────────────────────────────────────────────────────
function GIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.3C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/>
    </svg>
  );
}

// ─── Eye icon ─────────────────────────────────────────────────────────────
function EyeIcon({ open }) {
  return open ? (
    <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

// ══════════════════════════════════════════════════════════════════════════
export default function LoginPage({ onLogin, onPasswordLogin, loading, programs = [] }) {
  const [mode,    setMode]    = useState("google");   // "google" | "email"
  const [email,   setEmail]   = useState("");
  const [pw,      setPw]      = useState("");
  const [showPw,  setShowPw]  = useState(false);
  const [err,     setErr]     = useState("");
  const [busy,    setBusy]    = useState(false);
  const [narrow,  setNarrow]  = useState(window.innerWidth < 860);
  const googleBtnRef = useRef(null);

  // Inject Google Fonts
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet"; link.href = FONT_URL;
    document.head.appendChild(link);
    return () => { try { document.head.removeChild(link); } catch (_) {} };
  }, []);

  // Responsive breakpoint
  useEffect(() => {
    const fn = () => setNarrow(window.innerWidth < 860);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);

  // Render Google Identity button into the ref div when ready
  useEffect(() => {
    if (loading || !googleBtnRef.current) return;
    if (typeof window.google === "undefined") return;
    try {
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "signin_with",
        shape: "rectangular",
        logo_alignment: "left",
        width: googleBtnRef.current.offsetWidth || 380,
      });
    } catch (e) { /* library not ready yet */ }
  }, [loading, mode, narrow]);

  // Email + password submit
  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      await onPasswordLogin(email.trim(), pw);
    } catch (e) {
      setErr(e.message || "Login failed. Check your credentials.");
    } finally {
      setBusy(false);
    }
  };

  // ── Google sign-in (token client fallback if renderButton unavailable) ──
  const handleGoogleToken = () => {
    if (loading) return;
    try {
      const clientId = Auth.GOOGLE_CLIENT_ID ||
        (window.__ADVEX__ && window.__ADVEX__.clientId) || "";
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "openid email profile",
        callback: async (resp) => {
          if (resp.error) { setErr("Google sign-in failed."); return; }
          try {
            const info = await fetch(
              "https://www.googleapis.com/oauth2/v3/userinfo",
              { headers: { Authorization: `Bearer ${resp.access_token}` } }
            ).then(r => r.json());
            onLogin(resp.access_token, {
              email: info.email, name: info.name, picture: info.picture,
            });
          } catch (_) { setErr("Could not fetch Google profile."); }
        },
      });
      client.requestAccessToken({ prompt: "" });
    } catch (e) { setErr("Google sign-in unavailable. Use email/password."); }
  };

  // ── Apply Now —  open the public application form in same tab ─────────
  const handleApply = () => {
    window.location.href = "/?apply=1";
  };

  // ─────────────────────────────── RENDER ─────────────────────────────────
  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: narrow ? "column" : "row",
      fontFamily: "'DM Sans',sans-serif",
      background: C.cream,
    }}>

      {/* ══ LEFT — Branding panel ══ */}
      <div style={{
        flex: narrow ? "none" : "0 0 42%",
        background: `linear-gradient(155deg, ${C.navy} 0%, ${C.navy2} 100%)`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        padding: narrow ? "2.5rem 1.5rem" : "3.5rem",
        position: "relative",
        overflow: "hidden",
        minHeight: narrow ? 220 : "100vh",
      }}>

        {/* decorative glow circles */}
        <div style={{position:"absolute",width:480,height:480,borderRadius:"50%",
          background:"radial-gradient(circle,rgba(184,148,62,.07),transparent 70%)",
          top:-120,right:-120,pointerEvents:"none"}}/>
        <div style={{position:"absolute",width:340,height:340,borderRadius:"50%",
          background:"radial-gradient(circle,rgba(46,196,182,.04),transparent 70%)",
          bottom:-80,left:-80,pointerEvents:"none"}}/>
        <div style={{position:"absolute",inset:0,opacity:.35,
          backgroundImage:"radial-gradient(circle at 1px 1px,rgba(184,148,62,.09) 1px,transparent 0)",
          backgroundSize:"34px 34px",pointerEvents:"none"}}/>

        <div style={{position:"relative",zIndex:2,textAlign:"center",maxWidth:360}}>
          {/* Logo */}
          <img src={LOGO_BLUE} alt="ADVEX"
            style={{height:50,marginBottom:"1.6rem",objectFit:"contain",
              filter:"brightness(0) invert(1)"}}/>

          {/* Badge */}
          <div style={{display:"inline-flex",alignItems:"center",gap:8,
            background:"rgba(184,148,62,.14)",border:`1px solid ${C.borderGold}`,
            padding:".4rem 1rem",borderRadius:50,marginBottom:"1.4rem"}}>
            <span style={{width:6,height:6,borderRadius:"50%",
              background:C.gold,display:"inline-block",
              animation:"lpulse 2s infinite"}}/>
            <span style={{fontSize:".7rem",color:C.goldLight,
              textTransform:"uppercase",letterSpacing:2,fontWeight:600}}>
              School Management System
            </span>
          </div>

          {!narrow && <>
            <h1 style={{fontFamily:"'Playfair Display',serif",
              fontSize:"2.5rem",fontWeight:700,color:"#fff",
              lineHeight:1.15,marginBottom:"1rem",marginTop:0}}>
              ADVEX&nbsp;
              <em style={{fontStyle:"normal",color:C.goldLight}}>SMS</em>
            </h1>
            <p style={{color:"rgba(255,255,255,.6)",fontSize:".93rem",
              lineHeight:1.75,marginBottom:"2rem",maxWidth:320,margin:"0 auto 2rem"}}>
              Secure staff portal for student management, finance, applications and academic records.
            </p>

            {FEATURES.map(f => (
              <div key={f.icon} style={{display:"flex",alignItems:"center",gap:12,
                marginBottom:9,textAlign:"left",
                background:"rgba(255,255,255,.05)",
                border:"1px solid rgba(255,255,255,.07)",
                borderRadius:10,padding:".6rem 1.1rem"}}>
                <span style={{fontSize:"1.05rem"}}>{f.icon}</span>
                <span style={{color:"rgba(255,255,255,.75)",fontSize:".87rem"}}>
                  {f.label}
                </span>
              </div>
            ))}
          </>}
        </div>

        <style>{`@keyframes lpulse{0%,100%{opacity:1}50%{opacity:.35}}`}</style>
      </div>

      {/* ══ RIGHT — Login form ══ */}
      <div style={{flex:1,display:"flex",flexDirection:"column",
        justifyContent:"center",alignItems:"center",
        padding: narrow ? "2rem 1.2rem 3rem" : "3rem",
        background:C.cream}}>

        <div style={{width:"100%",maxWidth:400}}>

          {/* Header */}
          <div style={{marginBottom:"2rem",textAlign:"center"}}>
            <h2 style={{fontFamily:"'Playfair Display',serif",
              fontSize:"2rem",fontWeight:700,color:C.text,
              marginBottom:6,marginTop:0}}>
              Welcome Back
            </h2>
            <p style={{color:C.muted,fontSize:".93rem",margin:0}}>
              Sign in to your ADVEX SMS account
            </p>
          </div>

          {/* ── Mode toggle: Google | Email ── */}
          <div style={{display:"flex",background:"#F1F5F9",borderRadius:10,
            padding:3,marginBottom:"1.5rem"}}>
            {[["google","🔵 Google Account"],["email","✉️ Email & Password"]].map(([m,label]) => (
              <button key={m} onClick={()=>{setMode(m);setErr("");}}
                style={{flex:1,padding:"8px 6px",borderRadius:8,border:"none",
                  cursor:"pointer",fontSize:".8rem",fontWeight:600,
                  fontFamily:"'DM Sans',sans-serif",transition:"all .15s",
                  background: mode===m ? "#fff" : "transparent",
                  color: mode===m ? C.text : C.muted,
                  boxShadow: mode===m ? "0 1px 4px rgba(0,0,0,.12)" : "none"}}>
                {label}
              </button>
            ))}
          </div>

          {/* ── Google tab ── */}
          {mode === "google" && (
            <div>
              {/* Google Identity Services rendered button */}
              <div ref={googleBtnRef}
                style={{width:"100%",minHeight:44,marginBottom:12,
                  display:"flex",justifyContent:"center"}}/>

              {/* Fallback button if GIS renderButton didn't work */}
              {!loading && (
                <button onClick={handleGoogleToken}
                  style={{width:"100%",padding:".85rem",
                    border:`1px solid ${C.border}`,borderRadius:10,
                    background:"#fff",cursor:"pointer",
                    display:"flex",alignItems:"center",justifyContent:"center",gap:10,
                    fontSize:".95rem",fontFamily:"'DM Sans',sans-serif",
                    color:"#3c4043",fontWeight:500,marginBottom:8,
                    boxShadow:"0 1px 4px rgba(0,0,0,.08)",
                    transition:"all .2s"}}
                  onMouseOver={e=>e.currentTarget.style.background="#F8FAFC"}
                  onMouseOut ={e=>e.currentTarget.style.background="#fff"}>
                  <GIcon/> Sign in with Google
                </button>
              )}
              {loading && (
                <div style={{textAlign:"center",padding:"1.2rem",
                  color:C.muted,fontSize:".88rem"}}>
                  Loading authentication…
                </div>
              )}
            </div>
          )}

          {/* ── Email + password tab ── */}
          {mode === "email" && (
            <form onSubmit={handleEmailSubmit} style={{margin:0}}>
              {/* Email */}
              <div style={{marginBottom:"1rem"}}>
                <label style={{display:"block",marginBottom:6,
                  fontSize:".82rem",fontWeight:600,color:C.muted,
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

              {/* Password */}
              <div style={{marginBottom:"1.4rem"}}>
                <label style={{display:"block",marginBottom:6,
                  fontSize:".82rem",fontWeight:600,color:C.muted,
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
                  color:"#B91C1C",fontSize:".88rem",lineHeight:1.5}}>
                  ⚠️ {err}
                </div>
              )}

              <button type="submit" disabled={busy||loading}
                style={{width:"100%",padding:".9rem",
                  background:(busy||loading)?C.muted:C.gold,
                  color:"#fff",border:"none",borderRadius:10,
                  fontSize:"1rem",fontWeight:600,
                  fontFamily:"'DM Sans',sans-serif",
                  cursor:(busy||loading)?"not-allowed":"pointer",
                  boxShadow:(busy||loading)?"none":C.shadowGold,
                  transition:"all .3s"}}
                onMouseOver={e=>{if(!busy&&!loading)e.currentTarget.style.background=C.goldDark;}}
                onMouseOut ={e=>{if(!busy&&!loading)e.currentTarget.style.background=C.gold;}}>
                {busy ? "Signing in…" : "Sign In →"}
              </button>

              <p style={{textAlign:"center",fontSize:".78rem",
                color:C.muted,marginTop:10}}>
                Default password: <strong style={{color:C.textBody}}>Advex@d204</strong>
              </p>
            </form>
          )}

          {/* error for google tab */}
          {mode === "google" && err && (
            <div style={{background:"rgba(220,38,38,.07)",
              border:"1px solid rgba(220,38,38,.2)",borderRadius:8,
              padding:".65rem 1rem",marginTop:8,
              color:"#B91C1C",fontSize:".88rem"}}>
              ⚠️ {err}
            </div>
          )}

          {/* ── Divider ── */}
          <div style={{display:"flex",alignItems:"center",gap:14,
            margin:"1.6rem 0"}}>
            <div style={{flex:1,height:1,background:C.border}}/>
            <span style={{color:C.muted,fontSize:".78rem"}}>for prospective students</span>
            <div style={{flex:1,height:1,background:C.border}}/>
          </div>

          {/* ── Apply Now CTA ── */}
          <button onClick={handleApply}
            style={{width:"100%",padding:".85rem 1rem",
              background:"linear-gradient(135deg,#10B981,#059669)",
              border:"none",borderRadius:10,color:"#fff",
              fontSize:".93rem",fontWeight:700,
              fontFamily:"'DM Sans',sans-serif",cursor:"pointer",
              display:"flex",alignItems:"center",justifyContent:"center",gap:8,
              boxShadow:"0 4px 14px rgba(16,185,129,.30)",
              transition:"all .2s"}}
            onMouseOver={e=>e.currentTarget.style.transform="translateY(-1px)"}
            onMouseOut ={e=>e.currentTarget.style.transform="none"}>
            🎓 Apply to ADVEX
            <span style={{fontSize:".78rem",fontWeight:500,opacity:.85,marginLeft:2}}>
              — admissions form
            </span>
          </button>
          <p style={{textAlign:"center",fontSize:".75rem",
            color:C.muted,marginTop:6}}>
            Open to all prospective students — no login required
          </p>

          {/* Footer */}
          <p style={{textAlign:"center",marginTop:"1.8rem",
            color:C.muted,fontSize:".78rem",lineHeight:1.9}}>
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
