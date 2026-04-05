/**
 * ADVEX SMS — Form Builder
 * ─────────────────────────
 * Admin UI to create new form templates without editing code.
 * Custom forms are stored in data.customForms[] (Netlify Blobs).
 *
 * Usage:
 *   <FormBuilder data={data} setData={setData} saveData={saveData}
 *                editingForm={formToEdit || null} onClose={() => ...} />
 */
import { useState } from "react";
import { FORM_CATEGORIES } from "./formConfigs";

/* ── Styles ── */
const S = {
  container: { maxWidth: 820, margin: "0 auto", padding: "24px 16px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { fontSize: 20, fontWeight: 700, color: "#1E293B", margin: 0 },
  card: { background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: "20px 24px", marginBottom: 16 },
  cardTitle: { fontSize: 14, fontWeight: 600, color: "#1E293B", margin: "0 0 12px", display: "flex", alignItems: "center", gap: 8 },
  fg: { marginBottom: 14 },
  label: { display: "block", fontSize: 12, fontWeight: 500, color: "#64748B", marginBottom: 4 },
  inp: { width: "100%", padding: "8px 12px", fontSize: 13, border: "1px solid #CBD5E1", borderRadius: 8, outline: "none", boxSizing: "border-box", background: "#fff" },
  sel: { width: "100%", padding: "8px 12px", fontSize: 13, border: "1px solid #CBD5E1", borderRadius: 8, outline: "none", background: "#fff", cursor: "pointer", boxSizing: "border-box" },
  ta: { width: "100%", padding: "8px 12px", fontSize: 13, border: "1px solid #CBD5E1", borderRadius: 8, outline: "none", resize: "vertical", fontFamily: "inherit", boxSizing: "border-box", background: "#fff" },
  row2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  row3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 },
  cbRow: { display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#334155", cursor: "pointer", padding: "6px 0" },
  sectionCard: { background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0", padding: "16px 18px", marginBottom: 12 },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  fieldRow: { display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr auto auto", gap: 8, alignItems: "center", padding: "8px 10px", background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, marginBottom: 6 },
  smInp: { padding: "6px 10px", fontSize: 12, border: "1px solid #E2E8F0", borderRadius: 6, outline: "none", boxSizing: "border-box", background: "#fff", fontFamily: "inherit" },
  btn1: { padding: "8px 20px", fontSize: 13, fontWeight: 600, border: "none", borderRadius: 8, background: "#3B82F6", color: "#fff", cursor: "pointer" },
  btn2: { padding: "8px 20px", fontSize: 13, fontWeight: 500, border: "1px solid #CBD5E1", borderRadius: 8, background: "#fff", color: "#334155", cursor: "pointer" },
  btnSm: { padding: "5px 12px", fontSize: 11, fontWeight: 500, border: "1px solid #E2E8F0", borderRadius: 6, background: "#fff", color: "#3B82F6", cursor: "pointer" },
  btnDel: { padding: "5px 10px", fontSize: 11, border: "1px solid #FCA5A5", borderRadius: 6, background: "#fff", color: "#DC2626", cursor: "pointer" },
  footer: { display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20, paddingTop: 16, borderTop: "1px solid #E2E8F0" },
  err: { padding: "10px 14px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, color: "#DC2626", fontSize: 13, marginBottom: 12 },
  ok: { padding: "10px 14px", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 8, color: "#166534", fontSize: 13, marginBottom: 12 },
};

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "email", label: "Email" },
  { value: "tel", label: "Phone" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date (DD/MM/YYYY)" },
  { value: "textarea", label: "Long text" },
  { value: "select", label: "Dropdown" },
  { value: "radio", label: "Radio buttons" },
  { value: "checkbox", label: "Checkbox" },
  { value: "file", label: "File upload" },
  { value: "program-select", label: "Program picker" },
  { value: "agency-select", label: "Agency picker" },
];

/** Generate a unique form ID from title */
const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").slice(0, 40);

/** Generate a new empty form template */
const emptyForm = () => ({
  id: "",
  title: "",
  icon: "📋",
  category: "request",
  emailVerify: true,
  emailMustExist: true,
  workflow: "approval",
  successMessage: "Your submission has been received.",
  sections: [
    { title: "Details", fields: [{ name: "field1", label: "Field 1", type: "text", required: true }] },
  ],
});

/** Generate a field name from label */
const fieldName = (label, existing) => {
  let base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "field";
  let name = base; let i = 1;
  while (existing.includes(name)) { name = `${base}_${i}`; i++; }
  return name;
};

const FormBuilder = ({ data, setData, saveData, editingForm, onClose }) => {
  const [form, setForm] = useState(() => editingForm ? JSON.parse(JSON.stringify(editingForm)) : emptyForm());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const update = (patch) => setForm(f => ({ ...f, ...patch }));

  // ── Section ops ──
  const addSection = () => update({ sections: [...form.sections, { title: "New Section", fields: [] }] });
  const delSection = (si) => { if (form.sections.length <= 1) return; update({ sections: form.sections.filter((_, i) => i !== si) }); };
  const updateSection = (si, patch) => update({ sections: form.sections.map((s, i) => i === si ? { ...s, ...patch } : s) });

  // ── Field ops ──
  const addField = (si) => {
    const existing = form.sections[si].fields.map(f => f.name);
    const newField = { name: fieldName("Field", existing), label: "New field", type: "text", required: false };
    updateSection(si, { fields: [...form.sections[si].fields, newField] });
  };
  const delField = (si, fi) => {
    const newFields = form.sections[si].fields.filter((_, i) => i !== fi);
    updateSection(si, { fields: newFields });
  };
  const updateField = (si, fi, patch) => {
    const newFields = form.sections[si].fields.map((f, i) => {
      if (i !== fi) return f;
      const updated = { ...f, ...patch };
      // Auto-update name when label changes (only if name is still auto-generated from old label)
      if (patch.label !== undefined && f.name === fieldName(f.label, [])) {
        const existing = form.sections[si].fields.filter((_, j) => j !== fi).map(x => x.name);
        updated.name = fieldName(patch.label, existing);
      }
      return updated;
    });
    updateSection(si, { fields: newFields });
  };

  // ── Save ──
  const handleSave = async () => {
    setErr(""); setOk("");
    // Validation
    if (!form.title.trim()) { setErr("Form title is required."); return; }
    if (form.sections.length === 0 || form.sections.every(s => s.fields.length === 0)) {
      setErr("Form must have at least one field."); return;
    }
    // Auto-generate ID from title if missing
    let id = form.id;
    if (!id) {
      id = slugify(form.title);
      // Ensure unique ID
      const existing = (data?.customForms || []).map(f => f.id);
      let unique = id; let i = 1;
      while (existing.includes(unique) && (!editingForm || unique !== editingForm.id)) {
        unique = `${id}-${i}`; i++;
      }
      id = unique;
    }
    const formToSave = { ...form, id, isCustom: true, createdAt: editingForm?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };

    setBusy(true);
    try {
      const upd = { ...data };
      if (!upd.customForms) upd.customForms = [];
      if (editingForm) {
        upd.customForms = upd.customForms.map(f => f.id === editingForm.id ? formToSave : f);
      } else {
        upd.customForms.unshift(formToSave);
      }
      if (saveData) await saveData(upd); else if (setData) setData(upd);
      setOk(editingForm ? "Form template updated successfully." : "Form template created successfully.");
      setTimeout(() => { if (onClose) onClose(); }, 800);
    } catch (e) {
      console.error(e); setErr("Failed to save. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <div style={S.container}>
      <div style={S.header}>
        <h2 style={S.title}>{editingForm ? "✏️ Edit Form Template" : "➕ Create New Form Template"}</h2>
        {onClose && <button onClick={onClose} style={S.btn2}>← Back</button>}
      </div>

      {err && <div style={S.err}>{err}</div>}
      {ok && <div style={S.ok}>{ok}</div>}

      {/* ── Form metadata ── */}
      <div style={S.card}>
        <div style={S.cardTitle}>📝 Basic Information</div>

        <div style={S.row2}>
          <div style={S.fg}>
            <label style={S.label}>Form Title *</label>
            <input type="text" value={form.title} onChange={e => update({ title: e.target.value })} placeholder="e.g. Event Registration" style={S.inp} />
          </div>
          <div style={S.fg}>
            <label style={S.label}>Icon (emoji)</label>
            <input type="text" value={form.icon} onChange={e => update({ icon: e.target.value })} placeholder="📋" style={S.inp} maxLength={4} />
          </div>
        </div>

        <div style={S.row2}>
          <div style={S.fg}>
            <label style={S.label}>Category</label>
            <select value={form.category} onChange={e => update({ category: e.target.value })} style={S.sel}>
              {Object.entries(FORM_CATEGORIES).map(([id, c]) => <option key={id} value={id}>{c.icon} {c.label}</option>)}
            </select>
          </div>
          <div style={S.fg}>
            <label style={S.label}>Workflow</label>
            <select value={form.workflow} onChange={e => update({ workflow: e.target.value })} style={S.sel}>
              <option value="approval">Approval required</option>
              <option value="notify">Notify only</option>
            </select>
          </div>
        </div>

        <div style={S.fg}>
          <label style={S.cbRow}>
            <input type="checkbox" checked={!!form.emailVerify} onChange={e => update({ emailVerify: e.target.checked })} />
            <span>Require email OTP verification before submission</span>
          </label>
          {form.emailVerify && (
            <label style={{ ...S.cbRow, marginLeft: 24 }}>
              <input type="checkbox" checked={!!form.emailMustExist} onChange={e => update({ emailMustExist: e.target.checked })} />
              <span>Email must exist in the system (students/users)</span>
            </label>
          )}
        </div>

        <div style={S.fg}>
          <label style={S.label}>Success Message</label>
          <textarea value={form.successMessage || ""} onChange={e => update({ successMessage: e.target.value })} rows={2} placeholder="Shown to users after successful submission" style={S.ta} />
        </div>
      </div>

      {/* ── Sections & Fields ── */}
      <div style={S.card}>
        <div style={{ ...S.cardTitle, justifyContent: "space-between" }}>
          <span>📋 Form Sections & Fields</span>
          <button onClick={addSection} style={S.btnSm}>+ Add Section</button>
        </div>

        {form.sections.map((sec, si) => (
          <div key={si} style={S.sectionCard}>
            <div style={S.sectionHeader}>
              <input type="text" value={sec.title} onChange={e => updateSection(si, { title: e.target.value })}
                placeholder="Section title" style={{ ...S.inp, flex: 1, fontWeight: 600, background: "#fff" }} />
              {form.sections.length > 1 && (
                <button onClick={() => delSection(si)} style={{ ...S.btnDel, marginLeft: 8 }}>✕ Remove</button>
              )}
            </div>

            {sec.fields.map((f, fi) => (
              <div key={fi} style={S.fieldRow}>
                <input type="text" value={f.label} onChange={e => updateField(si, fi, { label: e.target.value })}
                  placeholder="Field label" style={S.smInp} />
                <select value={f.type} onChange={e => updateField(si, fi, { type: e.target.value })} style={S.smInp}>
                  {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                {(f.type === "select" || f.type === "radio") ? (
                  <input type="text" value={(f.options || []).join(", ")} onChange={e => updateField(si, fi, { options: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                    placeholder="Option 1, Option 2" style={S.smInp} />
                ) : (
                  <span style={{ fontSize: 10, color: "#94A3B8", textAlign: "center" }}>{f.name}</span>
                )}
                <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#64748B", cursor: "pointer" }}>
                  <input type="checkbox" checked={!!f.required} onChange={e => updateField(si, fi, { required: e.target.checked })} />
                  Required
                </label>
                <button onClick={() => delField(si, fi)} style={S.btnDel}>✕</button>
              </div>
            ))}

            <button onClick={() => addField(si)} style={{ ...S.btnSm, marginTop: 6 }}>+ Add Field</button>
          </div>
        ))}
      </div>

      {/* ── Footer ── */}
      <div style={S.footer}>
        {onClose && <button onClick={onClose} style={S.btn2}>Cancel</button>}
        <button onClick={handleSave} disabled={busy} style={{ ...S.btn1, background: "#10B981", ...(busy ? { opacity: 0.5, cursor: "not-allowed" } : {}) }}>
          {busy ? "Saving..." : editingForm ? "✓ Update Form" : "✓ Create Form"}
        </button>
      </div>
    </div>
  );
};

export default FormBuilder;
