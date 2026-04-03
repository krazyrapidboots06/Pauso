// ChartOfAccountsModule.jsx — Chart of Accounts management with multi-entity support
// Phase 1 of full accounting system
import { useState } from "react";
import { genId } from "./utils.js";
import { Icon, Badge } from "./components.jsx";

const ACCOUNT_TYPES = [
  { type: "Asset", label: "Assets (สินทรัพย์)", color: "#378ADD", bg: "#E6F1FB", prefix: "1" },
  { type: "Liability", label: "Liabilities (หนี้สิน)", color: "#E24B4A", bg: "#FCEBEB", prefix: "2" },
  { type: "Equity", label: "Equity (ทุน)", color: "#7F77DD", bg: "#EEEDFE", prefix: "3" },
  { type: "Revenue", label: "Revenue (รายได้)", color: "#1D9E75", bg: "#E1F5EE", prefix: "4" },
  { type: "Expense", label: "Expenses (ค่าใช้จ่าย)", color: "#BA7517", bg: "#FAEEDA", prefix: "5" },
];

const SUBTYPES = {
  Asset: ["Current", "Non-current", "Fixed"],
  Liability: ["Current", "Non-current"],
  Equity: ["Capital", "Retained"],
  Revenue: ["Operating", "Non-operating"],
  Expense: ["Operating", "Non-operating", "Cost of Revenue"],
};

const DEFAULT_ACCOUNTS = [
  // Assets
  { code: "1000", name: "Cash & Bank", type: "Asset", subtype: "Current", entity: "all", system: true, description: "Cash and bank account balances" },
  { code: "1010", name: "Airwallex (HK)", type: "Asset", subtype: "Current", entity: "HK", system: false, description: "Airwallex HKD account" },
  { code: "1020", name: "Thai Bank Account", type: "Asset", subtype: "Current", entity: "TH", system: false, description: "Thai bank THB account" },
  { code: "1030", name: "Stripe Balance", type: "Asset", subtype: "Current", entity: "all", system: false, description: "Stripe payment gateway balance" },
  { code: "1100", name: "Accounts Receivable — Student Fees", type: "Asset", subtype: "Current", entity: "all", system: true, description: "Outstanding student fee balances (auto-calculated)" },
  { code: "1110", name: "AR — Agency Commission Receivable", type: "Asset", subtype: "Current", entity: "all", system: false, description: "Commission receivable from agencies" },
  { code: "1200", name: "Prepaid Expenses", type: "Asset", subtype: "Current", entity: "all", system: false, description: "Expenses paid in advance" },
  { code: "1300", name: "Fixed Assets (Equipment & Furniture)", type: "Asset", subtype: "Fixed", entity: "all", system: false, description: "Office equipment, furniture, computers" },
  { code: "1310", name: "Accumulated Depreciation", type: "Asset", subtype: "Fixed", entity: "all", system: false, description: "Cumulative depreciation of fixed assets" },
  // Liabilities
  { code: "2000", name: "Accounts Payable", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Amounts owed to suppliers and vendors" },
  { code: "2100", name: "Deferred Revenue (Advance Fees)", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Student fees received but not yet recognized as revenue" },
  { code: "2200", name: "Agency Commission Payable", type: "Liability", subtype: "Current", entity: "all", system: true, description: "Commission owed to recruitment agencies" },
  { code: "2300", name: "Other Payables", type: "Liability", subtype: "Current", entity: "all", system: false, description: "Other amounts owed" },
  // Equity
  { code: "3000", name: "Owner's Equity / Capital", type: "Equity", subtype: "Capital", entity: "all", system: true, description: "Owner's invested capital" },
  { code: "3100", name: "Retained Earnings", type: "Equity", subtype: "Retained", entity: "all", system: true, description: "Accumulated net income from P&L (auto-calculated)" },
  // Revenue
  { code: "4000", name: "Tuition Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: true, description: "Revenue from tuition fees" },
  { code: "4100", name: "Registration & Application Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: false, description: "Revenue from registration and application fees" },
  { code: "4200", name: "Material & Resource Fee Revenue", type: "Revenue", subtype: "Operating", entity: "all", system: false, description: "Revenue from course materials" },
  { code: "4900", name: "Other Income", type: "Revenue", subtype: "Non-operating", entity: "all", system: false, description: "Miscellaneous income" },
  // Expenses
  { code: "5000", name: "Salary & Staff Expense", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Employee salaries and benefits" },
  { code: "5050", name: "Course Instructor Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Payments to external/part-time course instructors" },
  { code: "5100", name: "Rent & Facilities", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Office and classroom rent" },
  { code: "5200", name: "Utilities", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Electricity, water, internet" },
  { code: "5300", name: "Award Body Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Fees paid to award bodies for registrations/certifications" },
  { code: "5310", name: "Qualification Fee (Award Body)", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Qualification registration/certification fees paid to award bodies" },
  { code: "5350", name: "Assessor & Verifier Fees", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: false, description: "Payments to external assessors and internal verifiers" },
  { code: "5400", name: "Agency Commission Expense", type: "Expense", subtype: "Cost of Revenue", entity: "all", system: true, description: "Commission paid to recruitment agencies" },
  { code: "5450", name: "Internal Staff Commission", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Commission/bonus paid to internal staff for student recruitment" },
  { code: "5500", name: "Marketing & Advertising", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Advertising and promotional costs" },
  { code: "5600", name: "Payment Gateway Fees (Stripe)", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "Transaction fees from Stripe" },
  { code: "5700", name: "Office Supplies & Miscellaneous", type: "Expense", subtype: "Operating", entity: "all", system: false, description: "General office supplies" },
  { code: "5800", name: "Depreciation Expense", type: "Expense", subtype: "Non-operating", entity: "all", system: false, description: "Monthly depreciation of fixed assets" },
  { code: "5900", name: "Other Expense", type: "Expense", subtype: "Non-operating", entity: "all", system: false, description: "Miscellaneous expenses" },
];

export default function ChartOfAccountsModule({ data, setData, embedded }) {
  const [entityFilter, setEntityFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null); // null | "add" | "edit"
  const [form, setForm] = useState({});
  const [expandedTypes, setExpandedTypes] = useState({ Asset: true, Liability: true, Equity: true, Revenue: true, Expense: true });

  const coa = data.chartOfAccounts || [];
  const entities = data.billingEntities || [];

  // Get functional currency for display
  const getCurrency = (entityCode) => {
    if (entityCode === "all") return "Multi";
    const be = entities.find(e => e.country === entityCode);
    return be?.currency || (entityCode === "TH" ? "THB" : entityCode === "HK" ? "HKD" : "—");
  };

  // Filter accounts
  const filtered = coa.filter(a => {
    if (a.status === "Inactive" && !search) return false;
    if (entityFilter !== "all" && a.entity !== "all" && a.entity !== entityFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return a.code.includes(q) || a.name.toLowerCase().includes(q) || (a.description || "").toLowerCase().includes(q);
    }
    return true;
  });

  // Group by type
  const grouped = {};
  ACCOUNT_TYPES.forEach(t => { grouped[t.type] = filtered.filter(a => a.type === t.type).sort((a, b) => a.code.localeCompare(b.code)); });

  const toggleType = (type) => setExpandedTypes(e => ({ ...e, [type]: !e[type] }));

  // CRUD
  const openAdd = (type) => {
    const prefix = ACCOUNT_TYPES.find(t => t.type === type)?.prefix || "1";
    const existingCodes = coa.filter(a => a.code.startsWith(prefix)).map(a => parseInt(a.code));
    const nextCode = existingCodes.length > 0 ? String(Math.max(...existingCodes) + 10) : prefix + "000";
    setForm({ code: nextCode, name: "", type, subtype: SUBTYPES[type]?.[0] || "", entity: entityFilter !== "all" ? entityFilter : "all", description: "", system: false });
    setModal("add");
  };

  const openEdit = (account) => {
    setForm({ ...account });
    setModal("edit");
  };

  const save = () => {
    if (!form.code.trim() || !form.name.trim()) { alert("Account code and name are required"); return; }
    // Check duplicate code
    const dup = coa.find(a => a.code === form.code.trim() && a.id !== form.id);
    if (dup) { alert(`Account code ${form.code} already exists (${dup.name})`); return; }

    if (modal === "add") {
      setData(d => ({ ...d, chartOfAccounts: [...(d.chartOfAccounts || []), { ...form, code: form.code.trim(), name: form.name.trim(), id: genId("COA"), status: "Active" }] }));
    } else {
      setData(d => ({ ...d, chartOfAccounts: (d.chartOfAccounts || []).map(a => a.id === form.id ? { ...form, code: form.code.trim(), name: form.name.trim() } : a) }));
    }
    setModal(null);
  };

  const toggleStatus = (account) => {
    if (account.system) { alert("System accounts cannot be deactivated"); return; }
    setData(d => ({ ...d, chartOfAccounts: (d.chartOfAccounts || []).map(a => a.id === account.id ? { ...a, status: a.status === "Active" ? "Inactive" : "Active" } : a) }));
  };

  const remove = (account) => {
    if (account.system) { alert("System accounts cannot be deleted"); return; }
    if (!confirm(`Delete account ${account.code} — ${account.name}?`)) return;
    setData(d => ({ ...d, chartOfAccounts: (d.chartOfAccounts || []).filter(a => a.id !== account.id) }));
  };

  // Initialize default COA if empty
  const initDefaults = () => {
    if (coa.length > 0 && !confirm("This will add default accounts. Existing accounts will NOT be removed. Continue?")) return;
    const existing = new Set(coa.map(a => a.code));
    const toAdd = DEFAULT_ACCOUNTS.filter(a => !existing.has(a.code)).map(a => ({ ...a, id: genId("COA"), status: "Active" }));
    if (toAdd.length === 0) { alert("All default accounts already exist"); return; }
    setData(d => ({ ...d, chartOfAccounts: [...(d.chartOfAccounts || []), ...toAdd] }));
    alert(`Added ${toAdd.length} default accounts`);
  };

  const totalAccounts = coa.filter(a => a.status === "Active").length;

  return (
    <div>
      {!embedded && <div className="page-header"><h1>Chart of Accounts</h1><p>Manage account structure for double-entry bookkeeping</p></div>}

      {/* Stats bar */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <div className="stat-card stat-blue" style={{ flex: 1, minWidth: 120 }}>
          <div className="label">Total Accounts</div>
          <div className="value">{totalAccounts}</div>
        </div>
        {ACCOUNT_TYPES.map(t => (
          <div key={t.type} className="stat-card" style={{ flex: 1, minWidth: 100, background: t.bg }}>
            <div className="label" style={{ color: t.color }}>{t.type}</div>
            <div className="value" style={{ color: t.color }}>{coa.filter(a => a.type === t.type && a.status === "Active").length}</div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="toolbar" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="search-box"><Icon name="search" size={16} /><input placeholder="Search code or name…" value={search} onChange={e => setSearch(e.target.value)} /></div>

          <select value={entityFilter} onChange={e => setEntityFilter(e.target.value)} className="btn btn-sm btn-ghost" style={{ padding: "6px 10px" }}>
            <option value="all">All Entities</option>
            {entities.filter(e => e.active !== false).map(e => (
              <option key={e.id} value={e.country}>{e.name} ({e.currency})</option>
            ))}
          </select>

          {entityFilter !== "all" && (
            <span style={{ fontSize: 12, padding: "4px 10px", background: "var(--accent-blue-soft)", color: "var(--accent-blue)", borderRadius: 6, fontWeight: 600 }}>
              Functional currency: {getCurrency(entityFilter)}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn btn-sm btn-ghost" onClick={initDefaults}>📋 Load Defaults</button>
        </div>
      </div>

      {/* Account tree */}
      {ACCOUNT_TYPES.map(({ type, label, color, bg }) => {
        const accounts = grouped[type] || [];
        const expanded = expandedTypes[type];
        return (
          <div key={type} style={{ marginBottom: 12, border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 10, overflow: "hidden" }}>
            {/* Group header */}
            <div onClick={() => toggleType(type)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", background: bg, cursor: "pointer", userSelect: "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
                <span style={{ fontSize: 14, fontWeight: 600, color }}>{label}</span>
                <span style={{ fontSize: 12, color, opacity: 0.7 }}>({accounts.length})</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button className="btn btn-sm btn-ghost" style={{ fontSize: 11, padding: "2px 8px" }} onClick={e => { e.stopPropagation(); openAdd(type); }}>+ Add</button>
                <Icon name={expanded ? "up" : "down"} size={14} />
              </div>
            </div>

            {/* Account rows */}
            {expanded && (
              <div>
                {accounts.length === 0 ? (
                  <div style={{ padding: "16px", textAlign: "center", fontSize: 13, color: "var(--text-muted, #94A3B8)" }}>No accounts in this category</div>
                ) : accounts.map(account => (
                  <div key={account.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderTop: "0.5px solid var(--color-border, #F1F5F9)", fontSize: 13, opacity: account.status === "Inactive" ? 0.5 : 1 }}>
                    {/* Code */}
                    <span style={{ fontFamily: "monospace", fontSize: 12, color: "var(--text-muted, #64748B)", width: 48, flexShrink: 0 }}>{account.code}</span>
                    {/* Name + description */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {account.name}
                        {account.system && <span style={{ marginLeft: 6, fontSize: 10, background: "var(--accent-blue-soft, #EFF6FF)", color: "var(--accent-blue, #3B82F6)", padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>auto</span>}
                      </div>
                      {account.description && <div style={{ fontSize: 11, color: "var(--text-muted, #94A3B8)", marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{account.description}</div>}
                    </div>
                    {/* Subtype badge */}
                    {account.subtype && <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: "var(--bg-secondary, #F8FAFC)", color: "var(--text-muted, #64748B)" }}>{account.subtype}</span>}
                    {/* Entity badge */}
                    {account.entity && account.entity !== "all" && (
                      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: account.entity === "TH" ? "#FEF3C7" : "#DBEAFE", color: account.entity === "TH" ? "#92400E" : "#1E40AF", fontWeight: 600 }}>{account.entity}</span>
                    )}
                    {/* Status */}
                    {account.status === "Inactive" && <Badge type="warning">Inactive</Badge>}
                    {/* Actions */}
                    <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                      <button className="btn-icon" onClick={() => openEdit(account)} title="Edit"><Icon name="edit" size={14} /></button>
                      <button className="btn-icon" onClick={() => toggleStatus(account)} title={account.status === "Active" ? "Deactivate" : "Activate"} style={{ color: account.status === "Active" ? "var(--text-muted, #94A3B8)" : "var(--accent-emerald, #10B981)" }}>
                        <Icon name={account.status === "Active" ? "x" : "check"} size={14} />
                      </button>
                      {!account.system && <button className="btn-icon" onClick={() => remove(account)} title="Delete" style={{ color: "var(--accent-rose, #F43F5E)" }}><Icon name="trash" size={14} /></button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Add/Edit modal — fixed overlay (no PagePanel dependency) */}
      {modal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }} onClick={() => setModal(null)}>
          <div style={{ background: "var(--bg-primary, #fff)", borderRadius: 12, padding: "24px 28px", width: "90%", maxWidth: 520, maxHeight: "85vh", overflowY: "auto" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{modal === "add" ? "Add Account" : `Edit Account — ${form.code}`}</h3>
              <button onClick={() => setModal(null)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "var(--text-muted, #94A3B8)", padding: "4px 8px" }}>✕</button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ flex: "0 0 100px" }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted, #64748B)", display: "block", marginBottom: 4 }}>Code</label>
                  <input value={form.code || ""} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} placeholder="e.g. 1050" disabled={form.system} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 6, fontSize: 14, fontFamily: "monospace", background: form.system ? "var(--bg-secondary, #f1f5f9)" : "var(--bg-primary, #fff)" }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted, #64748B)", display: "block", marginBottom: 4 }}>Account Name</label>
                  <input value={form.name || ""} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Petty Cash" style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 6, fontSize: 14 }} />
                </div>
              </div>

              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted, #64748B)", display: "block", marginBottom: 4 }}>Type</label>
                  <select value={form.type || "Asset"} onChange={e => setForm(f => ({ ...f, type: e.target.value, subtype: SUBTYPES[e.target.value]?.[0] || "" }))} disabled={form.system} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 6, fontSize: 14 }}>
                    {ACCOUNT_TYPES.map(t => <option key={t.type} value={t.type}>{t.type}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted, #64748B)", display: "block", marginBottom: 4 }}>Subtype</label>
                  <select value={form.subtype || ""} onChange={e => setForm(f => ({ ...f, subtype: e.target.value }))} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 6, fontSize: 14 }}>
                    <option value="">— None —</option>
                    {(SUBTYPES[form.type] || []).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted, #64748B)", display: "block", marginBottom: 4 }}>Entity</label>
                  <select value={form.entity || "all"} onChange={e => setForm(f => ({ ...f, entity: e.target.value }))} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 6, fontSize: 14 }}>
                    <option value="all">All Entities</option>
                    <option value="TH">ADVEX TH (THB)</option>
                    <option value="HK">ADVEX HK (HKD)</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted, #64748B)", display: "block", marginBottom: 4 }}>Description</label>
                <input value={form.description || ""} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Brief description of this account" style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border, #E2E8F0)", borderRadius: 6, fontSize: 14 }} />
              </div>

              {form.system && (
                <div style={{ background: "#FEF3C7", border: "1px solid #FDE68A", borderRadius: 8, padding: "8px 12px", fontSize: 12, color: "#92400E" }}>
                  This is a system account — code and type cannot be changed.
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--color-border, #E2E8F0)" }}>
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save}>{modal === "add" ? "Add Account" : "Save Changes"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
