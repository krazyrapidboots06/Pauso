// ProgramsModule.jsx — Program management (add/edit programs, units, documents)
// Extracted from App.jsx
import { useState } from "react";
import { genId, downloadDataUrl, openDataUrlInNewTab } from "./utils.js";
import { Icon, Badge, PagePanel } from "./components.jsx";
import AwardBodyPortal from "./AwardBodyPortal.jsx";

const PREDEFINED_DOCS = [
  { group: "Personal Document", items: [
    { id: "doc_photo_portrait",   label: "Photo portrait",                      required: false, hint: "Recent passport-style photo" },
    { id: "doc_id_card",          label: "ID Card",                              required: false, hint: "National ID or equivalent" },
    { id: "doc_passport",         label: "Passport Biometric Page",              required: false, hint: "Clear scan of passport photo page" },
    { id: "doc_cv",               label: "Curriculum Vitae (CV)",               required: false, hint: "Current CV with education & work history" },
    { id: "doc_other_personal",   label: "Other Document (Name Change Cert, etc)", required: false, hint: "Any other personal document required" },
  ]},
  { group: "Education Background", items: [
    { id: "doc_highest_education",label: "Highest Education Certificate/Transcript", required: false, hint: "Your highest qualification (certificate, diploma, or transcript)" },
    { id: "doc_bach_scroll",      label: "Bachelor Degree Scroll/Certificate",  required: false, hint: "" },
    { id: "doc_bach_transcript",  label: "Bachelor Degree Transcript",           required: false, hint: "" },
    { id: "doc_master_scroll",    label: "Master Degree Scroll/Certificate",    required: false, hint: "" },
    { id: "doc_master_transcript",label: "Master Degree Transcript",             required: false, hint: "" },
    { id: "doc_doctoral_scroll",  label: "Doctoral Degree Scroll/Certificate",  required: false, hint: "" },
    { id: "doc_doctoral_transcript",label: "Doctoral Degree Transcript",         required: false, hint: "" },
  ]},
  { group: "Proof of English Competency (Choose 1)", items: [
    { id: "doc_eng_moi",          label: "Medium of Instruction Certificate/Letter", required: false, hint: "Issued by previous institution" },
    { id: "doc_eng_test",         label: "English Test (CEFR, IELTS, TOEFL, Duolingo, etc.)", required: false, hint: "Score report / certificate" },
    { id: "doc_eng_course",       label: "I will take English course/test provided by institute", required: false, hint: "Select if you plan to do English test at ADVEX" },
    { id: "doc_eng_other",        label: "Other(s)",                             required: false, hint: "Any other proof of English competency" },
  ]},
  { group: "Others", items: [
    { id: "doc_work_experience",  label: "Work Experience Letter / Certificate", required: false, hint: "From current or previous employer" },
    { id: "doc_recommendation",   label: "Recommendation / Reference Letter",   required: false, hint: "From employer or academic referee" },
    { id: "doc_other_misc",       label: "Other Supporting Document",            required: false, hint: "Any other relevant document" },
  ]},
];


const UNIT_TYPES = ["Core Unit", "Elective Unit", "Elective Unit 1", "Elective Unit 2"];

const applyInputStyle = {
  padding: "9px 10px", background: "var(--bg-input)", border: "1px solid var(--border)",
  borderRadius: "var(--radius-sm)", color: "var(--text-primary)", fontSize: 13,
  fontFamily: "var(--font-body)", boxSizing: "border-box", outline: "none",
};

const ManageUnitsModal = ({ selected, unitForm, setUnitForm, data, results, getProgramUnits, getAB, addNewUnit, linkUnit, removeUnit, editUnit, editAllUnits, setUnitMoodleId, UNIT_TYPES, onClose }) => {
  const [editingUnitId, setEditingUnitId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [bulkLevel, setBulkLevel] = useState("");
  const [bulkCredit, setBulkCredit] = useState("");

  const currentPUnits = getProgramUnits(selected);
  const linkedIds = new Set((selected.programUnits||[]).map(pu=>pu.unitId));
  const unlinked = (data.units||[]).filter(u=>!linkedIds.has(u.id));
  const filteredLib = unitForm.libSearch
    ? unlinked.filter(u=>u.name.toLowerCase().includes((unitForm.libSearch||"").toLowerCase()))
    : unlinked;

  const startEdit = (u) => {
    setEditingUnitId(u.id);
    // level/credit come from the program-unit link (already merged by getProgramUnits)
    setEditForm({ name: u.name, level: u.level||"", credit: u.credit||"", role: u.role||"Core Unit" });
  };
  const cancelEdit = () => setEditingUnitId(null);
  const saveEdit = (unitId) => { editUnit(unitId, editForm); setEditingUnitId(null); };

  const inputStyle = { padding:"9px 10px", background:"var(--bg-input)", border:"1px solid var(--border)", borderRadius:"var(--radius-sm)", color:"var(--text-primary)", fontSize:13, fontFamily:"var(--font-body)" };

  return (
    <PagePanel title={`Units — ${selected.name}`} onClose={onClose}>
      {/* Info bar */}
      <div style={{marginBottom:14,padding:"10px 12px",background:"var(--bg-surface)",borderRadius:8,fontSize:12,color:"var(--text-muted)"}}>
        Award Body: <strong style={{color:"var(--text-secondary)"}}>{getAB(selected.awardBodyId)?.name||"—"}</strong>
        <span style={{marginLeft:16}}>Framework: <strong style={{color:"var(--accent-blue)"}}>{selected.framework||"SCQF"}</strong></span>
        <span style={{marginLeft:16}}>Unit Library: <strong style={{color:"var(--text-secondary)"}}>{(data.units||[]).length} units total</strong></span>
      </div>

      {/* Section A: Link from library */}
      <div style={{marginBottom:18}}>
        <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Add from Unit Library</div>
        <div style={{display:"flex",gap:8,marginBottom:8}}>
          <div className="search-box" style={{flex:1}}>
            <Icon name="search" size={14}/>
            <input placeholder="Search library..." value={unitForm.libSearch||""} onChange={e=>setUnitForm(f=>({...f,libSearch:e.target.value}))} style={{fontSize:13}}/>
          </div>
          <select value={unitForm.linkRole||"Core Unit"} onChange={e=>setUnitForm(f=>({...f,linkRole:e.target.value}))} style={{...applyInputStyle,fontSize:12}}>
            {UNIT_TYPES.map(t=><option key={t}>{t}</option>)}
          </select>
        </div>
        <div style={{maxHeight:150,overflowY:"auto",border:"1px solid var(--border)",borderRadius:8,padding:4}}>
          {filteredLib.length === 0 && (
            <div style={{padding:"12px",fontSize:12,color:"var(--text-muted)",textAlign:"center"}}>
              {unitForm.libSearch ? "No units match your search." : "All library units are already linked."}
            </div>
          )}
          {filteredLib.map(u=>{
            const usedIn=(data.programs||[]).filter(p=>(p.programUnits||[]).some(pu=>pu.unitId===u.id)).map(p=>p.name);
            return (
              <div key={u.id} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",borderRadius:6,cursor:"default"}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,color:"var(--text-primary)",fontWeight:500}}>{u.name}</div>
                  <div style={{fontSize:11,color:"var(--text-muted)"}}>
                    Lv.{u.level||"—"} · {u.credit||"—"} cr ({selected.framework||"SCQF"})
                    {usedIn.length>0 && <span style={{color:"var(--accent-amber)"}}> · also in: {usedIn.join(", ")}</span>}
                  </div>
                </div>
                <button className="btn btn-sm btn-ghost" style={{fontSize:11,padding:"3px 10px",whiteSpace:"nowrap"}}
                  onClick={()=>linkUnit(u.id, unitForm.linkRole||"Core Unit")}>
                  + Link
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section B: Create new unit */}
      <div style={{marginBottom:18}}>
        <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Create New Unit</div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <input style={{...applyInputStyle,flex:1,minWidth:160}} placeholder="Unit name..." value={unitForm.name||""}
            onChange={e=>setUnitForm(f=>({...f,name:e.target.value}))}
            onKeyDown={e=>{if(e.key==="Enter")addNewUnit();}}/>
          <select value={unitForm.role||"Core Unit"} onChange={e=>setUnitForm(f=>({...f,role:e.target.value}))} style={{...applyInputStyle,fontSize:12}}>
            {UNIT_TYPES.map(t=><option key={t}>{t}</option>)}
          </select>
          <input type="number" min="1" max="12" placeholder="Level" value={unitForm.level||""}
            onChange={e=>setUnitForm(f=>({...f,level:e.target.value}))}
            style={{...applyInputStyle,width:70,textAlign:"center"}} title="SCQF/EQF Level"/>
          <input type="number" min="1" placeholder="Credits" value={unitForm.credit||""}
            onChange={e=>setUnitForm(f=>({...f,credit:e.target.value}))}
            style={{...applyInputStyle,width:80,textAlign:"center"}} title="Credit value"/>
          <button className="btn btn-primary" onClick={addNewUnit} disabled={!(unitForm.name||"").trim()} style={{fontSize:12,whiteSpace:"nowrap"}}>
            + Create & Link
          </button>
        </div>
        <div style={{fontSize:11,color:"var(--text-muted)",marginTop:5}}>Creates a new unit in the global library and links it to this program. Level and Credits are stored per-program ({selected.framework||"SCQF"}).</div>
      </div>

      {/* Section C: Currently linked units */}
      <div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
          <div style={{fontSize:12,fontWeight:600,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.04em"}}>
            Linked Units ({currentPUnits.length})
          </div>
          {currentPUnits.length > 0 && (
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontSize:11,color:"var(--text-muted)"}}>Bulk set all:</span>
              <input type="number" min="1" max="12" placeholder="Level" value={bulkLevel}
                onChange={e=>setBulkLevel(e.target.value)}
                style={{...applyInputStyle,width:65,textAlign:"center",padding:"5px 8px",fontSize:12}} title="Set level for all units"/>
              <input type="number" min="1" placeholder="Credits" value={bulkCredit}
                onChange={e=>setBulkCredit(e.target.value)}
                style={{...applyInputStyle,width:75,textAlign:"center",padding:"5px 8px",fontSize:12}} title="Set credits for all units"/>
              <button className="btn btn-sm btn-ghost" style={{fontSize:11,whiteSpace:"nowrap"}}
                disabled={!bulkLevel && !bulkCredit}
                onClick={()=>{
                  editAllUnits(bulkLevel, bulkCredit);
                  setBulkLevel(""); setBulkCredit("");
                }}>
                Apply to All
              </button>
            </div>
          )}
        </div>
        {currentPUnits.length === 0 && <div className="empty-state" style={{padding:"1rem"}}>No units linked yet.</div>}
        <div className="file-list">
          {currentPUnits.map(u=>{
            const usedInOthers=(data.programs||[]).filter(p=>p.id!==selected.id&&(p.programUnits||[]).some(pu=>pu.unitId===u.id));
            const isEditing = editingUnitId === u.id;
            return (
              <div key={u.id} style={{borderBottom:"1px solid var(--border)",padding:"10px 0"}}>
                {isEditing ? (
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {usedInOthers.length>0 && (
                      <div style={{fontSize:11,color:"var(--accent-amber)",padding:"6px 10px",background:"rgba(245,158,11,0.08)",borderRadius:6}}>
                        ⚠ This unit is also used in: {usedInOthers.map(p=>p.name).join(", ")}. Editing the name will affect all programs, but Level/Credits are stored separately per program.
                      </div>
                    )}
                    <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                      <input style={{...applyInputStyle,flex:1,minWidth:140}} placeholder="Unit name" value={editForm.name}
                        onChange={e=>setEditForm(f=>({...f,name:e.target.value}))}
                        onKeyDown={e=>{if(e.key==="Enter")saveEdit(u.id);if(e.key==="Escape")cancelEdit();}}
                        autoFocus/>
                      <select value={editForm.role} onChange={e=>setEditForm(f=>({...f,role:e.target.value}))} style={{...applyInputStyle,fontSize:12}}>
                        {UNIT_TYPES.map(t=><option key={t}>{t}</option>)}
                      </select>
                      <input type="number" min="1" max="12" placeholder="Level" value={editForm.level}
                        onChange={e=>setEditForm(f=>({...f,level:e.target.value}))}
                        style={{...applyInputStyle,width:70,textAlign:"center"}} title="SCQF/EQF Level"/>
                      <input type="number" min="1" placeholder="Credits" value={editForm.credit}
                        onChange={e=>setEditForm(f=>({...f,credit:e.target.value}))}
                        style={{...applyInputStyle,width:80,textAlign:"center"}} title="Credit hours"/>
                      <button className="btn btn-primary" style={{fontSize:12}} onClick={()=>saveEdit(u.id)} disabled={!editForm.name.trim()}>Save</button>
                      <button className="btn btn-ghost" style={{fontSize:12}} onClick={cancelEdit}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <div style={{flex:1}}>
                      <div style={{fontSize:13,fontWeight:500,color:"var(--text-primary)"}}>{u.name}</div>
                      <div style={{fontSize:11,color:"var(--text-muted)",marginTop:2}}>
                        <Badge type={u.role==="Core Unit"?"active":"partial"}>{u.role}</Badge>
                        &nbsp;· Lv.{u.level||"—"} · {u.credit||"—"} cr ({selected.framework||"SCQF"})
                        &nbsp;· {results.filter(r=>r.unitId===u.id&&r.programId===selected.id).length} result(s)
                        {usedInOthers.length>0 && <span style={{marginLeft:6,color:"var(--accent-amber)"}}>shared with {usedInOthers.map(p=>p.name).join(", ")}</span>}
                      </div>
                      <div style={{display:"flex",alignItems:"center",gap:6,marginTop:5}}>
                        <span style={{fontSize:11,color:"var(--text-muted)",whiteSpace:"nowrap"}}>Moodle Course ID:</span>
                        <input
                          value={u.moodleCourseId||""}
                          onChange={e=>setUnitMoodleId(u.id,e.target.value)}
                          placeholder="e.g. 42"
                          style={{fontSize:11,padding:"2px 7px",width:90,background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:4,color:u.moodleCourseId?"var(--accent-blue)":"var(--text-muted)",fontFamily:"var(--font-mono,monospace)"}}
                          title="Moodle course ID — found in Moodle course URL: /course/view.php?id=42"
                        />
                        {u.moodleCourseId && <span title="Moodle linked" style={{fontSize:10,background:"rgba(59,130,246,0.12)",color:"var(--accent-blue)",borderRadius:4,padding:"1px 6px",fontWeight:600}}>🔗 Moodle</span>}
                      </div>
                    </div>
                    <button className="btn btn-sm btn-ghost" style={{fontSize:11,padding:"3px 10px"}} onClick={()=>startEdit(u)} title="Edit unit">
                      <Icon name="edit" size={13}/> Edit
                    </button>
                    <button className="btn btn-sm btn-ghost" style={{fontSize:11,padding:"3px 10px",color:"var(--accent-rose)"}}
                      onClick={()=>removeUnit(u.id)} title="Unlink from this program">
                      Unlink
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </PagePanel>
  );
};

export default function ProgramsModule({ data, setData, user, effectiveUser, embedded, showResults }) {
  const isAdmin = user.role === "admin" || user.role === "awardBody";
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [selected, setSelected] = useState(null); // selected program for unit editing
  const [unitForm, setUnitForm] = useState({});
  const [abForm, setAbForm] = useState({});
  // Role detection for tab visibility
  const viewer = effectiveUser || user || {};
  const isAwardBodyRole = viewer.role === "awardBody" || (viewer.roles || []).includes("awardBody");

  const [tab, setTab] = useState(
    showResults ? "results" :
    isAwardBodyRole ? "studentRecords" :
    "programs"
  ); // programs | awardBodies | frameworks | results | studentRecords
  const [progSearch, setProgSearch] = useState("");
  const [search, setSearch] = useState("");
  const [stuSearch, setStuSearch] = useState(""); // for Add Result student search

  const programs = data.programs || [];
  const awardBodies = data.awardBodies || [];
  const DEFAULT_FRAMEWORKS = [
    { id: "FW-001", name: "SCQF", fullName: "Scottish Credit and Qualifications Framework", defaultLevel: "7", defaultCredit: "15" },
    { id: "FW-002", name: "AQRF", fullName: "ASEAN Qualifications Reference Framework", defaultLevel: "5", defaultCredit: "10" },
  ];
  const frameworks = (data.frameworks && data.frameworks.length > 0) ? data.frameworks : DEFAULT_FRAMEWORKS;
  const results = data.results || [];

  const [fwForm, setFwForm] = useState({ name: "", fullName: "", defaultLevel: "", defaultCredit: "" });
  const openAddFW = () => { setFwForm({ name: "", fullName: "", defaultLevel: "", defaultCredit: "" }); setModal("addFW"); };
  const openEditFW = (fw) => { setSelected(fw); setFwForm({ name: fw.name, fullName: fw.fullName||"", defaultLevel: fw.defaultLevel||"", defaultCredit: fw.defaultCredit||"" }); setModal("editFW"); };
  const saveFW = () => {
    const fw = { id: genId("FW"), name: fwForm.name.trim(), fullName: fwForm.fullName.trim(), defaultLevel: fwForm.defaultLevel.trim(), defaultCredit: fwForm.defaultCredit.trim() };
    setData(d => ({ ...d, frameworks: [...(d.frameworks || []), fw] }));
    setModal(null);
  };
  const saveEditFW = () => {
    setData(d => ({ ...d, frameworks: (d.frameworks||[]).map(f => f.id===selected.id ? { ...f, name: fwForm.name.trim(), fullName: fwForm.fullName.trim(), defaultLevel: fwForm.defaultLevel.trim(), defaultCredit: fwForm.defaultCredit.trim() } : f) }));
    setModal(null);
  };
  const removeFW = (id) => {
    const linked = programs.filter(p => p.framework === (frameworks.find(f=>f.id===id)?.name)).length;
    if (linked > 0 && !confirm(`${linked} program(s) use this framework. Remove anyway?`)) return;
    setData(d => ({ ...d, frameworks: (d.frameworks||[]).filter(f => f.id !== id) }));
  };

  // For awardBody role, filter to their programs
  const myPrograms = user.role === "awardBody"
    ? programs.filter(p => p.awardBodyId === user.awardBodyId)
    : programs;
  const myProgramIds = myPrograms.map(p => p.id);
  const myResults = user.role === "awardBody"
    ? results.filter(r => myProgramIds.includes(r.programId))
    : results;

  // Lookup helpers
  const getPrg = (id) => programs.find(p => p.id === id);
  const getAB = (id) => awardBodies.find(a => a.id === id);
  const getUnitLib = (unitId) => (data.units||[]).find(u => u.id === unitId);
  const getProgramUnits = (prg) => (prg?.programUnits||[]).map(pu => {
    const u = getUnitLib(pu.unitId);
    return u ? { ...u, role: pu.role, level: pu.level||"", credit: pu.credit||"" } : null;
  }).filter(Boolean);
  // legacy compat: if program still has old .units array, use it
  const getUnit = (prgId, unitId) => {
    const prg = getPrg(prgId);
    if (prg?.programUnits) { const pu = prg.programUnits.find(p=>p.unitId===unitId); if(pu){const u=getUnitLib(unitId);return u?{...u,type:pu.role}:null;} return null; }
    return prg?.units?.find(u => u.id === unitId);
  };

  // ── Program CRUD ──
  const openAddProgram = () => { setForm({ name: "", awardBodyId: awardBodies[0]?.id || "", framework: "SCQF", applicationFee: "", feeCurrency: "HKD", billingEntityId: (data.billingEntities||[])[0]?.id || "", requiredDocs: [] }); setModal("addProgram"); };
  const saveProgram = () => {
    const prg = { id: genId("PRG"), name: form.name, awardBodyId: form.awardBodyId, framework: form.framework||"SCQF", applicationFee: form.applicationFee ? Number(form.applicationFee) : 0, feeCurrency: form.feeCurrency||"HKD", billingEntityId: form.billingEntityId||"", requiredDocs: form.requiredDocs||[], units: [] };
    setData(d => ({ ...d, programs: [...(d.programs || []), prg] }));
    setModal(null);
  };
  const openEditProgram = (prg) => { setSelected(prg); setForm({ name: prg.name, awardBodyId: prg.awardBodyId || "", framework: prg.framework || "SCQF", applicationFee: prg.applicationFee || "", feeCurrency: prg.feeCurrency || "HKD", billingEntityId: prg.billingEntityId || "", requiredDocs: prg.requiredDocs || [] }); setModal("editProgram"); };
  const saveEditProgram = () => {
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, name: form.name, awardBodyId: form.awardBodyId, framework: form.framework || "SCQF", applicationFee: form.applicationFee ? Number(form.applicationFee) : 0, feeCurrency: form.feeCurrency||"HKD", billingEntityId: form.billingEntityId||"", requiredDocs: form.requiredDocs||[] }
          : p
      ),
    }));
    setModal(null);
  };
  const duplicateProgram = (prg) => {
    const dup = { ...prg, id: genId("PRG"), name: prg.name + " (Copy)", units: (prg.units || []).map(u => ({ ...u, id: genId("UNT") })), programUnits: prg.programUnits ? prg.programUnits.map(pu => ({ ...pu })) : undefined, requiredDocs: [...(prg.requiredDocs || [])] };
    setData(d => ({ ...d, programs: [...(d.programs || []), dup] }));
    openEditProgram(dup);
  };
  const removeProgram = (id) => {
    const count = data.students?.filter(s => s.programId === id).length || 0;
    if (count > 0 && !confirm(`${count} student(s) enrolled in this program. Remove anyway?`)) return;
    setData(d => ({ ...d, programs: (d.programs || []).filter(p => p.id !== id) }));
  };

  // ── Unit CRUD ──
  const openManageUnits = (prg) => { setSelected(prg); const fw = (data.frameworks||[]).find(f=>f.name===(prg.framework||"SCQF")); const defLevel = fw?.defaultLevel||"7"; const defCredit = fw?.defaultCredit||"15"; setUnitForm({ name: "", role: "Core Unit", level: defLevel, credit: defCredit, libSearch: "", linkUnitId: "", linkRole: "Core Unit" }); setModal("units"); };
  const addUnit = () => {
    if (!unitForm.name.trim()) return;
    const unit = { id: genId("UNT"), name: unitForm.name.trim(), type: unitForm.type, level: unitForm.level||"7", credit: unitForm.credit||"15" };
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p => p.id === selected.id ? { ...p, units: [...(p.units || []), unit] } : p),
    }));
    // Refresh selected
    setSelected(prev => ({ ...prev, units: [...(prev.units || []), unit] }));
    setUnitForm({ name: "", type: "Core Unit", level: unitForm.level||"7", credit: unitForm.credit||"15" });
  };
  const removeUnit = (unitId) => {
    const hasResults = results.some(r => r.unitId === unitId && r.programId === selected.id);
    if (hasResults && !confirm("This unit has student results. Unlink anyway?")) return;
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: (p.programUnits || []).filter(pu => pu.unitId !== unitId) }
          : p
      ),
    }));
    setSelected(prev => ({ ...prev, programUnits: (prev.programUnits || []).filter(pu => pu.unitId !== unitId) }));
  };

  const addNewUnit = () => {
    if (!(unitForm.name || "").trim()) return;
    const unitId = genId("UNT");
    const newUnit = {
      id: unitId,
      name: unitForm.name.trim(),
    };
    const newLink = { unitId, role: unitForm.role || "Core Unit", level: unitForm.level || "", credit: unitForm.credit || "" };
    setData(d => ({
      ...d,
      units: [...(d.units || []), newUnit],
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: [...(p.programUnits || []), newLink] }
          : p
      ),
    }));
    setSelected(prev => ({ ...prev, programUnits: [...(prev.programUnits || []), newLink] }));
    setUnitForm(f => ({ ...f, name: "", level: f.level || "7", credit: f.credit || "15" }));
  };

  const linkUnit = (unitId, role) => {
    if ((selected.programUnits || []).some(pu => pu.unitId === unitId)) return;
    const fw = (data.frameworks||[]).find(f=>f.name===(selected.framework||"SCQF")); const defLevel = fw?.defaultLevel||"7";
    const defCredit = fw?.defaultCredit||"15";
    const newLink = { unitId, role: role || "Core Unit", level: defLevel, credit: defCredit };
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: [...(p.programUnits || []), newLink] }
          : p
      ),
    }));
    setSelected(prev => ({ ...prev, programUnits: [...(prev.programUnits || []), newLink] }));
  };

  const setUnitMoodleId = (unitId, moodleCourseId) => {
    setData(d => ({
      ...d,
      units: (d.units || []).map(u => u.id === unitId ? { ...u, moodleCourseId: moodleCourseId.trim() } : u),
    }));
  };

  const editUnit = (unitId, { name, level, credit, role }) => {
    // Update global unit library (name only — level/credit are per-program)
    setData(d => ({
      ...d,
      units: (d.units || []).map(u => u.id === unitId ? { ...u, name: name.trim() } : u),
      // Update role, level, credit in the programUnits link (program-specific)
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: (p.programUnits || []).map(pu => pu.unitId === unitId ? { ...pu, role, level, credit } : pu) }
          : p
      ),
    }));
    setSelected(prev => ({
      ...prev,
      programUnits: (prev.programUnits || []).map(pu => pu.unitId === unitId ? { ...pu, role, level, credit } : pu),
    }));
  };

  const editAllUnits = (level, credit) => {
    setData(d => ({
      ...d,
      programs: (d.programs || []).map(p =>
        p.id === selected.id
          ? { ...p, programUnits: (p.programUnits || []).map(pu => ({
              ...pu,
              ...(level ? { level } : {}),
              ...(credit ? { credit } : {}),
            }))}
          : p
      ),
    }));
    setSelected(prev => ({
      ...prev,
      programUnits: (prev.programUnits || []).map(pu => ({
        ...pu,
        ...(level ? { level } : {}),
        ...(credit ? { credit } : {}),
      })),
    }));
  };

  // ── Award Body CRUD ──
  const openAddAB = () => { setAbForm({ name: "", contact: "", email: "", logo: "" }); setModal("addAB"); };
  const openEditAB = (ab) => { setSelected(ab); setAbForm({ name: ab.name, contact: ab.contact||"", email: ab.email||"", status: ab.status||"Active", logo: ab.logo||"" }); setModal("editAB"); };
  const saveEditAB = () => {
    setData(d => ({ ...d, awardBodies: (d.awardBodies||[]).map(a => a.id===selected.id ? { ...a, name: abForm.name, contact: abForm.contact, email: abForm.email, status: abForm.status||"Active", logo: abForm.logo||"" } : a) }));
    setModal(null);
  };
  const saveAB = () => {
    const ab = { id: genId("AWB"), name: abForm.name, contact: abForm.contact, email: abForm.email, status: "Active", logo: abForm.logo||"" };
    setData(d => ({ ...d, awardBodies: [...(d.awardBodies || []), ab] }));
    setModal(null);
  };
  const removeAB = (id) => {
    const linked = programs.filter(p => p.awardBodyId === id).length;
    if (linked > 0 && !confirm(`${linked} program(s) linked to this award body. Remove anyway?`)) return;
    setData(d => ({ ...d, awardBodies: (d.awardBodies || []).filter(a => a.id !== id) }));
  };
  const moveAB = (id, dir) => {
    setData(d => {
      const arr = [...(d.awardBodies || [])];
      const idx = arr.findIndex(a => a.id === id);
      const swap = idx + dir;
      if (swap < 0 || swap >= arr.length) return d;
      [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
      return { ...d, awardBodies: arr };
    });
  };

  // ── Add Result ──
  const [resultForm, setResultForm] = useState({ studentId: "", programId: "", unitId: "", grade: "Pass", score: "", date: new Date().toISOString().slice(0, 10) });
  const resultProgram = getPrg(resultForm.programId);
  const openAddResult = () => { setStuSearch(""); setResultForm({ studentId: "", programId: myPrograms[0]?.id || "", unitId: "", grade: "Pass", score: "", date: new Date().toISOString().slice(0, 10) }); setModal("addResult"); };
  const saveResult = () => {
    setData(d => ({ ...d, results: [...(d.results || []), { ...resultForm, id: genId("RES") }] }));
    setModal(null);
  };
  const openEditResult = (r) => { setStuSearch(""); setResultForm({ studentId: r.studentId, programId: r.programId, unitId: r.unitId, grade: r.grade, score: r.score||"", date: r.date }); setSelected(r); setModal("editResult"); };
  const saveEditResult = () => {
    setData(d => ({ ...d, results: (d.results||[]).map(r => r.id===selected.id ? { ...r, ...resultForm } : r) }));
    setModal(null);
  };
  const removeResult = (id) => {
    if (!confirm("Delete this result?")) return;
    setData(d => ({ ...d, results: (d.results||[]).filter(r => r.id !== id) }));
  };

  // Results filtered
  const filteredResults = search ? myResults.filter(r => {
    const stu = data.students?.find(s => s.id === r.studentId);
    const prg = getPrg(r.programId);
    const unt = getUnit(r.programId, r.unitId);
    return `${stu?.firstName || ""} ${stu?.lastName || ""} ${prg?.name || ""} ${unt?.name || ""}`.toLowerCase().includes(search.toLowerCase());
  }) : myResults;

  return (
    <div>
      {!modal && (<>
      {!embedded&&(<div className="page-header"><h1>Programs</h1><p>Manage programs, award bodies, and units</p></div>)}

      {!showResults && <div className="toolbar" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {(isAwardBodyRole
            ? ["studentRecords"]
            : ["programs", "awardBodies", "frameworks", "feeSchemes", "studentRecords"]
          ).map(t => (
            <button key={t} className={`btn btn-sm ${tab === t ? "btn-primary" : "btn-ghost"}`} onClick={() => setTab(t)}>
              {t === "programs" ? "Programs & Units"
                : t === "awardBodies" ? "Award Bodies"
                : t === "frameworks" ? "Frameworks"
                : t === "feeSchemes" ? "Fee Schemes"
                : "📊 Student Records"}
            </button>
          ))}
        </div>
      </div>}

      {/* ── Programs & Units Tab ── */}
      {tab === "programs" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-blue"><div className="label">Programs</div><div className="value">{myPrograms.length}</div></div>
            <div className="stat-card stat-violet"><div className="label">Unit Library</div><div className="value">{(data.units||[]).length}</div></div>
            <div className="stat-card stat-emerald"><div className="label">Total Mappings</div><div className="value">{myPrograms.reduce((s,p)=>s+(p.programUnits||[]).length,0)}</div></div>
            <div className="stat-card stat-amber"><div className="label">Award Bodies</div><div className="value">{awardBodies.length}</div></div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            <div className="search-box" style={{minWidth:220}}><Icon name="search" size={16}/><input placeholder="Search programs..." value={progSearch} onChange={e=>setProgSearch(e.target.value)}/></div>
            <div style={{flex:1}}/>
            {user.role === "admin" && <button className="btn btn-primary" onClick={openAddProgram}><Icon name="plus" size={16} />Add Program</button>}
          </div>

          {myPrograms.filter(p => !progSearch || p.name.toLowerCase().includes(progSearch.toLowerCase()) || (getAB(p.awardBodyId)?.name||"").toLowerCase().includes(progSearch.toLowerCase())).map(prg => {
            const ab = getAB(prg.awardBodyId); const fw = prg.framework||"SCQF";
            const pUnits = getProgramUnits(prg);
            const coreUnits = pUnits.filter(u => u.role === "Core Unit");
            const electiveUnits = pUnits.filter(u => u.role !== "Core Unit");
            // count how many units are shared with other programs
            const sharedCount = pUnits.filter(u => (data.programs||[]).filter(p=>p.id!==prg.id&&(p.programUnits||[]).some(pu=>pu.unitId===u.id)).length>0).length;
            return (
              <div key={prg.id} className="card" style={{ marginBottom: 16 }}>
                <div className="card-header">
                  <div>
                    <h3>{prg.name}</h3>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      Award Body: <strong style={{ color: "var(--accent-violet)" }}>{ab?.name || "Not assigned"}</strong>
                      &bull; <span style={{color:"var(--accent-blue)",fontWeight:600}}>{fw}</span>
                      &bull; {pUnits.length} unit(s)
                      {sharedCount > 0 && <span style={{marginLeft:6,color:"var(--accent-amber)",fontSize:11}}>({sharedCount} shared)</span>}
                      {(() => { const be = (data.billingEntities||[]).find(b=>b.id===prg.billingEntityId); return be ? <span style={{marginLeft:8,padding:"1px 7px",background:"rgba(16,185,129,0.1)",color:"var(--accent-emerald)",borderRadius:10,fontSize:11,fontWeight:600}}>🏦 {be.currency} · {be.gateway}</span> : null; })()}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn-sm btn-ghost" onClick={() => openManageUnits(prg)}><Icon name="edit" size={14} />Manage Units</button>
                    {user.role === "admin" && <button className="btn btn-sm btn-ghost" onClick={() => openEditProgram(prg)}><Icon name="edit" size={14} />Edit</button>}
                    {user.role === "admin" && <button className="btn btn-sm btn-ghost" onClick={() => duplicateProgram(prg)} title="Duplicate program"><Icon name="plus" size={14} />Duplicate</button>}
                    {user.role === "admin" && <button className="btn-icon" onClick={() => removeProgram(prg.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button>}
                  </div>
                </div>
                {pUnits.length > 0 && (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Unit Name</th><th>Role</th><th>Level ({fw})</th><th>Credit ({fw})</th><th>Used in</th><th>Results</th></tr></thead>
                      <tbody>
                        {pUnits.map(u => {
                          const usedInOthers = (data.programs||[]).filter(p=>p.id!==prg.id&&(p.programUnits||[]).some(pu=>pu.unitId===u.id));
                          return (<tr key={u.id}>
                            <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>{u.name}</td>
                            <td><Badge type={u.role==="Core Unit"?"active":"partial"}>{u.role}</Badge></td>
                            <td style={{textAlign:"center",fontSize:12}}>{u.level||"—"}</td>
                            <td style={{textAlign:"center",fontSize:12}}>{u.credit||"—"}</td>
                            <td style={{fontSize:11,color:usedInOthers.length>0?"var(--accent-amber)":"var(--text-muted)"}}>{usedInOthers.length>0?usedInOthers.map(p=>p.name).join(", "):"—"}</td>
                            <td>{results.filter(r => r.unitId === u.id && r.programId === prg.id).length}</td>
                          </tr>);
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {pUnits.length === 0 && <div className="empty-state">No units yet — click "Manage Units" to add</div>}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Award Bodies Tab ── */}
      {tab === "awardBodies" && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            {user.role === "admin" && <button className="btn btn-primary" onClick={openAddAB}><Icon name="plus" size={16} />Add Award Body</button>}
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Logo</th><th>ID</th><th>Name</th><th>Contact</th><th>Programs</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {awardBodies.length === 0 ? <tr><td colSpan={8} className="empty-state">No award bodies</td></tr> :
                  awardBodies.map((a, idx) => (
                    <tr key={a.id}>
                      <td style={{whiteSpace:"nowrap"}}>
                        {user.role === "admin" && <div style={{display:"flex",flexDirection:"column",gap:2}}>
                          <button className="btn-icon" onClick={() => moveAB(a.id, -1)} disabled={idx===0} style={{opacity:idx===0?0.3:1,padding:"1px 4px",fontSize:10}} title="Move up">▲</button>
                          <button className="btn-icon" onClick={() => moveAB(a.id, 1)} disabled={idx===awardBodies.length-1} style={{opacity:idx===awardBodies.length-1?0.3:1,padding:"1px 4px",fontSize:10}} title="Move down">▼</button>
                        </div>}
                      </td>
                      <td>
                        {a.logo ? <img src={a.logo} alt={a.name} style={{width:40,height:40,objectFit:"contain",borderRadius:6,border:"1px solid #E2E8F0",background:"#fff",padding:2}} /> : <div style={{width:40,height:40,borderRadius:6,background:"#F1F5F9",display:"flex",alignItems:"center",justifyContent:"center",color:"#CBD5E1",fontSize:10}}>No logo</div>}
                      </td>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>{a.id}</td>
                      <td style={{ color: "var(--text-primary)" }}>{a.name}</td>
                      <td>{a.contact} ({a.email})</td>
                      <td>{programs.filter(p => p.awardBodyId === a.id).map(p => p.name).join(", ") || "—"}</td>
                      <td><Badge type={a.status?.toLowerCase() || "active"}>{a.status || "Active"}</Badge></td>
                      <td style={{display:"flex",gap:6,alignItems:"center"}}>{user.role === "admin" && <><button className="btn btn-sm btn-ghost" onClick={() => openEditAB(a)}><Icon name="edit" size={13}/>Edit</button><button className="btn-icon" onClick={() => removeAB(a.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button></>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Fee Schemes Tab */}
      {tab === "feeSchemes" && (() => {
        const templates = data.feeSchemeTemplates || [];
        const [fsTpl, setFsTpl] = useState(null);
        const saveTpl = () => {
          if (!fsTpl.name?.trim()) { alert("Name is required"); return; }
          const insts = (fsTpl.installments||[]).filter(i=>Number(i.amount)>0);
          if (insts.length === 0) { alert("Add at least one installment"); return; }
          const tpl = { ...fsTpl, installments: insts, id: fsTpl.id || genId("FST") };
          setData(d => {
            const existing = d.feeSchemeTemplates || [];
            const idx = existing.findIndex(t=>t.id===tpl.id);
            return { ...d, feeSchemeTemplates: idx >= 0 ? existing.map(t=>t.id===tpl.id?tpl:t) : [...existing, tpl] };
          });
          setFsTpl(null);
        };
        const deleteTpl = (id) => { if (confirm("Delete this fee scheme template?")) setData(d=>({...d,feeSchemeTemplates:(d.feeSchemeTemplates||[]).filter(t=>t.id!==id)})); };
        return (
          <div>
            {!fsTpl ? (<>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
                <div style={{fontSize:13,color:"var(--text-muted)"}}>Create fee scheme templates that staff can apply when adding students.</div>
                <button className="btn btn-primary" onClick={()=>setFsTpl({name:"",applicationFee:"",installments:[{amount:"",note:""}]})}><Icon name="plus" size={16}/>Add Template</button>
              </div>
              {templates.length === 0 ? (
                <div style={{background:"var(--bg-card)",border:"1px solid var(--border)",borderRadius:12,padding:"48px 32px",textAlign:"center"}}>
                  <div style={{fontSize:14,color:"var(--text-muted)"}}>No fee scheme templates yet</div>
                </div>
              ) : (
                <div className="card"><div className="table-wrap"><table>
                  <thead><tr><th>Template Name</th><th>App Fee</th><th>Installments</th><th>Total</th><th>Actions</th></tr></thead>
                  <tbody>
                    {templates.map(t => {
                      const total = Number(t.applicationFee||0) + (t.installments||[]).reduce((s,i)=>s+Number(i.amount||0),0);
                      return (<tr key={t.id}><td style={{fontWeight:600}}>{t.name}</td><td>{Number(t.applicationFee||0)>0?Number(t.applicationFee).toLocaleString():"\u2014"}</td><td>{(t.installments||[]).length} installment{(t.installments||[]).length!==1?"s":""}</td><td style={{fontWeight:600}}>{total.toLocaleString()}</td><td style={{display:"flex",gap:4}}><button className="btn btn-sm btn-ghost" onClick={()=>setFsTpl({...t,installments:[...(t.installments||[])]})}><Icon name="edit" size={13}/>Edit</button><button className="btn-icon" onClick={()=>deleteTpl(t.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={13}/></button></td></tr>);
                    })}
                  </tbody>
                </table></div></div>
              )}
            </>) : (
              <div className="card" style={{maxWidth:500}}>
                <div className="card-header"><h3>{fsTpl.id ? "Edit" : "New"} Fee Scheme Template</h3></div>
                <div className="card-body">
                  <div className="form-group"><label>Template Name</label><input value={fsTpl.name} onChange={e=>setFsTpl(f=>({...f,name:e.target.value}))} placeholder="e.g. MBA Full-time 3 installments"/></div>
                  <div className="form-group"><label>Application Fee</label><input type="number" value={fsTpl.applicationFee||""} onChange={e=>setFsTpl(f=>({...f,applicationFee:e.target.value}))} placeholder="0"/></div>
                  <div style={{marginBottom:12}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                      <label style={{fontSize:13,fontWeight:600}}>Installments</label>
                      <button className="btn btn-sm btn-ghost" onClick={()=>setFsTpl(f=>({...f,installments:[...(f.installments||[]),{amount:"",note:""}]}))}><Icon name="plus" size={11}/>Add</button>
                    </div>
                    {(fsTpl.installments||[]).map((inst,j)=>(<div key={j} style={{display:"flex",gap:8,marginBottom:6,alignItems:"center"}}><span style={{fontSize:11,color:"var(--text-muted)",minWidth:18}}>{j+1}.</span><input type="number" placeholder="Amount" value={inst.amount||""} onChange={e=>{const ins=[...(fsTpl.installments||[])];ins[j]={...ins[j],amount:e.target.value};setFsTpl(f=>({...f,installments:ins}));}} style={{flex:1,padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13}}/><input placeholder="Note (optional)" value={inst.note||""} onChange={e=>{const ins=[...(fsTpl.installments||[])];ins[j]={...ins[j],note:e.target.value};setFsTpl(f=>({...f,installments:ins}));}} style={{flex:1,padding:"7px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13}}/>{(fsTpl.installments||[]).length>1 && <button className="btn-icon" onClick={()=>setFsTpl(f=>({...f,installments:f.installments.filter((_,k)=>k!==j)}))} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={13}/></button>}</div>))}
                    <div style={{fontSize:12,color:"var(--text-muted)",marginTop:4}}>Total: {(Number(fsTpl.applicationFee||0)+(fsTpl.installments||[]).reduce((s,i)=>s+Number(i.amount||0),0)).toLocaleString()}</div>
                  </div>
                </div>
                <div style={{display:"flex",gap:8,justifyContent:"flex-end",padding:"12px 16px",borderTop:"1px solid var(--border)"}}><button className="btn btn-ghost" onClick={()=>setFsTpl(null)}>Cancel</button><button className="btn btn-primary" onClick={saveTpl}>Save Template</button></div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ── Frameworks Tab ── */}
      {tab === "frameworks" && (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            {user.role === "admin" && <button className="btn btn-primary" onClick={openAddFW}><Icon name="plus" size={16} />Add Framework</button>}
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Name</th><th>Full Name</th><th>Default Level</th><th>Default Credit</th><th>Programs</th><th>Actions</th></tr></thead>
                <tbody>
                  {frameworks.length === 0 ? <tr><td colSpan={7} className="empty-state">No frameworks — add one above</td></tr> :
                  frameworks.map(fw => (
                    <tr key={fw.id}>
                      <td style={{ fontWeight: 600, color: "var(--text-primary)" }}>{fw.id}</td>
                      <td style={{ fontWeight: 600, color: "var(--accent-blue)" }}>{fw.name}</td>
                      <td style={{ color: "var(--text-secondary)", fontSize: 13 }}>{fw.fullName || "—"}</td>
                      <td><span style={{ background: "var(--accent-blue-soft)", color: "var(--accent-blue)", borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>Lv. {fw.defaultLevel || "—"}</span></td>
                      <td><span style={{ background: "var(--accent-emerald-soft)", color: "var(--accent-emerald)", borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>{fw.defaultCredit || "—"} cr</span></td>
                      <td style={{ color: "var(--text-secondary)" }}>{programs.filter(p => p.framework === fw.name).length}</td>
                      <td style={{ display: "flex", gap: 6 }}>
                        {user.role === "admin" && <>
                          <button className="btn btn-sm btn-ghost" onClick={() => openEditFW(fw)}><Icon name="edit" size={13}/>Edit</button>
                          <button className="btn-icon" onClick={() => removeFW(fw.id)} style={{ color: "var(--accent-rose)" }}><Icon name="trash" size={14} /></button>
                        </>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Student Records Tab (Award Body Portal) ── */}
      {tab === "studentRecords" && (
        <AwardBodyPortal data={data} user={user} effectiveUser={effectiveUser} />
      )}

      {/* ── Student Results Tab ── */}
      {tab === "results" && (
        <div>
          <div className="stat-grid">
            <div className="stat-card stat-amber"><div className="label">Total Results</div><div className="value">{myResults.length}</div></div>
            <div className="stat-card stat-emerald"><div className="label">Distinctions</div><div className="value">{myResults.filter(r => r.grade === "Distinction").length}</div></div>
            <div className="stat-card stat-blue"><div className="label">Merits</div><div className="value">{myResults.filter(r => r.grade === "Merit").length}</div></div>
            <div className="stat-card stat-violet"><div className="label">Students</div><div className="value">{new Set(myResults.map(r => r.studentId)).size}</div></div>
          </div>
          <div className="toolbar">
            <div className="search-box"><Icon name="search" size={16} /><input placeholder="Search results..." value={search} onChange={e => setSearch(e.target.value)} /></div>
            <div style={{ flex: 1 }} />
            <button className="btn btn-primary" onClick={openAddResult}><Icon name="plus" size={16} />Add Result</button>
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Program</th><th>Unit</th><th>Type</th><th>Score</th><th>Grade</th><th>Date</th><th>Actions</th></tr></thead>
                <tbody>
                  {filteredResults.length === 0 ? <tr><td colSpan={7} className="empty-state">No results found</td></tr> :
                  filteredResults.map(r => {
                    const stu = data.students?.find(s => s.id === r.studentId);
                    const prg = getPrg(r.programId);
                    const unt = getUnit(r.programId, r.unitId);
                    return (
                      <tr key={r.id}>
                        <td style={{ color: "var(--text-primary)" }}>{stu ? `${stu.firstName} ${stu.lastName}` : r.studentId}</td>
                        <td>{prg?.name || "—"}</td>
                        <td>{unt?.name || "—"}</td>
                        <td style={{ fontSize: 11 }}><Badge type={unt?.type === "Core Unit" ? "active" : "partial"}>{unt?.type || "—"}</Badge></td>
                        <td style={{fontWeight:600}}>{r.score ? `${r.score}%` : "—"}</td>
                        <td><Badge type={r.grade.toLowerCase()}>{r.grade}</Badge></td>
                        <td>{r.date}</td>
                        <td style={{display:"flex",gap:4}}><button className="btn btn-sm btn-ghost" style={{fontSize:11}} onClick={()=>openEditResult(r)}><Icon name="edit" size={12}/>Edit</button><button className="btn-icon" onClick={()=>removeResult(r.id)} style={{color:"var(--accent-rose)"}}><Icon name="trash" size={12}/></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      </>)}
      {/* ── Modals ── */}
      {modal === "addProgram" && (
        <PagePanel title="Add Program" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveProgram} disabled={!form.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Program Name</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Business Management" /></div>
            <div className="form-group full"><label>Award Body</label><select value={form.awardBodyId} onChange={e => setForm(f => ({ ...f, awardBodyId: e.target.value }))}><option value="">Select...</option>{awardBodies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="form-group full"><label>Qualification Framework</label><select value={form.framework||"SCQF"} onChange={e => setForm(f => ({ ...f, framework: e.target.value }))}>{frameworks.map(fw => <option key={fw.id} value={fw.name}>{fw.name}{fw.fullName ? " — " + fw.fullName : ""}</option>)}</select></div>
            <div className="form-group full"><label>Billing Entity <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>legal entity that collects fees for this program</span></label>
              <select value={form.billingEntityId||""} onChange={e=>setForm(f=>({...f,billingEntityId:e.target.value}))}>
                <option value="">— Not assigned —</option>
                {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency} · {be.gateway})</option>)}
              </select>
            </div>
            <div className="form-group"><label>Application Fee <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>students pay when applying online</span></label>
              <div style={{display:"flex",gap:8}}>
                <select value={form.feeCurrency||"HKD"} onChange={e=>setForm(f=>({...f,feeCurrency:e.target.value}))} style={{width:90,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="HKD">HKD</option>
                  <option value="THB">THB</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="MYR">MYR</option>
                </select>
                <input type="number" value={form.applicationFee||""} onChange={e=>setForm(f=>({...f,applicationFee:e.target.value}))} placeholder="e.g. 800 (0 = no fee)" style={{flex:1}}/>
              </div>
            </div>
            <div className="form-group full" style={{marginTop:8}}>
              <label style={{fontWeight:700,marginBottom:8,display:"block"}}>Required Documents for Application</label>
              <div style={{fontSize:12,color:"var(--text-secondary)",marginBottom:12}}>Select the documents applicants must submit. These will appear on the Application Form.</div>
              {PREDEFINED_DOCS.map(group => (
                <div key={group.group} style={{marginBottom:14}}>
                  <div style={{fontWeight:600,fontSize:12,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:6,paddingBottom:4,borderBottom:"1px solid var(--border)"}}>{group.group}</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {group.items.map(doc => {
                      const checked = (form.requiredDocs||[]).some(d => d.id === doc.id);
                      const toggle = () => {
                        const cur = form.requiredDocs || [];
                        if (checked) setForm(f=>({...f, requiredDocs: cur.filter(d=>d.id!==doc.id)}));
                        else setForm(f=>({...f, requiredDocs: [...cur, {...doc, required:true}]}));
                      };
                      return (
                        <label key={doc.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 10px",borderRadius:8,cursor:"pointer",background:checked?"var(--bg-highlight, #EFF6FF)":"var(--bg-card)",border:`1.5px solid ${checked?"var(--accent-blue, #3B82F6)":"var(--border)"}`,transition:"all 0.15s"}}>
                          <input type="checkbox" checked={checked} onChange={toggle} style={{accentColor:"var(--accent-blue, #3B82F6)",width:16,height:16,cursor:"pointer",flexShrink:0}} />
                          <div>
                            <div style={{fontSize:13,fontWeight:checked?600:400,color:"var(--text-primary)"}}>{doc.label}</div>
                            {doc.hint && <div style={{fontSize:11,color:"var(--text-secondary)",marginTop:1}}>{doc.hint}</div>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
              {(form.requiredDocs||[]).length > 0 && (
                <div style={{marginTop:8,padding:"8px 12px",background:"var(--bg-highlight, #F0FDF4)",border:"1px solid var(--accent-green, #A7F3D0)",borderRadius:8,fontSize:12,color:"var(--text-secondary)"}}>
                  ✓ {(form.requiredDocs||[]).length} document(s) selected
                </div>
              )}
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "editProgram" && selected && (
        <PagePanel title="Edit Program" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditProgram} disabled={!form.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Program Name</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Business Management" /></div>
            <div className="form-group full"><label>Award Body</label><select value={form.awardBodyId} onChange={e => setForm(f => ({ ...f, awardBodyId: e.target.value }))}><option value="">Select...</option>{awardBodies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="form-group full"><label>Qualification Framework</label><select value={form.framework||"SCQF"} onChange={e => setForm(f => ({ ...f, framework: e.target.value }))}>{frameworks.map(fw => <option key={fw.id} value={fw.name}>{fw.name}{fw.fullName ? " — " + fw.fullName : ""}</option>)}</select></div>
            <div className="form-group full"><label>Billing Entity <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>legal entity that collects fees for this program</span></label>
              <select value={form.billingEntityId||""} onChange={e=>setForm(f=>({...f,billingEntityId:e.target.value}))}>
                <option value="">— Not assigned —</option>
                {(data.billingEntities||[]).filter(be=>be.active).map(be=><option key={be.id} value={be.id}>{be.name} ({be.currency} · {be.gateway})</option>)}
              </select>
            </div>
            <div className="form-group"><label>Application Fee <span style={{fontSize:11,color:"var(--text-muted)",fontWeight:400}}>students pay when applying online</span></label>
              <div style={{display:"flex",gap:8}}>
                <select value={form.feeCurrency||"HKD"} onChange={e=>setForm(f=>({...f,feeCurrency:e.target.value}))} style={{width:90,padding:"8px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontSize:13,color:"var(--text-primary)"}}>
                  <option value="HKD">HKD</option>
                  <option value="THB">THB</option>
                  <option value="USD">USD</option>
                  <option value="GBP">GBP</option>
                  <option value="MYR">MYR</option>
                </select>
                <input type="number" value={form.applicationFee||""} onChange={e=>setForm(f=>({...f,applicationFee:e.target.value}))} placeholder="e.g. 800 (0 = no fee)" style={{flex:1}}/>
              </div>
            </div>
            <div className="form-group full" style={{marginTop:8}}>
              <label style={{fontWeight:700,marginBottom:8,display:"block"}}>Required Documents for Application</label>
              <div style={{fontSize:12,color:"var(--text-secondary)",marginBottom:12}}>Select the documents applicants must submit. These will appear on the Application Form.</div>
              {PREDEFINED_DOCS.map(group => (
                <div key={group.group} style={{marginBottom:14}}>
                  <div style={{fontWeight:600,fontSize:12,color:"var(--text-secondary)",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:6,paddingBottom:4,borderBottom:"1px solid var(--border)"}}>{group.group}</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {group.items.map(doc => {
                      const checked = (form.requiredDocs||[]).some(d => d.id === doc.id);
                      const toggle = () => {
                        const cur = form.requiredDocs || [];
                        if (checked) setForm(f=>({...f, requiredDocs: cur.filter(d=>d.id!==doc.id)}));
                        else setForm(f=>({...f, requiredDocs: [...cur, {...doc, required:true}]}));
                      };
                      return (
                        <label key={doc.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 10px",borderRadius:8,cursor:"pointer",background:checked?"var(--bg-highlight, #EFF6FF)":"var(--bg-card)",border:`1.5px solid ${checked?"var(--accent-blue, #3B82F6)":"var(--border)"}`,transition:"all 0.15s"}}>
                          <input type="checkbox" checked={checked} onChange={toggle} style={{accentColor:"var(--accent-blue, #3B82F6)",width:16,height:16,cursor:"pointer",flexShrink:0}} />
                          <div>
                            <div style={{fontSize:13,fontWeight:checked?600:400,color:"var(--text-primary)"}}>{doc.label}</div>
                            {doc.hint && <div style={{fontSize:11,color:"var(--text-secondary)",marginTop:1}}>{doc.hint}</div>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
              {(form.requiredDocs||[]).length > 0 && (
                <div style={{marginTop:8,padding:"8px 12px",background:"var(--bg-highlight, #F0FDF4)",border:"1px solid var(--accent-green, #A7F3D0)",borderRadius:8,fontSize:12,color:"var(--text-secondary)"}}>
                  ✓ {(form.requiredDocs||[]).length} document(s) selected
                </div>
              )}
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "addAB" && (
        <PagePanel title="Add Award Body" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveAB} disabled={!abForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Name</label><input value={abForm.name} onChange={e => setAbForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Pearson (Edexcel)" /></div>
            <div className="form-group"><label>Contact</label><input value={abForm.contact} onChange={e => setAbForm(f => ({ ...f, contact: e.target.value }))} /></div>
            <div className="form-group"><label>Email</label><input value={abForm.email} onChange={e => setAbForm(f => ({ ...f, email: e.target.value }))} /></div>
            <div className="form-group full"><label>Logo (optional)</label>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                {abForm.logo && <img src={abForm.logo} alt="preview" style={{width:56,height:56,objectFit:"contain",borderRadius:8,border:"1px solid #E2E8F0",background:"#fff",padding:4}}/>}
                <div>
                  <input type="file" accept="image/*" style={{display:"none"}} id="ab-logo-add" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setAbForm(fm=>({...fm,logo:ev.target.result}));r.readAsDataURL(f);}}/>
                  <label htmlFor="ab-logo-add" className="btn btn-ghost" style={{cursor:"pointer",fontSize:13}}>📁 Upload Logo</label>
                  {abForm.logo && <button type="button" className="btn btn-ghost" style={{marginLeft:6,fontSize:12}} onClick={()=>openDataUrlInNewTab(abForm.logo, `${abForm.name||"award-body"}-logo.png`)}>👁 View</button>}
                  {abForm.logo && <button type="button" className="btn btn-ghost" style={{marginLeft:6,fontSize:12,color:"var(--accent-blue)"}} onClick={()=>downloadDataUrl(abForm.logo, `${abForm.name||"award-body"}-logo.png`)}>↓ Download</button>}
                  {abForm.logo && <button type="button" className="btn btn-ghost" style={{marginLeft:6,fontSize:12,color:"var(--accent-rose)"}} onClick={()=>setAbForm(f=>({...f,logo:""}))}>Remove</button>}
                  <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>PNG, JPG — shown on Application Form</div>
                </div>
              </div>
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "editAB" && selected && (
        <PagePanel title="Edit Award Body" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditAB} disabled={!abForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group full"><label>Name</label><input value={abForm.name} onChange={e => setAbForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Pearson (Edexcel)" /></div>
            <div className="form-group"><label>Contact</label><input value={abForm.contact} onChange={e => setAbForm(f => ({ ...f, contact: e.target.value }))} /></div>
            <div className="form-group"><label>Email</label><input value={abForm.email} onChange={e => setAbForm(f => ({ ...f, email: e.target.value }))} /></div>
            <div className="form-group"><label>Status</label><select value={abForm.status||"Active"} onChange={e => setAbForm(f => ({ ...f, status: e.target.value }))}><option>Active</option><option>Inactive</option></select></div>
            <div className="form-group full"><label>Logo (optional)</label>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                {abForm.logo && <img src={abForm.logo} alt="preview" style={{width:56,height:56,objectFit:"contain",borderRadius:8,border:"1px solid #E2E8F0",background:"#fff",padding:4}}/>}
                <div>
                  <input type="file" accept="image/*" style={{display:"none"}} id="ab-logo-edit" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setAbForm(fm=>({...fm,logo:ev.target.result}));r.readAsDataURL(f);}}/>
                  <label htmlFor="ab-logo-edit" className="btn btn-ghost" style={{cursor:"pointer",fontSize:13}}>📁 Upload Logo</label>
                  {abForm.logo && <button type="button" className="btn btn-ghost" style={{marginLeft:6,fontSize:12}} onClick={()=>openDataUrlInNewTab(abForm.logo, `${abForm.name||"award-body"}-logo.png`)}>👁 View</button>}
                  {abForm.logo && <button type="button" className="btn btn-ghost" style={{marginLeft:6,fontSize:12,color:"var(--accent-blue)"}} onClick={()=>downloadDataUrl(abForm.logo, `${abForm.name||"award-body"}-logo.png`)}>↓ Download</button>}
                  {abForm.logo && <button type="button" className="btn btn-ghost" style={{marginLeft:6,fontSize:12,color:"var(--accent-rose)"}} onClick={()=>setAbForm(f=>({...f,logo:""}))}>Remove</button>}
                  <div style={{fontSize:11,color:"#94A3B8",marginTop:4}}>PNG, JPG — shown on Application Form</div>
                </div>
              </div>
            </div>
          </div>
        </PagePanel>
      )}

      {modal === "addFW" && (
        <PagePanel title="Add Framework" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveFW} disabled={!fwForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Short Name *</label><input value={fwForm.name} onChange={e => setFwForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. RQF" /></div>
            <div className="form-group"><label>Full Name</label><input value={fwForm.fullName} onChange={e => setFwForm(f => ({ ...f, fullName: e.target.value }))} placeholder="e.g. Regulated Qualifications Framework" /></div>
            <div className="form-group"><label>Default Level</label><input value={fwForm.defaultLevel} onChange={e => setFwForm(f => ({ ...f, defaultLevel: e.target.value }))} placeholder="e.g. 7" /></div>
            <div className="form-group"><label>Default Credit</label><input value={fwForm.defaultCredit} onChange={e => setFwForm(f => ({ ...f, defaultCredit: e.target.value }))} placeholder="e.g. 15" /></div>
          </div>
        </PagePanel>
      )}

      {modal === "editFW" && selected && (
        <PagePanel title="Edit Framework" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditFW} disabled={!fwForm.name.trim()}>Save</button></>}>
          <div className="form-grid">
            <div className="form-group"><label>Short Name *</label><input value={fwForm.name} onChange={e => setFwForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. RQF" /></div>
            <div className="form-group"><label>Full Name</label><input value={fwForm.fullName} onChange={e => setFwForm(f => ({ ...f, fullName: e.target.value }))} placeholder="e.g. Regulated Qualifications Framework" /></div>
            <div className="form-group"><label>Default Level</label><input value={fwForm.defaultLevel} onChange={e => setFwForm(f => ({ ...f, defaultLevel: e.target.value }))} placeholder="e.g. 7" /></div>
            <div className="form-group"><label>Default Credit</label><input value={fwForm.defaultCredit} onChange={e => setFwForm(f => ({ ...f, defaultCredit: e.target.value }))} placeholder="e.g. 15" /></div>
          </div>
        </PagePanel>
      )}

      {modal === "units" && selected && (
        <ManageUnitsModal
          selected={selected}
          unitForm={unitForm}
          setUnitForm={setUnitForm}
          data={data}
          results={results}
          getProgramUnits={getProgramUnits}
          getAB={getAB}
          addNewUnit={addNewUnit}
          linkUnit={linkUnit}
          removeUnit={removeUnit}
          editUnit={editUnit}
          editAllUnits={editAllUnits}
          setUnitMoodleId={setUnitMoodleId}
          UNIT_TYPES={UNIT_TYPES}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "editResult" && selected && (
        <PagePanel title="Edit Result" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveEditResult} disabled={!resultForm.unitId}>Save</button></>}>
          <div className="form-grid">
            {(()=>{ const filteredStus = (data.students||[]).filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(stuSearch.toLowerCase())); return (<div className="form-group full"><label>Student</label><div style={{display:"flex",gap:8,marginBottom:6}}><div className="search-box" style={{flex:1}}><Icon name="search" size={14}/><input placeholder="Search name or ID..." value={stuSearch} onChange={e=>setStuSearch(e.target.value)} style={{fontSize:13}}/></div></div><select value={resultForm.studentId} onChange={e => setResultForm(f => ({ ...f, studentId: e.target.value }))}><option value="">— select student —</option>{filteredStus.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.id})</option>)}</select></div>); })()}
            <div className="form-group"><label>Program</label><select value={resultForm.programId} onChange={e => setResultForm(f => ({ ...f, programId: e.target.value, unitId: "" }))}><option value="">Select...</option>{myPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="form-group"><label>Unit</label><select value={resultForm.unitId} onChange={e => setResultForm(f => ({ ...f, unitId: e.target.value }))}><option value="">Select unit...</option>{(getProgramUnits(getPrg(resultForm.programId))||[]).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}</select></div>
            <div className="form-group"><label>Score (%)</label><input type="number" min="0" max="100" value={resultForm.score||""} onChange={e => setResultForm(f => ({ ...f, score: e.target.value }))} placeholder="e.g. 78" /></div>
            <div className="form-group"><label>Grade</label><select value={resultForm.grade} onChange={e => setResultForm(f => ({ ...f, grade: e.target.value }))}><option>Distinction</option><option>Merit</option><option>Pass</option><option>Fail</option></select></div>
            <div className="form-group full"><label>Date</label><input type="date" value={resultForm.date} onChange={e => setResultForm(f => ({ ...f, date: e.target.value }))} /></div>
          </div>
        </PagePanel>
      )}

      {modal === "addResult" && (
        <PagePanel title="Add Result" onClose={() => setModal(null)} footer={<><button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={saveResult} disabled={!resultForm.studentId || !resultForm.programId || !resultForm.unitId}>Save</button></>}>
          <div className="form-grid">
            {(()=>{ const filteredStus = (data.students||[]).filter(s => `${s.firstName} ${s.lastName} ${s.id}`.toLowerCase().includes(stuSearch.toLowerCase())); return (<div className="form-group full"><label>Student</label><div style={{display:"flex",gap:8,marginBottom:6}}><div className="search-box" style={{flex:1}}><Icon name="search" size={14}/><input placeholder="Search name or ID..." value={stuSearch} onChange={e=>setStuSearch(e.target.value)} style={{fontSize:13}}/></div></div><select value={resultForm.studentId} onChange={e => setResultForm(f => ({ ...f, studentId: e.target.value }))}><option value="">— select student —</option>{filteredStus.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.id})</option>)}</select>{stuSearch && filteredStus.length === 0 && <div style={{fontSize:12,color:"var(--accent-rose)",marginTop:4}}>No students match</div>}</div>); })()}
            <div className="form-group"><label>Program</label><select value={resultForm.programId} onChange={e => setResultForm(f => ({ ...f, programId: e.target.value, unitId: "" }))}><option value="">Select...</option>{myPrograms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="form-group"><label>Unit</label><select value={resultForm.unitId} onChange={e => setResultForm(f => ({ ...f, unitId: e.target.value }))}><option value="">Select unit...</option>{(getProgramUnits(resultProgram)||[]).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}</select></div>
            <div className="form-group"><label>Score (%)</label><input type="number" min="0" max="100" value={resultForm.score||""} onChange={e => setResultForm(f => ({ ...f, score: e.target.value }))} placeholder="e.g. 78" /></div>
            <div className="form-group"><label>Grade</label><select value={resultForm.grade} onChange={e => setResultForm(f => ({ ...f, grade: e.target.value }))}><option>Distinction</option><option>Merit</option><option>Pass</option><option>Fail</option></select></div>
            <div className="form-group full"><label>Date</label><input type="date" value={resultForm.date} onChange={e => setResultForm(f => ({ ...f, date: e.target.value }))} /></div>
          </div>
        </PagePanel>
      )}
    </div>
  );
}
