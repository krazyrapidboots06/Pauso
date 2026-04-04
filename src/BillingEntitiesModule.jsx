import { useState } from "react";
import { genId } from "./utils.js";
import { Icon } from "./components.jsx";

// Modal imported inline since it's a simple shared component
const Modal = ({ title, onClose, children, footer }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal" onClick={e => e.stopPropagation()}>
      <div className="modal-header"><h3>{title}</h3><button className="btn-icon" onClick={onClose}><Icon name="x" size={18} /></button></div>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </div>
  </div>
);

const GATEWAY_OPTIONS = [
  { value: "stripe", label: "Stripe (HKD / International)", currency: "HKD", country: "HK" },
  { value: "stripe_th", label: "Stripe Thailand (THB)", currency: "THB", country: "TH" },
  { value: "airwallex", label: "Airwallex (Intl Wire)", currency: "HKD", country: "HK" },
  { value: "manual", label: "Manual (Bank Transfer)", currency: "", country: "" },
];

const CURRENCY_FLAGS = { THB: "🇹🇭", HKD: "🇭🇰", USD: "🇺🇸", EUR: "🇪🇺", MYR: "🇲🇾", AED: "🇦🇪" };

const BillingEntitiesModule = ({ data, setData, onLog }) => {
  const [modal, setModal] = useState(null); // null | "add" | "edit"
  const [form, setForm] = useState({});
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const entities = data.billingEntities || [];

  const emptyForm = () => ({
    name: "", country: "TH", currency: "THB", gateway: "stripe",
    taxId: "", address: "", active: true, cardSurcharge: "",
  });

  const openAdd = () => { setForm(emptyForm()); setModal("add"); };
  const openEdit = (e) => { setForm({ ...e }); setModal("edit"); };
  const closeModal = () => { setModal(null); setForm({}); };

  const handleGatewayChange = (gw) => {
    const opt = GATEWAY_OPTIONS.find(o => o.value === gw);
    setForm(f => ({
      ...f, gateway: gw,
      currency: opt?.currency || f.currency,
      country: opt?.country || f.country,
    }));
  };

  const save = () => {
    if (!form.name.trim()) return alert("Entity name is required.");
    if (!form.currency.trim()) return alert("Currency is required.");
    if (modal === "add") {
      const newE = { ...form, id: genId("BE") };
      const updated = { ...data, billingEntities: [...entities, newE] };
      setData(updated);
      if (onLog) onLog("Added billing entity", newE.name);
    } else {
      const updated = { ...data, billingEntities: entities.map(e => e.id === form.id ? { ...form } : e) };
      setData(updated);
      if (onLog) onLog("Updated billing entity", form.name);
    }
    closeModal();
  };

  const deleteEntity = (id) => {
    const e = entities.find(x => x.id === id);
    // Check if any program uses this entity
    const inUse = (data.programs || []).some(p => p.billingEntityId === id);
    if (inUse) return alert("Cannot delete — this entity is assigned to one or more programs.");
    const updated = { ...data, billingEntities: entities.filter(x => x.id !== id) };
    setData(updated);
    if (onLog) onLog("Deleted billing entity", e?.name || id);
    setDeleteConfirm(null);
  };

  const toggleActive = (id) => {
    const updated = { ...data, billingEntities: entities.map(e => e.id === id ? { ...e, active: !e.active } : e) };
    setData(updated);
  };

  const gwLabel = (gw) => GATEWAY_OPTIONS.find(o => o.value === gw)?.label || gw;

  return (
    <div className="module-content">
      <div className="page-header">
        <div>
          <h1>Billing Entities</h1>
          <p>Manage legal entities for multi-currency fee collection (Thailand, Hong Kong, etc.)</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Entity</button>
      </div>

      {/* Info card */}
      <div style={{background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:8,padding:"12px 16px",marginBottom:20,fontSize:13,color:"#1E40AF"}}>
        <strong>ℹ️ How it works:</strong> Each Billing Entity maps to a legal company, currency, and payment gateway.
        Assign an entity to each Program so the system knows which gateway to use when collecting fees.
      </div>

      {/* Entities table */}
      {entities.length === 0 ? (
        <div style={{textAlign:"center",padding:40,color:"var(--text-muted)"}}>
          <div style={{fontSize:32,marginBottom:8}}>🏢</div>
          <div>No billing entities yet. Add your first entity to get started.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Entity Name</th>
                <th>Country</th>
                <th>Currency</th>
                <th>Gateway</th>
                <th>Tax ID</th>
                <th>Card Surcharge</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {entities.map(e => (
                <tr key={e.id} style={{opacity: e.active ? 1 : 0.55}}>
                  <td>
                    <div style={{fontWeight:600,color:"var(--text-primary)"}}>{e.name}</div>
                    {e.address && <div style={{fontSize:11,color:"var(--text-muted)"}}>{e.address}</div>}
                  </td>
                  <td style={{fontSize:13}}>{CURRENCY_FLAGS[e.currency] || "🏳"} {e.country}</td>
                  <td style={{fontFamily:"monospace",fontWeight:600}}>{e.currency}</td>
                  <td style={{fontSize:12}}>
                    <span style={{background:"#F1F5F9",padding:"2px 8px",borderRadius:20,color:"#475569"}}>
                      {gwLabel(e.gateway)}
                    </span>
                  </td>
                  <td style={{fontSize:12,color:"var(--text-secondary)"}}>{e.taxId || "—"}</td>
                  <td>
                    <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer"}}>
                      <input type="checkbox" checked={!!e.active} onChange={() => toggleActive(e.id)} style={{accentColor:"#3B82F6"}} />
                      <span style={{fontSize:12,color:e.active?"#16A34A":"#94A3B8"}}>{e.active ? "Active" : "Inactive"}</span>
                    </label>
                  </td>
                  <td>
                    <div style={{display:"flex",gap:6}}>
                      <button className="btn-icon" onClick={() => openEdit(e)} title="Edit"><Icon name="edit" size={15}/></button>
                      <button className="btn-icon" onClick={() => setDeleteConfirm(e.id)} title="Delete" style={{color:"var(--accent-rose)"}}><Icon name="delete" size={15}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modal && (
        <Modal title={modal === "add" ? "Add Billing Entity" : "Edit Billing Entity"} onClose={closeModal}
          footer={<><button className="btn btn-primary" onClick={save}>Save</button><button className="btn btn-ghost" onClick={closeModal}>Cancel</button></>}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"14px 20px"}}>
            <div className="form-group full">
              <label>Entity Name *</label>
              <input type="text" value={form.name||""} onChange={e=>setForm(f=>({...f,name:e.target.value}))}
                placeholder="e.g. ADVEX Management School (Thailand)" />
            </div>

            <div className="form-group">
              <label>Payment Gateway *</label>
              <select value={form.gateway||"manual"} onChange={e=>handleGatewayChange(e.target.value)}>
                {GATEWAY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Currency *</label>
              <select value={form.currency||"THB"} onChange={e=>setForm(f=>({...f,currency:e.target.value}))}>
                {["THB","HKD","USD","EUR","MYR","AED","SGD"].map(c => (
                  <option key={c} value={c}>{CURRENCY_FLAGS[c]||""} {c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Country Code</label>
              <input type="text" value={form.country||""} onChange={e=>setForm(f=>({...f,country:e.target.value.toUpperCase()}))}
                placeholder="TH / HK / MY" maxLength={4} />
            </div>

            <div className="form-group">
              <label>Tax ID / VAT No.</label>
              <input type="text" value={form.taxId||""} onChange={e=>setForm(f=>({...f,taxId:e.target.value}))}
                placeholder="e.g. 0105565012345" />
            </div>

            <div className="form-group">
              <label>Card Surcharge % <span style={{fontWeight:400,color:"var(--text-muted)",fontSize:11}}>charged on top of fee for card payments</span></label>
              <div style={{position:"relative"}}>
                <input type="number" min="0" max="20" step="0.1" value={form.cardSurcharge||""} onChange={e=>setForm(f=>({...f,cardSurcharge:e.target.value}))}
                  placeholder="e.g. 5" style={{paddingRight:28}}/>
                <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",color:"var(--text-muted)",fontSize:13,pointerEvents:"none"}}>%</span>
              </div>
              {form.cardSurcharge&&Number(form.cardSurcharge)>0&&(
                <div style={{fontSize:11,color:"var(--accent-amber)",marginTop:4}}>
                  ฿1,000 fee → student pays ฿{(1000*(1+Number(form.cardSurcharge)/100)).toFixed(0)} (+฿{(1000*Number(form.cardSurcharge)/100).toFixed(0)} surcharge)
                </div>
              )}
            </div>

            <div className="form-group full">
              <label>Address</label>
              <input type="text" value={form.address||""} onChange={e=>setForm(f=>({...f,address:e.target.value}))}
                placeholder="Full registered address" />
            </div>

            <div className="form-group">
              <label style={{display:"flex",alignItems:"center",gap:8}}>
                <input type="checkbox" checked={!!form.active} onChange={e=>setForm(f=>({...f,active:e.target.checked}))} style={{accentColor:"#3B82F6"}} />
                Active (available for programs)
              </label>
            </div>
          </div>

          {/* Gateway info hint */}

          {form.gateway === "stripe" && (
            <div style={{marginTop:12,padding:"10px 14px",background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:6,fontSize:12,color:"#166534"}}>
              🔑 <strong>Stripe key</strong> is set in Finance → Settings → Stripe Publishable Key.
            </div>
          )}
          {form.gateway === "airwallex" && (
            <div style={{marginTop:12,padding:"10px 14px",background:"#EEF2FF",border:"1px solid #C7D2FE",borderRadius:6,fontSize:12,color:"#3730A3"}}>
              🌐 <strong>Airwallex</strong> credentials are configured via Netlify env vars (AIRWALLEX_CLIENT_ID, AIRWALLEX_API_KEY). Students will be redirected to Airwallex hosted checkout — supports Card, Apple Pay, Google Pay.
            </div>
          )}
        </Modal>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <Modal title="Delete Billing Entity?" onClose={() => setDeleteConfirm(null)}
          footer={<><button className="btn" style={{background:"#EF4444",color:"#fff"}} onClick={() => deleteEntity(deleteConfirm)}>Delete</button><button className="btn btn-ghost" onClick={() => setDeleteConfirm(null)}>Cancel</button></>}>
          <p>Are you sure you want to delete this billing entity?</p>
          <p style={{fontSize:13,color:"var(--text-muted)"}}>This cannot be undone. If any programs are assigned to this entity, deletion will be blocked.</p>
        </Modal>
      )}
    </div>
  );
};


export { GATEWAY_OPTIONS, CURRENCY_FLAGS };
export default BillingEntitiesModule;
