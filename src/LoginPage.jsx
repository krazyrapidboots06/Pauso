import { useState } from "react";
import * as Auth from "./services/auth.js";
import { LOGO_BLUE } from "./logos.js";
import StudentApplicationForm from "./StudentApplicationForm.jsx";
import { Icon } from "./components.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";

const DEFAULT_PASSWORD = "Advex@d204";

const LoginPage = ({ onLogin, onPasswordLogin, loading, programs, awardBodies, billingEntities }) => {
  const [error, setError] = useState("");
  const [signing, setSigning] = useState(false);
  const [showApply, setShowApply] = useState(false);
  const [mode, setMode] = useState("google"); // "google" | "password"
  const [pwEmail, setPwEmail] = useState("");
  const [pwPass, setPwPass] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const configured = Auth.isConfigured();

  const handleGoogleSignIn = async () => {
    setSigning(true);
    setError("");
    try {
      const token = await Auth.signIn();
      if (!token) { setError("Sign-in was cancelled"); setSigning(false); return; }
      const userInfo = await Auth.getUserInfo(token);
      if (!userInfo) { setError("Could not retrieve user info"); setSigning(false); return; }
      onLogin(token, userInfo);
    } catch (e) {
      setError(e.message || "Sign-in failed");
    }
    setSigning(false);
  };

  const handlePasswordSignIn = async () => {
    if (!pwEmail.trim() || !pwPass.trim()) { setError("Please enter email and password"); return; }
    setPwLoading(true);
    setError("");
    try {
      await onPasswordLogin(pwEmail.trim().toLowerCase(), pwPass);
    } catch (e) {
      setError(e.message || "Sign-in failed");
    }
    setPwLoading(false);
  };

  if (showApply) return (
    <ErrorBoundary>
      <StudentApplicationForm
        programs={programs || []}
        awardBodies={awardBodies || []}
        billingEntities={billingEntities || []}
        onClose={() => setShowApply(false)}
      />
    </ErrorBoundary>
  );

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Logo — use LOGO_BLUE on white background */}
        <img src={LOGO_BLUE} alt="ADVEX Management School" style={{width:180,marginBottom:6}} />
        <div style={{fontSize:12,color:"#94A3B8",marginBottom:28,letterSpacing:"0.05em",textTransform:"uppercase",fontWeight:500}}>School Management System (SMS)</div>

        {/* ── Apply for Admission CTA — prominent ── */}
        <div className="apply-cta-section">
          <button className="apply-cta" onClick={() => setShowApply(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
            <div>
              <div>Apply for Admission</div>
              <div className="apply-cta-label">No account needed · Takes 5 minutes</div>
            </div>
          </button>
          <div className="apply-cta-tagline">Interested in joining ADVEX Management School?</div>
        </div>

        <hr className="login-divider" style={{margin:"24px 0 20px"}} />

        {/* ── Staff login ── */}
        <div style={{fontSize:11,color:"#94A3B8",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14}}>Staff Sign-in</div>

        {/* Mode toggle */}
        <div className="login-mode-toggle">
          {[["google","Google Account"],["password","Email & Password"]].map(([m,label]) => (
            <button key={m} className={`login-mode-btn ${mode===m?"active":"inactive"}`} onClick={() => { setMode(m); setError(""); }}>
              {label}
            </button>
          ))}
        </div>

        {error && <div className="login-error"><Icon name="alert" size={14} /> {error}</div>}

        {mode === "google" && (
          <>
            {!configured ? (
              <div style={{background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:8,padding:"12px 14px",marginBottom:14,textAlign:"left"}}>
                <div style={{color:"#92400E",fontWeight:600,fontSize:13,marginBottom:4}}>Setup Required</div>
                <div style={{color:"#78350F",fontSize:12,lineHeight:1.6}}>
                  Set your Google OAuth Client ID in <code style={{background:"#FEF3C7",padding:"1px 5px",borderRadius:3,fontSize:11}}>index.html</code> to enable Sign-In.
                </div>
              </div>
            ) : (
              <button className="google-btn" onClick={handleGoogleSignIn} disabled={signing || loading}>
                <Icon name="google" size={18} />
                {signing ? "Signing in..." : loading ? "Loading..." : "Sign in with Google"}
              </button>
            )}
          </>
        )}

        {mode === "password" && (
          <div>
            <label>Email</label>
            <input
              type="email"
              value={pwEmail}
              onChange={e => setPwEmail(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handlePasswordSignIn()}
              placeholder="your@advex.ac.th"
            />
            <label>Password</label>
            <div className="login-pw-field">
              <input
                type={showPw ? "text" : "password"}
                value={pwPass}
                onChange={e => setPwPass(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handlePasswordSignIn()}
                placeholder="Enter password"
              />
              <button type="button" className="login-pw-toggle" onClick={() => setShowPw(v => !v)}>
                <Icon name="eye" size={16} />
              </button>
            </div>
            <button className="login-sign-in-btn" onClick={handlePasswordSignIn} disabled={pwLoading || loading}>
              {pwLoading ? "Signing in..." : "Sign In"}
            </button>
            <div className="login-superadmin-note">Sign in with your staff account</div>
          </div>
        )}

        <div className="login-hint" style={{fontSize:10}}>@advex.ac.th · @campus.advex.ac.th · @advex.com.hk · @lms.advex.ac.th · @geomatika.edu.my</div>
      </div>

      <div className="login-footer">
        Developed and maintained by <strong><a href="https://advex.ac.th" target="_blank" rel="noopener noreferrer">ADVEX EdTech</a></strong>
      </div>
    </div>
  );
};


export default LoginPage;
