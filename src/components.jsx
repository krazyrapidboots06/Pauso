// components.jsx — Shared UI components for ADVEX SMS
import { useState } from "react";
import { downloadDataUrl, openDataUrlInNewTab, formatFileSize } from "./utils.js";

const Icon = ({ name, size = 20 }) => {
  const icons = {
    students: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
    fees: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
    finance: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
    agency: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    award: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>,
    dashboard: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
    search: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
    plus: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
    edit: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
    trash: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>,
    logout: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
    check: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
    x: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    eye: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
    up: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg>,
    down: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>,
    alert: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
    upload: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
    file: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
    image: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
    download: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
    google: <svg width={size} height={size} viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>,
    cloud: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>,
    sync: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>,
    "arrow-left": <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>,
  };
  return icons[name] || null;
};

export { Icon };

export const Badge = ({ type, children }) => <span className={`badge badge-${type.toLowerCase()}`}>{children || type}</span>;

export const PagePanel = ({ title, onClose, children, footer }) => (
  <div className="page-panel">
    <div className="page-panel-header">
      <button className="back-btn" onClick={onClose}><Icon name="arrow-left" size={15}/>Back</button>
      <h3>{title}</h3>
    </div>
    <div className="page-panel-body">{children}</div>
    {footer && <div className="page-panel-footer">{footer}</div>}
  </div>
);


export const FileUpload = ({ files = [], onChange, accept, multiple = true, label = "Documents", hint = "PDF, Word, Images — up to 5MB each" }) => {
  const [dragover, setDragover] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Read a single file as a base64 data URL
  const readAsDataUrl = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = ev => resolve(ev.target.result);
    r.onerror = () => reject(new Error("Read failed"));
    r.readAsDataURL(file);
  });

  const handleFiles = async (fileList) => {
    setUploading(true);
    const newFiles = [];
    for (const file of Array.from(fileList)) {
      if (file.size > 5 * 1024 * 1024) { alert(`${file.name} exceeds 5MB limit`); continue; }
      try {
        const data = await readAsDataUrl(file);
        newFiles.push({
          name: file.name,
          size: file.size,
          type: file.type,
          data, // base64 data URL — saved with the rest of the record into Netlify Blobs
          uploadedAt: new Date().toISOString(),
        });
      } catch (e) {
        alert(`Upload failed for ${file.name}: ${e.message}`);
      }
    }
    onChange(multiple ? [...files, ...newFiles] : newFiles.slice(0, 1));
    setUploading(false);
  };

  const removeFile = (idx) => onChange(files.filter((_, i) => i !== idx));

  return (
    <div>
      <label style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 500, display: "block", marginBottom: 6 }}>{label}</label>
      <div
        className={`file-upload-zone${dragover ? " dragover" : ""}`}
        onDragOver={e => { e.preventDefault(); setDragover(true); }}
        onDragLeave={() => setDragover(false)}
        onDrop={e => { e.preventDefault(); setDragover(false); handleFiles(e.dataTransfer.files); }}
      >
        <input type="file" accept={accept} multiple={multiple} onChange={e => { handleFiles(e.target.files); e.target.value = ""; }} disabled={uploading} />
        <div className="upload-icon">{uploading ? <span className="spin"><Icon name="sync" size={24} /></span> : <Icon name="upload" size={24} />}</div>
        <div className="upload-text">{uploading ? "Uploading..." : "Drop files here or click to browse"}</div>
        <div className="upload-hint"><Icon name="cloud" size={12} /> {hint} — saved to Netlify Blobs</div>
      </div>
      {files.length > 0 && (
        <div className="file-list">
          {files.map((f, i) => {
            // Resolve a viewable/downloadable URL for legacy OR base64 files.
            // New uploads: f.data (base64). Legacy: f.key (dead) / f.url.
            const legacyUrl = !f.data && f.url ? f.url : null;
            const canView = !!(f.data || legacyUrl);
            return (
              <div key={i} className="file-item">
                <div className="file-icon"><Icon name="file" size={20} /></div>
                <div className="file-info">
                  <div className="file-name">{f.name}</div>
                  <div className="file-size">{formatFileSize(f.size)} &bull; {f.uploadedAt ? new Date(f.uploadedAt).toLocaleDateString() : "Just now"}</div>
                </div>
                <div className="file-actions">
                  {canView && (
                    <button
                      type="button"
                      className="btn-icon"
                      title="View file"
                      onClick={() => f.data ? openDataUrlInNewTab(f.data, f.name) : window.open(legacyUrl, "_blank", "noopener,noreferrer")}
                    ><Icon name="eye" size={14} /></button>
                  )}
                  {canView && (
                    <button
                      type="button"
                      className="btn-icon"
                      title="Download"
                      style={{ color: "var(--accent-blue)" }}
                      onClick={() => f.data ? downloadDataUrl(f.data, f.name) : (() => {
                        const a = document.createElement("a");
                        a.href = legacyUrl; a.download = f.name || "download";
                        a.target = "_blank"; a.rel = "noopener noreferrer";
                        document.body.appendChild(a); a.click(); document.body.removeChild(a);
                      })()}
                    ><Icon name="download" size={14} /></button>
                  )}
                  <button type="button" className="btn-icon" onClick={() => removeFile(i)} style={{ color: "var(--accent-rose)" }} title="Remove"><Icon name="trash" size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

