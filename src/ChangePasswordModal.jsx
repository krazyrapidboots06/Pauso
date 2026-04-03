import { useState } from "react";
import { Icon } from "./components.jsx";

const DEFAULT_PASSWORD = "Advex@d204";

const ChangePasswordModal = ({ user, onClose, onSave }) => {
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const isDefault = user?.passwordIsDefault;

  const rules = [
    { label: "At least 8 characters", ok: newPw.length >= 8 },
    { label: "Contains uppercase letter", ok: /[A-Z]/.test(newPw) },
    { label: "Contains lowercase letter", ok: /[a-z]/.test(newPw) },
    { label: "Contains number or symbol", ok: /[0-9!@#$%^&*]/.test(newPw) },
  ];
  const allRulesOk = rules.every(r => r.ok);

  const save = async () => {
    setError("");
    if (!currentPw) { setError("Please enter your current password"); return; }
    if (!allRulesOk) { setError("New password does not meet requirements"); return; }
    if (newPw !== confirmPw) { setError("Passwords do not match"); return; }
    if (newPw === DEFAULT_PASSWORD) { setError("New password cannot be the same as the default password"); return; }
    setSaving(true);
    try {
      await onSave(currentPw, newPw);
    } catch (e) {
      setError(e.message);
    }
    setSaving(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:440}} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Change Password</h3>
          <button className="btn-icon" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="modal-body">
          {isDefault && (
            <div style={{background:"rgba(245,158,11,0.1)",border:"1px solid rgba(245,158,11,0.3)",borderRadius:8,padding:"10px 14px",marginBottom:16,display:"flex",alignItems:"flex-start",gap:8}}>
              <Icon name="alert" size={16} />
              <div style={{fontSize:13,color:"var(--accent-amber)",lineHeight:1.5}}>
                <strong>You are using the default password.</strong> Please change it to a personal password to keep your account secure.
              </div>
            </div>
          )}

          <div style={{marginBottom:14,fontSize:13,color:"var(--text-muted)"}}>
            Signed in as <strong style={{color:"var(--text-primary)"}}>{user?.email}</strong>
          </div>

          <div className="form-grid" style={{gridTemplateColumns:"1fr"}}>
            <div className="form-group">
              <label>Current Password</label>
              <div style={{position:"relative"}}>
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPw}
                  onChange={e => setCurrentPw(e.target.value)}
                  placeholder={isDefault ? "Enter: Advex@d204" : "Enter current password"}
                  style={{paddingRight:40,width:"100%",boxSizing:"border-box"}}
                />
                <button type="button" onClick={() => setShowCurrent(v => !v)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"var(--text-muted)",cursor:"pointer",display:"flex",alignItems:"center",padding:4}}>
                  <Icon name="eye" size={15} />
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>New Password</label>
              <div style={{position:"relative"}}>
                <input
                  type={showNew ? "text" : "password"}
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  placeholder="Create a strong password"
                  style={{paddingRight:40,width:"100%",boxSizing:"border-box"}}
                />
                <button type="button" onClick={() => setShowNew(v => !v)} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"var(--text-muted)",cursor:"pointer",display:"flex",alignItems:"center",padding:4}}>
                  <Icon name="eye" size={15} />
                </button>
              </div>
              {newPw.length > 0 && (
                <div style={{display:"flex",flexDirection:"column",gap:4,marginTop:8}}>
                  {rules.map(r => (
                    <div key={r.label} style={{display:"flex",alignItems:"center",gap:6,fontSize:12,color:r.ok?"var(--accent-emerald)":"var(--text-muted)"}}>
                      <span style={{fontSize:14,lineHeight:1}}>{r.ok ? "✓" : "○"}</span>
                      {r.label}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder="Repeat new password"
                style={{borderColor: confirmPw && confirmPw !== newPw ? "var(--accent-rose)" : undefined}}
              />
              {confirmPw && confirmPw !== newPw && (
                <span style={{fontSize:11,color:"var(--accent-rose)"}}>Passwords do not match</span>
              )}
            </div>
          </div>

          {error && (
            <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 12px",background:"var(--accent-rose-soft)",border:"1px solid rgba(244,63,94,0.3)",borderRadius:6,fontSize:13,color:"var(--accent-rose)",marginTop:8}}>
              <Icon name="alert" size={14} />{error}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving || !currentPw || !allRulesOk || newPw !== confirmPw}>
            {saving ? "Saving..." : "Update Password"}
          </button>
        </div>
      </div>
    </div>
  );
};


export default ChangePasswordModal;
