// JournalEntryModule.jsx — Double-entry Journal Entry system
// Phase 2 of ADVEX SMS Accounting
import { useState, useMemo } from "react";
import { genId } from "./utils.js";
import { Icon, Badge, PagePanel } from "./components.jsx";

// ── Category → COA mapping for Simple mode auto-generation ──
const CATEGORY_COA_MAP = {
  "Tuition": "4000", "Registration": "4100", "Application Fee": "4100", "Material Fee": "4200",
  "Award Body Registration": "4300", "Other Income": "4900",
  "Salary": "5000", "Course Instructor": "5050", "Rent": "5100", "Utilities": "5200",
  "Award Body Fee": "5300", "Qualification Fee": "5300", "Assessor & Verifier": "5350",
  "Agency Commission": "5400", "Internal Staff Commission": "5450",
  "Marketing": "5500", "Payment Gateway Fee": "5600",
  "Office Supplies": "5700", "Depreciation": "5800", "Other Expense": "5900",
};

const INCOME_CATEGORIES = ["Tuition", "Registration", "Application Fee", "Material Fee", "Other Income"];
const EXPENSE_CATEGORIES = ["Salary", "Course Instructor", "Assessor & Verifier", "Qualification Fee", "Award Body Fee", "Rent", "Utilities", "Agency Commission", "Internal Staff Commission", "Marketing", "Payment Gateway Fee", "Office Supplies", "Depreciation", "Other Expense"];

const ENTITY_CURRENCIES = { TH: "THB", HK: "HKD" };
const CURRENCY_SYMBOLS = { THB: "฿", HKD: "HK$" };
const fmtCurrency = (amount, entity) => {
  const cur = ENTITY_CURRENCIES[entity] || "THB";
  const sym = CURRENCY_SYMBOLS[cur] || "฿";
  return `${sym}${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// ══════════════════════════════════════════
//  MAIN COMPONENT
// ══════════════════════════════════════════
export default function JournalEntryModule({ data, setData, embedded }) {
  const [view, setView] = useState("list"); // list | record
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [editingJE, setEditingJE] = useState(null);

  const entries = data.journalEntries || [];
  const coa = (data.chartOfAccounts || []).filter(a => a.status === "Active");
  const entities = data.billingEntities || [];

  // ── Filtered + sorted entries ──
  const filtered = useMemo(() => {
    let list = entries;
    if (entityFilter !== "all") list = list.filter(je => je.entity === entityFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(je =>
        (je.description || "").toLowerCase().includes(q) ||
        je.id.toLowerCase().includes(q) ||
        (je.reference || "").toLowerCase().includes(q) ||
        (je.lines || []).some(l => (l.accountName || "").toLowerCase().includes(q) || (l.accountCode || "").includes(q))
      );
    }
    return [...list].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));
  }, [entries, entityFilter, search]);

  // ── Stats ──
  const stats = useMemo(() => {
    const total = entries.length;
    const posted = entries.filter(e => e.status === "Posted").length;
    const draft = entries.filter(e => e.status === "Draft").length;
    const voided = entries.filter(e => e.status === "Void").length;
    const totalDebit = entries.filter(e => e.status === "Posted").reduce((s, je) => s + (je.lines || []).reduce((ls, l) => ls + Number(l.debit || 0), 0), 0);
    return { total, posted, draft, voided, totalDebit };
  }, [entries]);

  const openRecord = (je) => {
    setEditingJE(je || null);
    setView("record");
  };

  const voidEntry = (je) => {
    if (je.status === "Void") return;
    if (!confirm(`Void journal entry ${je.id}?\nThis will mark it as void but keep it in the ledger for audit trail.`)) return;
    setData(d => ({
      ...d,
      journalEntries: (d.journalEntries || []).map(e => e.id === je.id ? { ...e, status: "Void" } : e)
    }));
  };

  // ══════════════════════════════════════
  //  LIST VIEW
  // ══════════════════════════════════════
  if (view === "list") return (
    <div>
      {!embedded && <div className="page-header"><h1>Journal Entries</h1><p>Double-entry ledger — every transaction balanced</p></div>}

      {/* Stats */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <div className="stat-card stat-blue" style={{ flex: 1, minWidth: 100 }}>
          <div className="label">Total Entries</div><div className="value">{stats.total}</div>
        </div>
        <div className="stat-card" style={{ flex: 1, minWidth: 100, background: "#E1F5EE" }}>
          <div className="label" style={{ color: "#1D9E75" }}>Posted</div><div className="value" style={{ color: "#1D9E75" }}>{stats.posted}</div>
        </div>
        <div className="stat-card" style={{ flex: 1, minWidth: 100, background: "#FAEEDA" }}>
          <div className="label" style={{ color: "#BA7517" }}>Draft</div><div className="value" style={{ color: "#BA7517" }}>{stats.draft}</div>
        </div>
        <div className="stat-card" style={{ flex: 1, minWidth: 100, background: "#FCEBEB" }}>
          <div className="label" style={{ color: "#E24B4A" }}>Voided</div><div className="value" style={{ color: "#E24B4A" }}>{stats.voided}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="toolbar" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="search-box"><Icon name="search" size={16} /><input placeholder="Search entries…" value={search} onChange={e => setSearch(e.target.value)} /></div>
          <select value={entityFilter} onChange={e => setEntityFilter(e.target.value)} className="btn btn-sm btn-ghost" style={{ padding: "6px 10px" }}>
            <option value="all">All Entities</option>
            {entities.filter(e => e.active !== false).map(e => (
              <option key={e.id} value={e.country}>{e.name} ({e.currency})</option>
            ))}
          </select>
        </div>
        <button className="btn btn-sm btn-primary" onClick={() => openRecord(null)}>+ New Entry</button>
      </div>

      {/* Entry list */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📒</div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No journal entries yet</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>Click "+ New Entry" to record your first double-entry transaction</div>
        </div>
      ) : filtered.map(je => {
        const totalDr = (je.lines || []).reduce((s, l) => s + Number(l.debit || 0), 0);
        const totalCr = (je.lines || []).reduce((s, l) => s + Number(l.credit || 0), 0);
        const balanced = Math.abs(totalDr - totalCr) < 0.01;
        const isVoid = je.status === "Void";

        return (
          <div key={je.id} style={{
            border: "1px solid var(--border-default)", borderRadius: 10, marginBottom: 8,
            opacity: isVoid ? 0.5 : 1, background: "var(--bg-secondary)",
          }}>
            {/* Header row */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderBottom: "0.5px solid var(--border-soft)" }}>
              <span style={{ fontFamily: "monospace", fontSize: 11, color: "var(--text-muted)", width: 70, flexShrink: 0 }}>{je.id}</span>
              <span style={{ fontSize: 12, color: "var(--text-muted)", width: 80, flexShrink: 0 }}>{je.date}</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{je.description}</span>
              {je.entity && <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: je.entity === "TH" ? "#FEF3C7" : "#DBEAFE", color: je.entity === "TH" ? "#92400E" : "#1E40AF", fontWeight: 600 }}>{je.entity}</span>}
              <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 600, color: "var(--accent-blue)", minWidth: 90, textAlign: "right" }}>{fmtCurrency(totalDr, je.entity)}</span>
              {!balanced && <span style={{ fontSize: 10, color: "var(--accent-rose)", fontWeight: 700 }}>UNBALANCED</span>}
              <Badge type={isVoid ? "danger" : je.status === "Draft" ? "warning" : "success"}>{je.status}</Badge>
              <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                <button className="btn-icon" onClick={() => openRecord(je)} title="View/Edit"><Icon name="edit" size={14} /></button>
                {!isVoid && <button className="btn-icon" onClick={() => voidEntry(je)} title="Void" style={{ color: "var(--accent-rose)" }}><Icon name="x" size={14} /></button>}
              </div>
            </div>
            {/* Lines preview */}
            <div style={{ padding: "6px 14px 10px", display: "flex", flexWrap: "wrap", gap: 4 }}>
              {(je.lines || []).map((l, i) => (
                <span key={i} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: l.debit > 0 ? "rgba(16,185,129,0.1)" : "rgba(139,92,246,0.1)", color: l.debit > 0 ? "#1D9E75" : "#7F77DD" }}>
                  {l.debit > 0 ? "Dr" : "Cr"} {l.accountCode} {l.accountName} — {fmtCurrency(l.debit || l.credit, je.entity)}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  // ══════════════════════════════════════
  //  RECORD VIEW
  // ══════════════════════════════════════
  return (
    <RecordJournalEntry
      data={data}
      setData={setData}
      coa={coa}
      entities={entities}
      editingJE={editingJE}
      onBack={() => { setView("list"); setEditingJE(null); }}
    />
  );
}


// ══════════════════════════════════════════
//  RECORD / EDIT JOURNAL ENTRY (separate top-level component)
// ══════════════════════════════════════════
function RecordJournalEntry({ data, setData, coa, entities, editingJE, onBack }) {
  const isEdit = !!editingJE;
  const isVoid = editingJE?.status === "Void";

  const [mode, setMode] = useState("simple"); // simple | advanced
  const [entity, setEntity] = useState(editingJE?.entity || "TH");
  const [date, setDate] = useState(editingJE?.date || new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState(editingJE?.description || "");
  const [status, setStatus] = useState(editingJE?.status || "Posted");

  // Simple mode state
  const [simpleType, setSimpleType] = useState("Income");
  const [simpleCategory, setSimpleCategory] = useState("Tuition");
  const [simpleAmount, setSimpleAmount] = useState("");
  const [simpleAccount, setSimpleAccount] = useState(""); // revenue/expense COA code

  // Advanced mode state — lines
  const [lines, setLines] = useState(editingJE?.lines || [
    { accountCode: "", accountName: "", debit: "", credit: "" },
    { accountCode: "", accountName: "", debit: "", credit: "" },
  ]);

  // Switch mode resets
  const switchMode = (m) => {
    setMode(m);
    if (m === "simple") {
      setLines([
        { accountCode: "", accountName: "", debit: "", credit: "" },
        { accountCode: "", accountName: "", debit: "", credit: "" },
      ]);
    }
  };

  // Get COA accounts by type
  const getAccountsByType = (types) => coa.filter(a => types.includes(a.type) && (a.entity === "all" || a.entity === entity));
  const revenueAccounts = getAccountsByType(["Revenue"]);
  const expenseAccounts = getAccountsByType(["Expense"]);
  const allAccounts = coa.filter(a => a.entity === "all" || a.entity === entity);

  // Auto-select account when category changes
  const onCategoryChange = (cat) => {
    setSimpleCategory(cat);
    const code = CATEGORY_COA_MAP[cat] || "";
    setSimpleAccount(code);
  };

  // Generate lines from Simple mode
  const generateSimpleLines = () => {
    const amt = Number(simpleAmount) || 0;
    if (amt <= 0) return [];
    const accountCode = simpleAccount || CATEGORY_COA_MAP[simpleCategory] || "";
    const account = coa.find(a => a.code === accountCode);
    const accountName = account?.name || simpleCategory;
    const cashAccount = coa.find(a => a.code === "1000");
    const cashName = cashAccount?.name || "Cash & Bank";

    if (simpleType === "Income") {
      return [
        { accountCode: "1000", accountName: cashName, debit: amt, credit: 0 },
        { accountCode, accountName, debit: 0, credit: amt },
      ];
    } else {
      return [
        { accountCode, accountName, debit: amt, credit: 0 },
        { accountCode: "1000", accountName: cashName, debit: 0, credit: amt },
      ];
    }
  };

  // Advanced line helpers
  const updateLine = (idx, field, value) => {
    setLines(prev => prev.map((l, i) => {
      if (i !== idx) return l;
      const updated = { ...l, [field]: value };
      // If selecting an account, auto-fill name
      if (field === "accountCode") {
        const acct = coa.find(a => a.code === value);
        updated.accountName = acct?.name || "";
      }
      // Ensure debit/credit exclusivity
      if (field === "debit" && Number(value) > 0) updated.credit = "";
      if (field === "credit" && Number(value) > 0) updated.debit = "";
      return updated;
    }));
  };
  const addLine = () => setLines(prev => [...prev, { accountCode: "", accountName: "", debit: "", credit: "" }]);
  const removeLine = (idx) => { if (lines.length > 2) setLines(prev => prev.filter((_, i) => i !== idx)); };

  // Balance check
  const activeLines = mode === "simple" ? generateSimpleLines() : lines;
  const totalDr = activeLines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCr = activeLines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const isBalanced = Math.abs(totalDr - totalCr) < 0.01 && totalDr > 0;

  const cur = ENTITY_CURRENCIES[entity] || "THB";
  const sym = CURRENCY_SYMBOLS[cur] || "฿";

  // Save
  const save = () => {
    if (!description.trim()) return alert("Description is required");
    const finalLines = mode === "simple" ? generateSimpleLines() : lines.filter(l => l.accountCode && (Number(l.debit) > 0 || Number(l.credit) > 0));
    if (finalLines.length < 2) return alert("At least 2 lines required");
    const dr = finalLines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const cr = finalLines.reduce((s, l) => s + Number(l.credit || 0), 0);
    if (Math.abs(dr - cr) >= 0.01) return alert(`Entry is not balanced!\nDebit: ${sym}${dr.toFixed(2)}\nCredit: ${sym}${cr.toFixed(2)}\nDifference: ${sym}${Math.abs(dr - cr).toFixed(2)}`);

    const entry = {
      id: editingJE?.id || genId("JE"),
      date,
      description: description.trim(),
      entity,
      reference: editingJE?.reference || "",
      status,
      lines: finalLines.map(l => ({
        accountCode: l.accountCode,
        accountName: l.accountName,
        debit: Number(l.debit || 0),
        credit: Number(l.credit || 0),
      })),
      createdAt: editingJE?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setData(d => {
      const existing = d.journalEntries || [];
      if (isEdit) {
        return { ...d, journalEntries: existing.map(e => e.id === entry.id ? entry : e) };
      }
      return { ...d, journalEntries: [...existing, entry] };
    });
    onBack();
  };

  // ── RENDER ──
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <button className="btn btn-sm btn-ghost" onClick={onBack}>← Back</button>
        <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
          {isVoid ? `View Entry — ${editingJE.id} (VOID)` : isEdit ? `Edit Entry — ${editingJE.id}` : "New Journal Entry"}
        </h2>
        {isVoid && <Badge type="danger">VOID — Read Only</Badge>}
      </div>

      {/* Mode toggle (only for new entries) */}
      {!isEdit && (
        <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          <button className={`btn btn-sm ${mode === "simple" ? "btn-primary" : "btn-ghost"}`} onClick={() => switchMode("simple")}>Simple Mode</button>
          <button className={`btn btn-sm ${mode === "advanced" ? "btn-primary" : "btn-ghost"}`} onClick={() => switchMode("advanced")}>Advanced Mode</button>
        </div>
      )}

      {/* Header fields */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <div style={{ flex: "0 0 130px" }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} disabled={isVoid} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13 }} />
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Description</label>
          <input value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Tuition fee payment — STU-001" disabled={isVoid} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13 }} />
        </div>
        <div style={{ flex: "0 0 120px" }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Entity</label>
          <select value={entity} onChange={e => setEntity(e.target.value)} disabled={isVoid} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13 }}>
            {entities.filter(e => e.active !== false).map(e => (
              <option key={e.id} value={e.country}>{e.country} ({e.currency})</option>
            ))}
          </select>
        </div>
        <div style={{ flex: "0 0 100px" }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Status</label>
          <select value={status} onChange={e => setStatus(e.target.value)} disabled={isVoid} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13 }}>
            <option value="Posted">Posted</option>
            <option value="Draft">Draft</option>
          </select>
        </div>
      </div>

      {/* ── SIMPLE MODE ── */}
      {mode === "simple" && !isEdit && (
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: "var(--text-secondary)" }}>Quick entry — select type, category, and amount</div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
            <div style={{ flex: "0 0 130px" }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Type</label>
              <div style={{ display: "flex", gap: 4 }}>
                <button className={`btn btn-sm ${simpleType === "Income" ? "btn-primary" : "btn-ghost"}`} onClick={() => { setSimpleType("Income"); onCategoryChange(INCOME_CATEGORIES[0]); }} style={{ flex: 1, fontSize: 12 }}>💰 Income</button>
                <button className={`btn btn-sm ${simpleType === "Expense" ? "btn-primary" : "btn-ghost"}`} onClick={() => { setSimpleType("Expense"); onCategoryChange(EXPENSE_CATEGORIES[0]); }} style={{ flex: 1, fontSize: 12 }}>💸 Expense</button>
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Category</label>
              <select value={simpleCategory} onChange={e => onCategoryChange(e.target.value)} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13 }}>
                {(simpleType === "Income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: "0 0 120px" }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>COA Account</label>
              <select value={simpleAccount} onChange={e => setSimpleAccount(e.target.value)} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13 }}>
                {(simpleType === "Income" ? revenueAccounts : expenseAccounts).map(a => (
                  <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: "0 0 140px" }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", display: "block", marginBottom: 4 }}>Amount ({cur})</label>
              <input type="number" value={simpleAmount} onChange={e => setSimpleAmount(e.target.value)} placeholder="0.00" min="0" step="0.01" style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 13, fontFamily: "monospace" }} />
            </div>
          </div>

          {/* Preview generated lines */}
          {Number(simpleAmount) > 0 && (
            <div style={{ borderTop: "1px solid var(--border-soft)", paddingTop: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>Auto-generated journal lines</div>
              {generateSimpleLines().map((l, i) => (
                <div key={i} style={{ display: "flex", gap: 8, padding: "4px 0", fontSize: 13 }}>
                  <span style={{ width: 24, fontWeight: 600, color: l.debit > 0 ? "#1D9E75" : "#7F77DD" }}>{l.debit > 0 ? "Dr" : "Cr"}</span>
                  <span style={{ fontFamily: "monospace", fontSize: 12, color: "var(--text-muted)", width: 40 }}>{l.accountCode}</span>
                  <span style={{ flex: 1 }}>{l.accountName}</span>
                  <span style={{ fontFamily: "monospace", fontWeight: 600, minWidth: 100, textAlign: "right" }}>{sym}{(l.debit || l.credit).toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── ADVANCED MODE / EDIT MODE ── */}
      {(mode === "advanced" || isEdit) && (
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-default)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>Journal lines — Debit / Credit</div>
            {!isVoid && <button className="btn btn-sm btn-ghost" onClick={addLine}>+ Add Line</button>}
          </div>

          {/* Column headers */}
          <div style={{ display: "flex", gap: 8, padding: "4px 0 8px", borderBottom: "1px solid var(--border-soft)", fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
            <span style={{ width: 200 }}>Account</span>
            <span style={{ flex: 1 }}>Name</span>
            <span style={{ width: 120, textAlign: "right" }}>Debit ({cur})</span>
            <span style={{ width: 120, textAlign: "right" }}>Credit ({cur})</span>
            <span style={{ width: 32 }}></span>
          </div>

          {lines.map((l, i) => (
            <div key={i} style={{ display: "flex", gap: 8, padding: "6px 0", alignItems: "center", borderBottom: "0.5px solid var(--border-soft)" }}>
              <select value={l.accountCode} onChange={e => updateLine(i, "accountCode", e.target.value)} disabled={isVoid} style={{ width: 200, padding: "6px 8px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12 }}>
                <option value="">— Select account —</option>
                {allAccounts.map(a => (
                  <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                ))}
              </select>
              <span style={{ flex: 1, fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.accountName}</span>
              <input type="number" value={l.debit || ""} onChange={e => updateLine(i, "debit", e.target.value)} placeholder="0.00" min="0" step="0.01" disabled={isVoid} style={{ width: 120, padding: "6px 8px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12, fontFamily: "monospace", textAlign: "right" }} />
              <input type="number" value={l.credit || ""} onChange={e => updateLine(i, "credit", e.target.value)} placeholder="0.00" min="0" step="0.01" disabled={isVoid} style={{ width: 120, padding: "6px 8px", border: "1px solid var(--border-default)", borderRadius: 6, fontSize: 12, fontFamily: "monospace", textAlign: "right" }} />
              {!isVoid && lines.length > 2 && (
                <button className="btn-icon" onClick={() => removeLine(i)} style={{ color: "var(--accent-rose)", width: 32 }}><Icon name="x" size={14} /></button>
              )}
              {(isVoid || lines.length <= 2) && <span style={{ width: 32 }} />}
            </div>
          ))}

          {/* Totals row */}
          <div style={{ display: "flex", gap: 8, padding: "10px 0 4px", fontSize: 13, fontWeight: 700, borderTop: "2px solid var(--border-default)", marginTop: 4 }}>
            <span style={{ width: 200 }}></span>
            <span style={{ flex: 1, textAlign: "right" }}>TOTAL</span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: "#1D9E75" }}>{sym}{totalDr.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
            <span style={{ width: 120, textAlign: "right", fontFamily: "monospace", color: "#7F77DD" }}>{sym}{totalCr.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
            <span style={{ width: 32 }}></span>
          </div>
        </div>
      )}

      {/* Balance indicator + Save */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{
            padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 700,
            background: isBalanced ? "rgba(16,185,129,0.12)" : totalDr > 0 ? "rgba(244,63,94,0.12)" : "rgba(148,163,184,0.12)",
            color: isBalanced ? "var(--accent-emerald)" : totalDr > 0 ? "var(--accent-rose)" : "var(--text-muted)",
          }}>
            {isBalanced ? "✓ Balanced" : totalDr > 0 ? `⚠ Difference: ${sym}${Math.abs(totalDr - totalCr).toFixed(2)}` : "Enter amounts to check balance"}
          </div>
          {isBalanced && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Dr {sym}{totalDr.toFixed(2)} = Cr {sym}{totalCr.toFixed(2)}</span>}
        </div>
        {!isVoid && (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-ghost" onClick={onBack}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={!isBalanced}>
              {isEdit ? "Save Changes" : "Post Entry"}
            </button>
          </div>
        )}
        {isVoid && <button className="btn btn-ghost" onClick={onBack}>Close</button>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════
//  MIGRATION HELPER — convert old transactions → journal entries
// ══════════════════════════════════════════
export function migrateTransactionsToJournalEntries(data) {
  const transactions = data.transactions || [];
  const coa = data.chartOfAccounts || [];
  const existing = data.journalEntries || [];

  // Skip if already migrated (check by reference)
  const migratedRefs = new Set(existing.map(je => je.reference).filter(Boolean));
  const toMigrate = transactions.filter(t => !migratedRefs.has(t.id));
  if (toMigrate.length === 0) return data;

  const findAccount = (code) => coa.find(a => a.code === code);
  const cashName = findAccount("1000")?.name || "Cash & Bank";

  const newEntries = toMigrate.map(txn => {
    const code = CATEGORY_COA_MAP[txn.category] || (txn.type === "Income" ? "4900" : "5900");
    const acctName = findAccount(code)?.name || txn.category || "Other";
    const amt = Number(txn.amount || 0);

    const lines = txn.type === "Income"
      ? [
          { accountCode: "1000", accountName: cashName, debit: amt, credit: 0 },
          { accountCode: code, accountName: acctName, debit: 0, credit: amt },
        ]
      : [
          { accountCode: code, accountName: acctName, debit: amt, credit: 0 },
          { accountCode: "1000", accountName: cashName, debit: 0, credit: amt },
        ];

    return {
      id: genId("JE"),
      date: txn.date,
      description: txn.description || `${txn.type} — ${txn.category}`,
      entity: txn.entity || "TH",
      reference: txn.id,
      status: "Posted",
      lines,
      createdAt: new Date().toISOString(),
      migratedFrom: "transactions",
    };
  });

  return {
    ...data,
    journalEntries: [...existing, ...newEntries],
  };
}

// ══════════════════════════════════════════
//  AUTO-JE HELPERS — called from FinanceModule
// ══════════════════════════════════════════

// Resolve entity code from fee + billingEntities
function resolveEntity(fee, billingEntities) {
  if (fee.entity) return fee.entity;
  const be = (billingEntities || []).find(b => b.id === fee.billingEntityId);
  return be?.country || "TH";
}

// Get COA account name from code
function coaName(code, coa) {
  return (coa || []).find(a => a.code === code)?.name || code;
}

/**
 * Create auto JEs for fee lifecycle events.
 * Returns updated data with new journalEntries appended.
 *
 * Events:
 *   "fee_assigned"  — when a new fee is created (full amount)
 *   "payment"       — when payment is received (paid amount)
 *   "reversal"      — when payment is reversed (reverse both payment + revenue)
 */
export function createAutoJE(data, event, { fee, amount, description: desc }) {
  const entity = resolveEntity(fee, data.billingEntities);
  const coa = data.chartOfAccounts || [];
  const existing = data.journalEntries || [];
  const today = new Date().toISOString().slice(0, 10);
  const entries = [];

  if (event === "fee_assigned") {
    // Fee assigned → Dr 1100 AR / Cr 2100 Deferred Revenue
    const amt = Number(amount || fee.amount || 0);
    if (amt > 0) {
      entries.push({
        id: genId("JE"),
        date: fee.dueDate || today,
        description: desc || `Fee assigned — ${fee.studentId} — ${fee.description}`,
        entity,
        reference: fee.id,
        status: "Posted",
        lines: [
          { accountCode: "1100", accountName: coaName("1100", coa), debit: amt, credit: 0 },
          { accountCode: "2100", accountName: coaName("2100", coa), debit: 0, credit: amt },
        ],
        createdAt: new Date().toISOString(),
        autoGenerated: "fee_assigned",
      });
    }
  }

  if (event === "payment") {
    const amt = Number(amount || 0);
    if (amt > 0) {
      // Payment received → Dr 1000 Cash / Cr 1100 AR
      entries.push({
        id: genId("JE"),
        date: fee.paidDate || today,
        description: desc || `Payment received — ${fee.studentId} — ${fee.description}`,
        entity,
        reference: fee.id,
        status: "Posted",
        lines: [
          { accountCode: "1000", accountName: coaName("1000", coa), debit: amt, credit: 0 },
          { accountCode: "1100", accountName: coaName("1100", coa), debit: 0, credit: amt },
        ],
        createdAt: new Date().toISOString(),
        autoGenerated: "payment_received",
      });

      // Revenue recognized → Dr 2100 Deferred Rev / Cr 4000 Revenue
      entries.push({
        id: genId("JE"),
        date: fee.paidDate || today,
        description: desc ? `Revenue recognized — ${desc}` : `Revenue recognized — ${fee.studentId} — ${fee.description}`,
        entity,
        reference: fee.id,
        status: "Posted",
        lines: [
          { accountCode: "2100", accountName: coaName("2100", coa), debit: amt, credit: 0 },
          { accountCode: "4000", accountName: coaName("4000", coa), debit: 0, credit: amt },
        ],
        createdAt: new Date().toISOString(),
        autoGenerated: "revenue_recognized",
      });
    }
  }

  if (event === "reversal") {
    const amt = Number(amount || 0);
    if (amt > 0) {
      // Reverse payment → Dr 1100 AR / Cr 1000 Cash
      entries.push({
        id: genId("JE"),
        date: today,
        description: desc || `[REVERSAL] Payment reversed — ${fee.studentId} — ${fee.description}`,
        entity,
        reference: fee.id,
        status: "Posted",
        lines: [
          { accountCode: "1100", accountName: coaName("1100", coa), debit: amt, credit: 0 },
          { accountCode: "1000", accountName: coaName("1000", coa), debit: 0, credit: amt },
        ],
        createdAt: new Date().toISOString(),
        autoGenerated: "payment_reversal",
      });

      // Reverse revenue → Dr 4000 Revenue / Cr 2100 Deferred Rev
      entries.push({
        id: genId("JE"),
        date: today,
        description: desc ? `[REVERSAL] Revenue reversed — ${desc}` : `[REVERSAL] Revenue reversed — ${fee.studentId} — ${fee.description}`,
        entity,
        reference: fee.id,
        status: "Posted",
        lines: [
          { accountCode: "4000", accountName: coaName("4000", coa), debit: amt, credit: 0 },
          { accountCode: "2100", accountName: coaName("2100", coa), debit: 0, credit: amt },
        ],
        createdAt: new Date().toISOString(),
        autoGenerated: "revenue_reversal",
      });
    }
  }

  return { ...data, journalEntries: [...existing, ...entries] };
}
