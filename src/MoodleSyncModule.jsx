// MoodleSyncModule.jsx — Moodle integration & grade sync
// Extracted from App.jsx
import { useState } from "react";
import { genId, findStudentByEmail } from "./utils.js";
import { Badge } from "./components.jsx";

export default function MoodleSyncModule({ data, setData, embedded }) {
  const [moodleUrl, setMoodleUrl] = useState(localStorage.getItem("moodleUrl")||"");
  const [moodleToken, setMoodleToken] = useState(localStorage.getItem("moodleToken")||"");
  const [configSaved, setConfigSaved] = useState(!!(localStorage.getItem("moodleUrl")&&localStorage.getItem("moodleToken")));
  const [pulling, setPulling] = useState(false);
  const [pullResults, setPullResults] = useState(null); // { unitId, unitName, rows:[{studentId,studentName,email,moodleScore,currentScore,match}] }
  const [selectedUnit, setSelectedUnit] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [editedScores, setEditedScores] = useState({}); // index → overridden score
  const [unitSearch, setUnitSearch] = useState("");
  const [unitDropdownOpen, setUnitDropdownOpen] = useState(false);
  const [pullMode, setPullMode] = useState("search"); // "search" | "courseId"
  const [manualCourseId, setManualCourseId] = useState("");
  const [manualUnitIds, setManualUnitIds] = useState(new Set()); // multi-select
  const [manualUnitSearch, setManualUnitSearch] = useState("");
  // --- Import Students from Moodle ---
  const [importCourseId, setImportCourseId] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importPreview, setImportPreview] = useState(null); // [{moodleId,fullname,firstname,lastname,email,alreadyInIMS,selected}]
  const [importError, setImportError] = useState("");
  const [importDone, setImportDone] = useState(false);
  // --- Import School Emails via CSV ---
  const [csvError, setCsvError] = useState("");
  const [csvPreview, setCsvPreview] = useState(null); // [{studentId,name,currentEmail,newEmail,found}]
  const [csvDone, setCsvDone] = useState(false);

  const linkedUnits = (data.units||[]).filter(u => u.moodleCourseId);

  const saveConfig = () => {
    if (!moodleUrl.trim()||!moodleToken.trim()) { setError("Please enter both Moodle URL and token."); return; }
    localStorage.setItem("moodleUrl", moodleUrl.trim().replace(/\/+$/,""));
    localStorage.setItem("moodleToken", moodleToken.trim());
    setConfigSaved(true);
    setError("");
  };

  const callMoodle = async (wsfunction, params={}) => {
    const base = localStorage.getItem("moodleUrl");
    const token = localStorage.getItem("moodleToken");
    const url = `${base}/webservice/rest/server.php`;
    const body = new URLSearchParams({ wstoken: token, moodlewsrestformat: "json", wsfunction, ...params });
    const res = await fetch(url, { method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"}, body });
    const json = await res.json();
    if (json.exception) throw new Error(json.message || json.exception);
    return json;
  };

  const pullGrades = async () => {
    let unit, moodleCourseIdToUse;
    if (pullMode === "courseId") {
      if (!manualCourseId.trim()) { setError("Please enter a Moodle Course ID."); return; }
      if (manualUnitIds.size === 0) { setError("Please select at least one IMS unit to save grades to."); return; }
      // Use first selected unit just for name/display; all unitIds saved in pullResults
      const firstUnitId = [...manualUnitIds][0];
      unit = (data.units||[]).find(u=>u.id===firstUnitId);
      if (!unit) { setError("Unit not found."); return; }
      moodleCourseIdToUse = manualCourseId.trim();
    } else {
      if (!selectedUnit) { setError("Please select a unit first."); return; }
      unit = (data.units||[]).find(u=>u.id===selectedUnit);
      if (!unit?.moodleCourseId) { setError("This unit has no Moodle Course ID set."); return; }
      moodleCourseIdToUse = unit.moodleCourseId;
    }
    setPulling(true); setError(""); setPullResults(null); setConfirmed(false);
    try {
      // Step 1: Get enrolled users to build userId → email map
      const enrolled = await callMoodle("core_enrol_get_enrolled_users", {
        courseid: moodleCourseIdToUse,
      });
      // enrolled = [{ id, fullname, email, ... }]
      const userEmailMap = {};
      (enrolled||[]).forEach(u => {
        if (u.id && u.email) userEmailMap[u.id] = u.email.toLowerCase();
      });

      // Step 2: Get grades for the course
      const grades = await callMoodle("gradereport_user_get_grade_items", {
        courseid: moodleCourseIdToUse,
      });
      const userGrades = grades.usergrades || [];

      const rows = userGrades.map(ug => {
        // Get email from our userId→email map (reliable source)
        const email = userEmailMap[ug.userid] || (ug.useremail||"").toLowerCase();

        // Guard: never match on empty email
        const student = email ? (data.students||[]).find(s => {
          const se = (s.schoolEmail||"").toLowerCase();
          const pe = (s.email||"").toLowerCase();
          // Only match if the IMS email field is non-empty
          return (se && se===email) || (pe && pe===email);
        }) : null;

        // Course total: find itemtype=course, fallback to last item (usually course total)
        const courseGrade = (ug.gradeitems||[]).find(g=>g.itemtype==="course")
          || [...(ug.gradeitems||[])].reverse().find(g=>g.gradeformatted&&g.gradeformatted!=="-");
        const raw = courseGrade?.gradeformatted;
        // gradeformatted can be "81.25", "-", or empty — parse safely
        const moodleScore = raw && raw!=="-" ? Math.round(parseFloat(raw)) : null;

        const existing = student ? (data.results||[]).find(r=>r.studentId===student.id&&r.unitId===unit.id) : null;
        return {
          moodleEmail: email,
          moodleName: ug.userfullname||"",
          studentId: student?.id||null,
          studentName: student ? `${student.firstName} ${student.lastName}` : null,
          matchedBy: student ? ((student.schoolEmail||"").toLowerCase()===email?"school email":"personal email") : null,
          moodleScore,
          currentScore: existing?.score||null,
          resultId: existing?.id||null,
        };
      }).filter(r=>r.moodleScore!==null);

      const unitIds = pullMode === "courseId" ? [...manualUnitIds] : [unit.id];
      setPullResults({ unitIds, unitId: unit.id, unitName: unit.name, moodleCourseId: moodleCourseIdToUse, rows });
      setEditedScores({});
    } catch(e) {
      setError("Moodle API error: "+e.message);
    }
    setPulling(false);
  };

  const confirmImport = () => {
    if (!pullResults) return;
    const matched = pullResults.rows.filter(r=>r.studentId&&r.moodleScore!==null);
    const unitIds = pullResults.unitIds || [pullResults.unitId];
    setData(d => {
      let results = [...(d.results||[])];
      unitIds.forEach(uid => {
        matched.forEach((r, i) => {
          const finalScore = editedScores[i] !== undefined ? Number(editedScores[i]) : r.moodleScore;
          const autoGrade = finalScore>=80?"Distinction":finalScore>=60?"Merit":finalScore>=50?"Pass":"Fail";
          const existingIdx = results.findIndex(res=>res.studentId===r.studentId&&res.unitId===uid);
          if (existingIdx>=0) {
            results[existingIdx] = {...results[existingIdx], score: finalScore, grade: autoGrade, moodleSynced: true, moodleSyncDate: new Date().toISOString().slice(0,10)};
          } else {
            results.push({ id: genId("RES"), studentId: r.studentId, unitId: uid, programId: "", grade: autoGrade, score: finalScore, moodleSynced: true, moodleSyncDate: new Date().toISOString().slice(0,10), date: new Date().toISOString().slice(0,10) });
          }
        });
      });
      return { ...d, results };
    });
    setConfirmed(true);
  };

  const cardStyle = { background:"var(--bg-surface)", border:"1px solid var(--border)", borderRadius:10, padding:"18px 20px", marginBottom:18 };
  const inputStyle = { padding:"9px 12px", background:"var(--bg-input)", border:"1px solid var(--border)", borderRadius:6, color:"var(--text-primary)", fontSize:13, width:"100%", boxSizing:"border-box" };

  return (
    <div>
{!embedded&&(<div className="page-header">
        <h1>Moodle Sync</h1>
        <p>Pull exam results from Moodle into IMS — review before saving</p>
      </div>)}
      

      {/* Config card */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:12,display:"flex",alignItems:"center",gap:8}}>
          <span>⚙️</span> Moodle Connection
          {configSaved && <span style={{fontSize:11,background:"rgba(34,197,94,0.12)",color:"var(--accent-green,#22c55e)",borderRadius:4,padding:"2px 8px",fontWeight:600}}>✓ Configured</span>}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr auto",gap:10,alignItems:"end"}}>
          <div>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>Moodle Site URL</div>
            <input style={inputStyle} value={moodleUrl} onChange={e=>setMoodleUrl(e.target.value)} placeholder="https://moodle.advex.ac.th" />
          </div>
          <div>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>API Token <span style={{fontSize:11}}>(from Moodle Admin)</span></div>
            <input style={inputStyle} type="password" value={moodleToken} onChange={e=>setMoodleToken(e.target.value)} placeholder="Paste token here..." />
          </div>
          <button className="btn btn-primary" onClick={saveConfig} style={{whiteSpace:"nowrap",height:38}}>Save Config</button>
        </div>
        <div style={{fontSize:11,color:"var(--text-muted)",marginTop:8}}>Token is stored locally in your browser only — never sent to any server except your Moodle site.</div>
      </div>



      {/* Pull grades card */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:12}}>📥 Pull Grades from Moodle</div>

        {/* Mode Toggle */}
        <div style={{display:"flex",gap:0,marginBottom:14,background:"var(--bg-input)",borderRadius:7,padding:3,width:"fit-content",border:"1px solid var(--border)"}}>
          {[["search","🔍 Search by Name"],["courseId","# Enter Course ID"]].map(([m,label])=>(
            <button key={m} onClick={()=>{setPullMode(m);setError("");setPullResults(null);setConfirmed(false);}}
              style={{padding:"5px 14px",fontSize:12,fontWeight:pullMode===m?600:400,borderRadius:5,border:"none",cursor:"pointer",
                background:pullMode===m?"var(--accent-blue)":"transparent",
                color:pullMode===m?"#fff":"var(--text-muted)",transition:"all 0.15s"}}>
              {label}
            </button>
          ))}
        </div>

        {pullMode === "search" && linkedUnits.length === 0 ? (
          <div style={{fontSize:13,color:"var(--text-muted)",padding:"12px 0"}}>
            No units have a Moodle Course ID set yet. Go to <strong>Programs → Manage Units</strong> and enter the Moodle Course ID for each unit.
          </div>
        ) : (
          <>
            <div style={{display:"flex",gap:10,alignItems:"flex-start",marginBottom:14}}>
              <div style={{flex:1,maxWidth:400,position:"relative"}}>
                <div style={{position:"relative"}}>
                  <input
                    style={{...inputStyle,paddingRight:32,cursor:"pointer"}}
                    placeholder="Search units..."
                    value={unitSearch}
                    onChange={e=>{setUnitSearch(e.target.value);setUnitDropdownOpen(true);}}
                    onFocus={()=>setUnitDropdownOpen(true)}
                    onBlur={()=>setTimeout(()=>setUnitDropdownOpen(false),150)}
                  />
                  <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",color:"var(--text-muted)",pointerEvents:"none",fontSize:11}}>▾</span>
                </div>
                {selectedUnit && !unitDropdownOpen && (
                  <div style={{fontSize:12,marginTop:4,color:"var(--accent-blue)",fontWeight:500}}>
                    ✓ {linkedUnits.find(u=>u.id===selectedUnit)?.name} (Moodle ID: {linkedUnits.find(u=>u.id===selectedUnit)?.moodleCourseId})
                    <button onClick={()=>{setSelectedUnit("");setUnitSearch("");setPullResults(null);setConfirmed(false);}} style={{marginLeft:6,fontSize:11,color:"var(--text-muted)",background:"none",border:"none",cursor:"pointer"}}>✕ clear</button>
                  </div>
                )}
                {unitDropdownOpen && (
                  <div style={{position:"absolute",top:"100%",left:0,right:0,background:"var(--bg-surface)",border:"1px solid var(--border)",borderRadius:8,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",zIndex:200,maxHeight:240,overflowY:"auto",marginTop:2}}>
                    {linkedUnits.filter(u=>!unitSearch||u.name.toLowerCase().includes(unitSearch.toLowerCase())||String(u.moodleCourseId).includes(unitSearch)).length === 0 ? (
                      <div style={{padding:"10px 14px",fontSize:13,color:"var(--text-muted)"}}>No units match "{unitSearch}"</div>
                    ) : (
                      linkedUnits.filter(u=>!unitSearch||u.name.toLowerCase().includes(unitSearch.toLowerCase())||String(u.moodleCourseId).includes(unitSearch)).map(u=>(
                        <div key={u.id}
                          onMouseDown={()=>{setSelectedUnit(u.id);setUnitSearch(u.name);setUnitDropdownOpen(false);setPullResults(null);setConfirmed(false);setEditedScores({});}}
                          style={{padding:"9px 14px",cursor:"pointer",fontSize:13,borderBottom:"1px solid var(--border)",background:selectedUnit===u.id?"rgba(59,130,246,0.08)":"transparent",display:"flex",justifyContent:"space-between",alignItems:"center"}}
                          onMouseEnter={e=>e.currentTarget.style.background="var(--bg-hover,rgba(59,130,246,0.06))"}
                          onMouseLeave={e=>e.currentTarget.style.background=selectedUnit===u.id?"rgba(59,130,246,0.08)":"transparent"}
                        >
                          <span style={{fontWeight:500,color:"var(--text-primary)"}}>{u.name}</span>
                          <span style={{fontSize:11,color:"var(--text-muted)",marginLeft:8,whiteSpace:"nowrap"}}>ID: {u.moodleCourseId}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              <button className="btn btn-primary" onClick={pullGrades} disabled={!selectedUnit||pulling||!configSaved} style={{whiteSpace:"nowrap",marginTop:1}}>
                {pulling ? "Pulling…" : "Pull Grades"}
              </button>
            </div>
            {!configSaved && <div style={{fontSize:12,color:"var(--accent-amber)"}}>⚠ Please save Moodle connection config above first.</div>}
          </>
        )}

        {/* Course ID mode */}
        {pullMode === "courseId" && (
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {/* Course ID input + Pull button */}
            <div style={{display:"flex",gap:10,alignItems:"flex-end",flexWrap:"wrap"}}>
              <div style={{flex:"0 0 180px"}}>
                <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>Moodle Course ID</div>
                <input
                  style={{...inputStyle}}
                  type="number"
                  placeholder="e.g. 139"
                  value={manualCourseId}
                  onChange={e=>{setManualCourseId(e.target.value);setPullResults(null);setConfirmed(false);}}
                />
              </div>
              <button className="btn btn-primary" onClick={pullGrades}
                disabled={!manualCourseId.trim()||manualUnitIds.size===0||pulling||!configSaved}
                style={{whiteSpace:"nowrap",height:38,alignSelf:"flex-end"}}>
                {pulling ? "Pulling…" : `Pull Grades → ${manualUnitIds.size} unit${manualUnitIds.size!==1?"s":""}`}
              </button>
            </div>

            {/* Unit multi-select */}
            <div>
              <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:6}}>
                Save grades to IMS Units <span style={{color:"var(--accent-blue)",fontWeight:500}}>({manualUnitIds.size} selected)</span>
                {manualUnitIds.size > 0 && (
                  <button onClick={()=>setManualUnitIds(new Set())} style={{marginLeft:8,fontSize:11,color:"var(--text-muted)",background:"none",border:"none",cursor:"pointer"}}>clear all</button>
                )}
              </div>
              {/* Search box */}
              <div style={{position:"relative",marginBottom:6}}>
                <input
                  style={{...inputStyle,paddingLeft:30,fontSize:12}}
                  placeholder="Search units..."
                  value={manualUnitSearch}
                  onChange={e=>setManualUnitSearch(e.target.value)}
                />
                <span style={{position:"absolute",left:10,top:"50%",transform:"translateY(-50%)",fontSize:12,color:"var(--text-muted)",pointerEvents:"none"}}>🔍</span>
                {manualUnitSearch && (
                  <button onClick={()=>setManualUnitSearch("")} style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",fontSize:12,color:"var(--text-muted)"}}>✕</button>
                )}
              </div>
              <div style={{border:"1px solid var(--border)",borderRadius:8,maxHeight:220,overflowY:"auto",background:"var(--bg-input)"}}>
                {(()=>{
                  const filtered = (data.units||[]).filter(u=>!manualUnitSearch||u.name.toLowerCase().includes(manualUnitSearch.toLowerCase()));
                  if (filtered.length===0) return <div style={{padding:"12px 14px",fontSize:13,color:"var(--text-muted)"}}>No units match "{manualUnitSearch}"</div>;
                  return filtered.map(u=>{
                    const checked = manualUnitIds.has(u.id);
                    return (
                      <label key={u.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 14px",cursor:"pointer",borderBottom:"1px solid var(--border)",background:checked?"rgba(59,130,246,0.07)":"transparent",transition:"background 0.1s"}}>
                        <input type="checkbox" checked={checked}
                          onChange={()=>{
                            setManualUnitIds(prev=>{
                              const next = new Set(prev);
                              next.has(u.id) ? next.delete(u.id) : next.add(u.id);
                              return next;
                            });
                            setPullResults(null); setConfirmed(false);
                          }}
                          style={{accentColor:"var(--accent-blue)",width:15,height:15,cursor:"pointer"}}
                        />
                        <span style={{flex:1,fontSize:13,fontWeight:checked?500:400,color:"var(--text-primary)"}}>{u.name}</span>
                        {u.moodleCourseId && (
                          <span style={{fontSize:11,color:u.moodleCourseId===manualCourseId?"var(--accent-green)":"var(--text-muted)",whiteSpace:"nowrap"}}>
                            {u.moodleCourseId===manualCourseId?"✓ linked":"linked: "+u.moodleCourseId}
                          </span>
                        )}
                      </label>
                    );
                  });
                })()}
              </div>
            </div>

            {!configSaved && <div style={{fontSize:12,color:"var(--accent-amber)"}}>⚠ Please save Moodle connection config above first.</div>}
            <div style={{fontSize:12,color:"var(--text-muted)"}}>💡 Find Course ID in Moodle URL: <code>/course/view.php?id=<strong>139</strong></code></div>
          </div>
        )}

        {error && <div style={{fontSize:13,color:"var(--accent-rose)",marginTop:8,padding:"8px 12px",background:"rgba(239,68,68,0.08)",borderRadius:6}}>{error}</div>}
      </div>

      {/* Results preview + confirm */}
      {pullResults && !confirmed && (
        <div style={cardStyle}>
          <div style={{fontWeight:600,fontSize:14,marginBottom:4}}>
            📋 Review Grades — {pullResults.unitName}
            <span style={{fontSize:11,fontWeight:400,color:"var(--text-muted)",marginLeft:8}}>Moodle Course ID: {pullResults.moodleCourseId}</span>
          </div>
          <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:12}}>
            {pullResults.rows.filter(r=>r.studentId).length} of {pullResults.rows.length} Moodle students matched to IMS students.
            Review below, then click <strong>Confirm &amp; Save to IMS</strong>.
          </div>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
              <thead>
                <tr style={{background:"var(--bg-surface)"}}>
                  {["Moodle Email","IMS Student","Matched By","Moodle Score","Final Score (editable)","Current IMS Score","Status"].map(h=>(
                    <th key={h} style={{textAlign:"left",padding:"8px 10px",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em"}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pullResults.rows.map((r,i)=>(
                  <tr key={i} style={{borderBottom:"1px solid var(--border)",background:r.studentId?"":"rgba(239,68,68,0.04)"}}>
                    <td style={{padding:"9px 10px",color:"var(--text-muted)",fontSize:12}}>{r.moodleEmail}</td>
                    <td style={{padding:"9px 10px",fontWeight:r.studentId?500:400,color:r.studentId?"var(--text-primary)":"var(--accent-rose)"}}>
                      {r.studentId ? r.studentName : <span>⚠ No match</span>}
                    </td>
                    <td style={{padding:"9px 10px",fontSize:11,color:"var(--text-muted)"}}>{r.matchedBy||"—"}</td>
                    <td style={{padding:"9px 10px",fontWeight:600,color:"var(--accent-blue)"}}>{r.moodleScore !== null ? `${r.moodleScore}%` : "—"}</td>
                    <td style={{padding:"6px 10px"}}>
                      {r.studentId ? (
                        <div style={{display:"flex",alignItems:"center",gap:4}}>
                          <input
                            type="number" min="0" max="100"
                            value={editedScores[i] !== undefined ? editedScores[i] : (r.moodleScore ?? "")}
                            onChange={e=>setEditedScores(s=>({...s,[i]:e.target.value}))}
                            style={{width:64,padding:"4px 7px",fontSize:13,fontWeight:600,background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:5,color:editedScores[i]!==undefined?"var(--accent-amber)":"var(--text-primary)",textAlign:"center"}}
                            title="Edit score before saving"
                          />
                          <span style={{fontSize:12,color:"var(--text-muted)"}}>%</span>
                          {editedScores[i]!==undefined && (
                            <button onClick={()=>setEditedScores(s=>{const n={...s};delete n[i];return n;})}
                              style={{fontSize:10,color:"var(--text-muted)",background:"none",border:"none",cursor:"pointer",padding:"0 2px"}} title="Reset to Moodle score">↺</button>
                          )}
                        </div>
                      ) : <span style={{color:"var(--text-muted)"}}>—</span>}
                    </td>
                    <td style={{padding:"9px 10px",color:"var(--text-muted)"}}>{r.currentScore !== null ? `${r.currentScore}%` : "—"}</td>
                    <td style={{padding:"9px 10px"}}>
                      {!r.studentId ? <Badge type="withdrawn">Unmatched</Badge>
                        : editedScores[i]!==undefined ? <Badge type="partial">Edited ✏️</Badge>
                        : r.currentScore !== null ? <Badge type="partial">Update</Badge>
                        : <Badge type="active">New</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{marginTop:14,display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <button className="btn btn-primary" onClick={confirmImport}
              disabled={!pullResults.rows.some(r=>r.studentId&&r.moodleScore!==null)}>
              ✓ Confirm &amp; Save to IMS
              {" "}({pullResults.rows.filter(r=>r.studentId&&r.moodleScore!==null).length} students
              {(pullResults.unitIds||[pullResults.unitId]).length > 1 ? ` × ${(pullResults.unitIds||[pullResults.unitId]).length} units` : ""})
            </button>
            <button className="btn btn-ghost" onClick={()=>{setPullResults(null);setConfirmed(false);setEditedScores({})}}>Discard</button>
            <span style={{fontSize:12,color:"var(--text-muted)"}}>
              Unmatched students will be skipped.
              {(pullResults.unitIds||[pullResults.unitId]).length > 1 && (
                <span style={{marginLeft:6,color:"var(--accent-blue)"}}>
                  Saving to: {(pullResults.unitIds||[pullResults.unitId]).map(uid=>(data.units||[]).find(u=>u.id===uid)?.name).filter(Boolean).join(", ")}
                </span>
              )}
            </span>
          </div>
        </div>
      )}

      {confirmed && (
        <div style={{...cardStyle, background:"rgba(34,197,94,0.06)", borderColor:"var(--accent-green,#22c55e)"}}>
          <div style={{fontSize:14,fontWeight:600,color:"var(--accent-green,#22c55e)",marginBottom:4}}>✅ Scores saved to IMS successfully!</div>
          <div style={{fontSize:13,color:"var(--text-muted)"}}>Results are now visible in each student's profile and in Reports.</div>
          <button className="btn btn-ghost" style={{marginTop:10}} onClick={()=>{setPullResults(null);setConfirmed(false);setSelectedUnit("");}}>Pull Another Unit</button>
        </div>
      )}

      {/* ── Import Students from Moodle ── */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:12}}>👤 Import Students from Moodle</div>
        <div style={{fontSize:13,color:"var(--text-muted)",marginBottom:12}}>
          Enter a Moodle Course ID to fetch all enrolled students. New students will be created in IMS with their name and school email — you can fill in other details later.
        </div>
        <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:10}}>
          <div style={{flex:1,maxWidth:300}}>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>Moodle Course ID</div>
            <input style={inputStyle} value={importCourseId} onChange={e=>{setImportCourseId(e.target.value);setImportPreview(null);setImportDone(false);}} placeholder="e.g. 145" />
          </div>
          <button className="btn btn-primary" style={{marginTop:18,whiteSpace:"nowrap"}}
            disabled={!importCourseId.trim()||importLoading||!configSaved}
            onClick={async()=>{
              setImportLoading(true); setImportError(""); setImportPreview(null); setImportDone(false);
              try {
                const enrolled = await callMoodle("core_enrol_get_enrolled_users",{courseid:importCourseId.trim()});
                const rows = (enrolled||[])
                  .filter(u=>u.email&&!u.email.includes("@guest"))
                  .map(u=>{
                    const email=(u.email||"").toLowerCase();
                    const existing=(data.students||[]).find(s=>(s.schoolEmail||"").toLowerCase()===email||(s.email||"").toLowerCase()===email);
                    const parts=(u.fullname||"").trim().split(" ");
                    const firstname=parts[0]||"";
                    const lastname=parts.slice(1).join(" ")||"";
                    return {moodleId:u.id,fullname:u.fullname||"",firstname,lastname,email,alreadyInIMS:!!existing,existingId:existing?.id||null,selected:!existing};
                  });
                setImportPreview(rows);
              } catch(e){ setImportError("Moodle API error: "+e.message); }
              setImportLoading(false);
            }}>
            {importLoading?"Fetching…":"Fetch Students"}
          </button>
        </div>
        {importError && <div style={{fontSize:13,color:"var(--accent-rose)",padding:"8px 12px",background:"rgba(239,68,68,0.08)",borderRadius:6,marginBottom:8}}>{importError}</div>}
        {importPreview && !importDone && (
          <>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:8}}>
              Found <strong>{importPreview.length}</strong> students —&nbsp;
              <strong style={{color:"var(--accent-green,#22c55e)"}}>{importPreview.filter(r=>!r.alreadyInIMS).length} new</strong>,&nbsp;
              <strong style={{color:"var(--text-muted)"}}>{importPreview.filter(r=>r.alreadyInIMS).length} already in IMS</strong>.
              Tick the ones you want to import.
            </div>
            <div style={{overflowX:"auto",marginBottom:12}}>
              <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{background:"var(--bg-surface)"}}>
                    <th style={{padding:"7px 10px",textAlign:"left",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em",width:36}}>
                      <input type="checkbox" checked={importPreview.filter(r=>!r.alreadyInIMS).every(r=>r.selected)}
                        onChange={e=>setImportPreview(p=>p.map(r=>r.alreadyInIMS?r:{...r,selected:e.target.checked}))} />
                    </th>
                    {["Full Name","School Email","Status"].map(h=>(
                      <th key={h} style={{padding:"7px 10px",textAlign:"left",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {importPreview.map((r,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid var(--border)",opacity:r.alreadyInIMS?0.5:1}}>
                      <td style={{padding:"8px 10px"}}>
                        <input type="checkbox" checked={!!r.selected} disabled={r.alreadyInIMS}
                          onChange={e=>setImportPreview(p=>p.map((x,j)=>j===i?{...x,selected:e.target.checked}:x))} />
                      </td>
                      <td style={{padding:"8px 10px",fontWeight:500,color:"var(--text-primary)"}}>{r.fullname}</td>
                      <td style={{padding:"8px 10px",fontSize:12,color:"var(--text-muted)"}}>{r.email}</td>
                      <td style={{padding:"8px 10px"}}>
                        {r.alreadyInIMS
                          ? <Badge type="active">Already in IMS</Badge>
                          : r.selected ? <Badge type="partial">Will Import</Badge>
                          : <span style={{fontSize:11,color:"var(--text-muted)"}}>Skipped</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              <button className="btn btn-primary"
                disabled={!importPreview.some(r=>r.selected)}
                onClick={()=>{
                  const toImport=importPreview.filter(r=>r.selected&&!r.alreadyInIMS);
                  // Check for duplicate emails
                  const dupes = toImport.filter(r => r.email && findStudentByEmail(data.students, r.email));
                  if (dupes.length > 0) {
                    alert(`Cannot import: ${dupes.length} student(s) have email(s) already in use:\n${dupes.map(r => `${r.firstname} ${r.lastname} (${r.email})`).join("\n")}\n\nPlease deselect them and try again.`);
                    return;
                  }
                  setData(d=>{
                    const newStudents=toImport.map(r=>({
                      id:genId("STU"),
                      firstName:r.firstname,
                      lastName:r.lastname,
                      email:"",
                      schoolEmail:r.email,
                      phone:"",dob:"",gender:"Male",nationality:"",passportNumber:"",address:"",
                      programId:"",intake:"",
                      enrollments:[],
                      status:"Pending",
                      agencyId:"",photo:null,documents:[],
                      enrollDate:new Date().toISOString().slice(0,10),
                    }));
                    return {...d,students:[...(d.students||[]),...newStudents]};
                  });
                  setImportDone(true);
                }}>
                ✓ Import {importPreview.filter(r=>r.selected).length} Students to IMS
              </button>
              <button className="btn btn-ghost" onClick={()=>{setImportPreview(null);setImportCourseId("");}}>Cancel</button>
            </div>
          </>
        )}
        {importDone && (
          <div style={{padding:"12px 14px",background:"rgba(34,197,94,0.06)",border:"1px solid rgba(34,197,94,0.2)",borderRadius:8,fontSize:13}}>
            <strong style={{color:"var(--accent-green,#22c55e)"}}>✅ Students imported!</strong> They are now in the Students list with status <strong>Pending</strong>. Go to Students to fill in program enrollment and other details.
            <div style={{marginTop:8}}><button className="btn btn-ghost" onClick={()=>{setImportPreview(null);setImportCourseId("");setImportDone(false);}}>Import More</button></div>
          </div>
        )}
      </div>

      {/* ── Import School Emails via CSV ── */}
      <div style={cardStyle}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:8}}>📧 Import School Emails via CSV</div>
        <div style={{fontSize:13,color:"var(--text-muted)",marginBottom:12}}>
          Upload a CSV file with 2 columns: <code style={{background:"var(--bg-input)",padding:"1px 6px",borderRadius:4}}>Student ID</code> and <code style={{background:"var(--bg-input)",padding:"1px 6px",borderRadius:4}}>School Email</code> to bulk-assign school emails to existing students.
        </div>
        <div style={{marginBottom:10}}>
          <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:6}}>Example CSV format:</div>
          <pre style={{fontSize:11,background:"var(--bg-input)",padding:"8px 12px",borderRadius:6,color:"var(--text-muted)",margin:0}}>{"Student ID,School Email\nSTU-001,natthaphat.cha@campus.advex.ac.th\nSTU-002,chanjiraporn.kea@campus.advex.ac.th"}</pre>
        </div>
        <input type="file" accept=".csv"
          style={{fontSize:13,color:"var(--text-primary)",marginBottom:8}}
          onChange={e=>{
            setCsvError(""); setCsvPreview(null); setCsvDone(false);
            const file=e.target.files[0]; if(!file) return;
            const reader=new FileReader();
            reader.onload=ev=>{
              try {
                const lines=ev.target.result.trim().split("\n").map(l=>l.replace(/\r$/,""));
                const rows=[];
                for(let i=1;i<lines.length;i++){
                  const [id,email]=(lines[i]||"").split(",").map(s=>s.trim().replace(/^"|"$/g,""));
                  if(!id||!email) continue;
                  const student=(data.students||[]).find(s=>s.id===id);
                  rows.push({studentId:id,name:student?`${student.firstName} ${student.lastName}`:"—",currentEmail:student?.schoolEmail||"",newEmail:email.toLowerCase(),found:!!student});
                }
                if(rows.length===0){setCsvError("No valid rows found in CSV.");return;}
                setCsvPreview(rows);
              } catch(err){setCsvError("Could not parse CSV: "+err.message);}
            };
            reader.readAsText(file);
          }}
        />
        {csvError && <div style={{fontSize:13,color:"var(--accent-rose)",padding:"8px 12px",background:"rgba(239,68,68,0.08)",borderRadius:6,marginBottom:8}}>{csvError}</div>}
        {csvPreview && !csvDone && (
          <>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:8}}>
              <strong>{csvPreview.filter(r=>r.found).length}</strong> students found,&nbsp;
              <strong style={{color:"var(--accent-rose)"}}>{csvPreview.filter(r=>!r.found).length}</strong> IDs not found in IMS.
            </div>
            <div style={{overflowX:"auto",marginBottom:12,maxHeight:220,overflowY:"auto",border:"1px solid var(--border)",borderRadius:8}}>
              <table style={{width:"100%",fontSize:13,borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{background:"var(--bg-surface)",position:"sticky",top:0}}>
                    {["Student ID","Name","Current School Email","New School Email","Status"].map(h=>(
                      <th key={h} style={{padding:"7px 10px",textAlign:"left",fontSize:11,color:"var(--text-muted)",fontWeight:600,borderBottom:"1px solid var(--border)",textTransform:"uppercase",letterSpacing:"0.04em"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {csvPreview.map((r,i)=>(
                    <tr key={i} style={{borderBottom:"1px solid var(--border)",opacity:r.found?1:0.5}}>
                      <td style={{padding:"7px 10px",fontFamily:"monospace",fontSize:12}}>{r.studentId}</td>
                      <td style={{padding:"7px 10px",fontWeight:500}}>{r.name}</td>
                      <td style={{padding:"7px 10px",fontSize:12,color:"var(--text-muted)"}}>{r.currentEmail||"—"}</td>
                      <td style={{padding:"7px 10px",fontSize:12,color:"var(--accent-blue)",fontWeight:500}}>{r.newEmail}</td>
                      <td style={{padding:"7px 10px"}}>
                        {r.found ? <Badge type="active">Ready</Badge> : <Badge type="withdrawn">ID not found</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              <button className="btn btn-primary"
                disabled={!csvPreview.some(r=>r.found)}
                onClick={()=>{
                  setData(d=>({...d,students:(d.students||[]).map(s=>{
                    const match=csvPreview.find(r=>r.studentId===s.id&&r.found);
                    return match?{...s,schoolEmail:match.newEmail}:s;
                  })}));
                  setCsvDone(true);
                }}>
                ✓ Apply {csvPreview.filter(r=>r.found).length} School Emails
              </button>
              <button className="btn btn-ghost" onClick={()=>setCsvPreview(null)}>Cancel</button>
            </div>
          </>
        )}
        {csvDone && (
          <div style={{padding:"12px 14px",background:"rgba(34,197,94,0.06)",border:"1px solid rgba(34,197,94,0.2)",borderRadius:8,fontSize:13}}>
            <strong style={{color:"var(--accent-green,#22c55e)"}}>✅ School emails updated!</strong> Students can now be matched when pulling grades from Moodle.
            <div style={{marginTop:8}}><button className="btn btn-ghost" onClick={()=>{setCsvPreview(null);setCsvDone(false);}}>Import Another CSV</button></div>
          </div>
        )}
      </div>

      {/* Help box */}
      <div style={{...cardStyle, background:"rgba(59,130,246,0.04)", borderColor:"rgba(59,130,246,0.2)"}}>
        <div style={{fontWeight:600,fontSize:13,marginBottom:8}}>ℹ️ How to set up Moodle for grade pulling</div>
        <ol style={{fontSize:12,color:"var(--text-muted)",lineHeight:1.8,paddingLeft:18,margin:0}}>
          <li>In Moodle Admin: <strong>Site Administration → Advanced Features</strong> → enable <em>Web Services</em></li>
          <li>Go to <strong>Plugins → Web Services → Manage Protocols</strong> → enable <em>REST</em></li>
          <li>Go to <strong>Web Services → External Services</strong> → Add service → enable it → add functions <code>gradereport_user_get_grade_items</code> and <code>core_enrol_get_enrolled_users</code></li>
          <li>Go to <strong>Web Services → Manage Tokens</strong> → create a token for an admin user → paste it above</li>
          <li>In <strong>Programs → Manage Units</strong>, enter the Moodle Course ID for each unit (find it in the course URL: <code>/course/view.php?id=<strong>42</strong></code>)</li>
        </ol>
      </div>
    </div>
  );
}
