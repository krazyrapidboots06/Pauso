import { useState, useEffect } from "react";
import { LOGO_B64 } from "./logos";

// ── Google Fonts (Playfair Display + DM Sans) ──────────────────────────────
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap";

// ── Design tokens matching landing page ────────────────────────────────────
const C = {
  gold:        "#B8943E",
  goldDark:    "#9A7A2E",
  goldLight:   "#D4B060",
  cream:       "#FAF8F3",
  warmBg:      "#F5F0E8",
  navy:        "#1A2A48",
  navy2:       "#243550",
  textPrimary: "#1A1A2E",
  textBody:    "#3D3D56",
  textMuted:   "#6B6B80",
  borderLight: "rgba(0,0,0,.08)",
  borderGold:  "rgba(184,148,62,.25)",
  shadow:      "0 8px 30px rgba(0,0,0,.08)",
  shadowGold:  "0 4px 20px rgba(184,148,62,.25)",
};

// ── Helpers ────────────────────────────────────────────────────────────────
const input = (extra = {}) => ({
  width: "100%",
  padding: ".8rem 1rem",
  border: `1.5px solid ${C.borderLight}`,
  borderRadius: 10,
  fontSize: ".95rem",
  fontFamily: "'DM Sans',sans-serif",
  background: "#fff",
  color: C.textPrimary,
  outline: "none",
  boxSizing: "border-box",
  transition: "border .2s",
  ...extra,
});

const label = {
  display: "block",
  marginBottom: 6,
  fontSize: ".85rem",
  fontWeight: 500,
  color: C.textBody,
};

// ── Google SVG icon ────────────────────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/>
    </svg>
  );
}

// ── Feature list ──────────────────────────────────────────────────────────
const FEATURES = [
  { icon: "📚", text: "Student & Program Management" },
  { icon: "💰", text: "Finance & Accounting" },
  { icon: "📋", text: "Application Processing" },
  { icon: "🎓", text: "Moodle LMS Integration" },
];

// ── Main component ────────────────────────────────────────────────────────
export default function LoginPage({ onLogin, onGoogleLogin }) {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);
  const [narrow,   setNarrow]   = useState(window.innerWidth < 900);

  // Google Fonts
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONTS_URL;
    document.head.appendChild(link);
    return () => { try { document.head.removeChild(link); } catch (_) {} };
  }, []);

  // Responsive
  useEffect(() => {
    const handler = () => setNarrow(window.innerWidth < 900);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setError(err.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: narrow ? "column" : "row",
      fontFamily: "'DM Sans', sans-serif",
      background: C.cream,
    }}>

      {/* ─────────────── LEFT PANEL — Branding ─────────────── */}
      <div style={{
        flex: narrow ? "none" : "0 0 44%",
        background: `linear-gradient(155deg, ${C.navy} 0%, ${C.navy2} 100%)`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        padding: narrow ? "2.5rem 2rem" : "3.5rem",
        position: "relative",
        overflow: "hidden",
        minHeight: narrow ? 240 : "100vh",
      }}>
        {/* decorative glows */}
        <div style={{
          position:"absolute", width:500, height:500, borderRadius:"50%",
          background:`radial-gradient(circle,rgba(184,148,62,.07),transparent 70%)`,
          top:-120, right:-120, pointerEvents:"none",
        }}/>
        <div style={{
          position:"absolute", width:360, height:360, borderRadius:"50%",
          background:`radial-gradient(circle,rgba(46,196,182,.04),transparent 70%)`,
          bottom:-80, left:-80, pointerEvents:"none",
        }}/>
        {/* dot pattern */}
        <div style={{
          position:"absolute", inset:0, opacity:.4,
          backgroundImage:`radial-gradient(circle at 1px 1px,rgba(184,148,62,.08) 1px,transparent 0)`,
          backgroundSize:"36px 36px", pointerEvents:"none",
        }}/>

        <div style={{ position:"relative", zIndex:2, textAlign:"center", maxWidth:380 }}>
          {/* Logo */}
          <img
            src={`data:image/png;base64,${LOGO_B64}`}
            alt="ADVEX Management School"
            style={{
              height: 56, marginBottom:"1.8rem", objectFit:"contain",
              filter:"brightness(0) invert(1)",
            }}
          />

          {/* Badge */}
          <div style={{
            display:"inline-flex", alignItems:"center", gap:8,
            background:"rgba(184,148,62,.15)", border:`1px solid rgba(184,148,62,.3)`,
            padding:".4rem 1rem", borderRadius:50, marginBottom:"1.4rem",
          }}>
            <span style={{
              width:6, height:6, borderRadius:"50%",
              background:C.gold, display:"inline-block",
              animation:"pulse 2s infinite",
            }}/>
            <span style={{
              fontSize:".7rem", color:C.goldLight,
              textTransform:"uppercase", letterSpacing:2, fontWeight:600,
            }}>
              School Management System
            </span>
          </div>

          {/* Headline */}
          {!narrow && (
            <h1 style={{
              fontFamily:"'Playfair Display',serif",
              fontSize:"2.4rem", fontWeight:700,
              color:"#fff", lineHeight:1.18,
              marginBottom:"1rem",
            }}>
              ADVEX&nbsp;
              <em style={{ fontStyle:"normal", color:C.goldLight }}>SMS</em>
            </h1>
          )}

          {/* Subtitle */}
          {!narrow && (
            <p style={{
              color:"rgba(255,255,255,.6)", fontSize:".95rem",
              lineHeight:1.7, marginBottom:"2rem",
            }}>
              Secure staff portal for student management, finance, applications and academic records.
            </p>
          )}

          {/* Features */}
          {!narrow && FEATURES.map((f) => (
            <div key={f.text} style={{
              display:"flex", alignItems:"center", gap:12,
              marginBottom:10, textAlign:"left",
              background:"rgba(255,255,255,.05)",
              border:"1px solid rgba(255,255,255,.06)",
              borderRadius:10, padding:".65rem 1.1rem",
            }}>
              <span style={{ fontSize:"1.1rem" }}>{f.icon}</span>
              <span style={{ color:"rgba(255,255,255,.75)", fontSize:".88rem" }}>
                {f.text}
              </span>
            </div>
          ))}
        </div>

        <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}`}</style>
      </div>

      {/* ─────────────── RIGHT PANEL — Login form ─────────────── */}
      <div style={{
        flex:1,
        display:"flex", flexDirection:"column",
        justifyContent:"center", alignItems:"center",
        padding: narrow ? "2rem 1.5rem 3rem" : "3rem",
        background: C.cream,
      }}>
        <div style={{ width:"100%", maxWidth:420 }}>

          {/* Header */}
          <div style={{ marginBottom:"2.2rem", textAlign:"center" }}>
            <h2 style={{
              fontFamily:"'Playfair Display',serif",
              fontSize:"2rem", fontWeight:700,
              color:C.textPrimary, marginBottom:6, marginTop:0,
            }}>
              Welcome Back
            </h2>
            <p style={{ color:C.textMuted, fontSize:".95rem", margin:0 }}>
              Sign in to your ADVEX SMS account
            </p>
          </div>

          {/* Google login */}
          {typeof onGoogleLogin === "function" && (
            <>
              <button
                onClick={onGoogleLogin}
                style={{
                  width:"100%", padding:".85rem",
                  marginBottom:"1.4rem",
                  border:`1px solid ${C.borderLight}`,
                  borderRadius:10,
                  background:"#fff",
                  cursor:"pointer",
                  display:"flex", alignItems:"center", justifyContent:"center", gap:10,
                  fontSize:".95rem", fontFamily:"'DM Sans',sans-serif",
                  color:C.textBody, fontWeight:500,
                  boxShadow:"0 2px 8px rgba(0,0,0,.06)",
                  transition:"all .2s",
                }}
                onMouseOver={e => e.currentTarget.style.boxShadow = C.shadow}
                onMouseOut ={e => e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,.06)"}
              >
                <GoogleIcon />
                Continue with Google
              </button>

              {/* Divider */}
              <div style={{
                display:"flex", alignItems:"center", gap:14,
                marginBottom:"1.4rem",
              }}>
                <div style={{ flex:1, height:1, background:C.borderLight }}/>
                <span style={{ color:C.textMuted, fontSize:".82rem", whiteSpace:"nowrap" }}>
                  or sign in with email
                </span>
                <div style={{ flex:1, height:1, background:C.borderLight }}/>
              </div>
            </>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ margin:0 }}>
            {/* Email */}
            <div style={{ marginBottom:"1rem" }}>
              <label style={label}>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@advex.ac.th"
                required
                style={input()}
                onFocus={e => e.target.style.borderColor = C.gold}
                onBlur ={e => e.target.style.borderColor = C.borderLight}
              />
            </div>

            {/* Password */}
            <div style={{ marginBottom:"1.5rem" }}>
              <label style={label}>Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                style={input()}
                onFocus={e => e.target.style.borderColor = C.gold}
                onBlur ={e => e.target.style.borderColor = C.borderLight}
              />
            </div>

            {/* Error */}
            {error && (
              <div style={{
                background:"rgba(220,38,38,.07)",
                border:"1px solid rgba(220,38,38,.18)",
                borderRadius:8, padding:".7rem 1rem",
                marginBottom:"1.1rem",
                color:"#B91C1C", fontSize:".88rem", lineHeight:1.5,
              }}>
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width:"100%", padding:".9rem",
                background: loading ? C.textMuted : C.gold,
                color:"#fff", border:"none", borderRadius:10,
                fontSize:"1rem", fontWeight:600,
                fontFamily:"'DM Sans',sans-serif",
                cursor: loading ? "not-allowed" : "pointer",
                boxShadow: loading ? "none" : C.shadowGold,
                transition:"all .3s",
                letterSpacing:".3px",
              }}
              onMouseOver={e => { if (!loading) e.currentTarget.style.background = C.goldDark; }}
              onMouseOut ={e => { if (!loading) e.currentTarget.style.background = C.gold; }}
            >
              {loading ? "Signing in…" : "Sign In →"}
            </button>
          </form>

          {/* Footer links */}
          <div style={{
            textAlign:"center", marginTop:"2rem",
            color:C.textMuted, fontSize:".82rem", lineHeight:2,
          }}>
            <p style={{ margin:0 }}>ADVEX Management School · SMS v2026</p>
            <p style={{ margin:0 }}>
              <a href="https://www.advex.ac.th" target="_blank" rel="noreferrer"
                 style={{ color:C.gold, textDecoration:"none" }}>
                www.advex.ac.th
              </a>
              {"  ·  "}
              <a href="https://lms.advex.ac.th" target="_blank" rel="noreferrer"
                 style={{ color:C.gold, textDecoration:"none" }}>
                LMS Platform
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
