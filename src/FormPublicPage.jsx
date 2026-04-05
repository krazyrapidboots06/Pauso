/**
 * ADVEX SMS — Public Form Page (All-Public Version)
 * ──────────────────────────────────────────────────
 * All forms are accessible publicly. Identity verification via email + ref number.
 * URL: sms.advex.ac.th/?form=student-application
 * If no form ID or unknown ID: shows directory of all available forms.
 */
import { useState, useEffect } from "react";
import DynamicForm from "./DynamicForm";
import { getFormConfig, getAllForms, FORM_CATEGORIES } from "./formConfigs";

const API_URL = "/api/data";
const loadData = async () => { try { const r = await fetch(API_URL); if (!r.ok) return null; return await r.json(); } catch { return null; } };
const saveToServer = async (d) => { const r = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) }); if (!r.ok) throw new Error("Save failed"); };

const FormPublicPage = ({ formId, logoSrc }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData().then(d => { setData(d || { programs: [], agencies: [], students: [], formSubmissions: [] }); setLoading(false); }).catch(() => setLoading(false)); }, []);

  if (loading || !data) return <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#F8FAFC" }}><div style={{ textAlign: "center" }}><div style={{ fontSize: 24 }}>⏳</div><div style={{ fontSize: 14, color: "#64748B", marginTop: 8 }}>Loading...</div></div></div>;

  const config = getFormConfig(formId, data);

  // No form found → show directory
  if (!config) {
    const byCategory = {};
    getAllForms(data).forEach(f => { if (!byCategory[f.category]) byCategory[f.category] = []; byCategory[f.category].push(f); });
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#F8FAFC", padding: 24 }}>
        <div style={{ textAlign: "center", padding: "40px 32px", background: "#fff", borderRadius: 16, border: "1px solid #E2E8F0", maxWidth: 540, width: "100%", boxShadow: "0 4px 20px rgba(0,0,0,0.04)" }}>
          {logoSrc && <img src={logoSrc} alt="ADVEX" style={{ width: 120, marginBottom: 16 }} />}
          <div style={{ fontSize: 18, fontWeight: 700, color: "#1E293B", marginBottom: 4 }}>ADVEX Management School</div>
          <div style={{ fontSize: 13, color: "#64748B", marginBottom: 24 }}>Online Forms</div>
          {Object.entries(byCategory).map(([cat, forms]) => {
            const ci = FORM_CATEGORIES[cat];
            return (
              <div key={cat} style={{ marginBottom: 20, textAlign: "left" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: ci?.color || "#334155", marginBottom: 6, paddingLeft: 4 }}>{ci?.icon} {ci?.labelTh || cat}</div>
                <div style={{ display: "grid", gap: 8 }}>
                  {forms.map(f => (
                    <a key={f.id} href={`/?form=${f.id}`} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 10, border: "1px solid #E2E8F0", textDecoration: "none", color: "#1E293B", background: "#fff" }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = "#3B82F6"; e.currentTarget.style.background = "#F0F9FF"; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = "#E2E8F0"; e.currentTarget.style.background = "#fff"; }}>
                      <span style={{ fontSize: 20 }}>{f.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{f.title}</div>
                        <div style={{ fontSize: 11, color: "#94A3B8" }}>{f.title}{f.verifyIdentity ? " • Identity verification required" : ""}</div>
                      </div>
                      <span style={{ color: "#94A3B8" }}>→</span>
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const handleSave = async (updated) => { setData(updated); await saveToServer(updated); };

  return (
    <div style={{ minHeight: "100vh", background: "#F8FAFC", paddingBottom: 40 }}>
      <DynamicForm formId={formId} data={data} setData={setData} standalone={true} logoSrc={logoSrc} saveData={handleSave} />
    </div>
  );
};

export default FormPublicPage;
