// AgencyPortalUser.jsx — Partner/Agency user portal + WithBehalf wrapper
// Extracted from App.jsx
import { useState } from "react";
import { genId } from "./utils.js";
import { Icon, Badge, PagePanel, FileUpload } from "./components.jsx";

export default function AgencyPortalUser({ data, setData, user }) {
  const agency = data.agencies.find(a => a.id === user.agencyId);
  // Sub-partners: agencies whose parentId = this agency
  const subPartners = (data.agencies||[]).filter(a => a.parentId === user.agencyId);
  const allAgencyIds = [user.agencyId, ...subPartners.map(a=>a.id)];
  const myStudents = data.students.filter(s => allAgencyIds.includes(s.agencyId));
  const [tab, setTab] = useState("students");
  const [actingAsSubId, setActingAsSubId] = useState(null);
  const [modal, setModal] = useState(null);
  const [studentForm, setStudentForm] = useState({});
  const [evidenceForm, setEvidenceForm] = useState({});

  const openAddStudent = () => {
    setStudentForm({ firstName:"",lastName:"",email:"",phone:"",dob:"",gender:"Male",nationality:"",passportNumber:"",programId:(data.programs||[])[0]?.id||"",intake:"",notes:"",documents:[] });
    setModal("addStudent");
  };

  const submitStudent = () => {
    if (!studentForm.firstName || !studentForm.lastName || !studentForm.programId) { alert("Please fill in First Name, Last Name and Program."); return; }
    const item = { id: genId("AQ"), type: "student", agencyId: user.agencyId, agencyName: agency?.name||"", studentData: { ...studentForm }, submittedAt: new Date().toISOString().slice(0,10), status: "pending", reviewNotes: "" };
    setData(d => ({ ...d, approvalQueue: [...(d.approvalQueue||[]), item] }));
    setModal(null);
    alert("Student submitted for school approval.");
  };

  const openEvidence = () => {
    setEvidenceForm({ studentId: myStudents[0]?.id||"", amount:"", payDate: new Date().toISOString().slice(0,10), ref:"", notes:"", receipt: null });
    setModal("evidence");
  };

  const submitEvidence = () => {
    if (!evidenceForm.studentId || !evidenceForm.amount) { alert("Please select a student and enter an amount."); return; }
    const stu = data.students.find(s => s.id === evidenceForm.studentId);
    const item = { id: genId("AQ"), type: "payment", agencyId: user.agencyId, agencyName: agency?.name||"", studentId: evidenceForm.studentId, studentName: stu ? `${stu.firstName} ${stu.lastName}` : evidenceForm.studentId, paymentData: { ...evidenceForm }, submittedAt: new Date().toISOString().slice(0,10), status: "pending", reviewNotes: "" };
    setData(d => ({ ...d, approvalQueue: [...(d.approvalQueue||[]), item] }));
    setModal(null);
    alert("Payment evidence submitted for review.");
  };

  const myQueue = (data.approvalQueue||[]).filter(q => q.agencyId === user.agencyId);
  const fmtCur = n => `฿${Number(n).toLocaleString()}`;

  return (
    <div>
      {!modal && (<>
      <div className="page-header"><h1>{agency?.name||"Partner Portal"}</h1><p>Manage your students and payment submissions</p></div>
      <div className="stat-grid">
        <div className="stat-card stat-blue"><div className="label">My Students</div><div className="value">{myStudents.length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Approved</div><div className="value">{myStudents.filter(s=>s.status==="Active"||s.status==="Graduated").length}</div></div>
        <div className="stat-card stat-amber"><div className="label">Pending Approval</div><div className="value">{myQueue.filter(q=>q.status==="pending").length}</div></div>
        <div className="stat-card stat-rose"><div className="label">Outstanding Fees</div><div className="value">{myStudents.filter(s=>(data.fees||[]).some(f=>f.studentId===s.id&&f.status!=="Paid"&&f.status!=="")).length}</div></div>
      </div>
      {subPartners.length > 0 && (
        <div style={{background:"rgba(59,130,246,0.06)",border:"1px solid rgba(59,130,246,0.15)",borderRadius:9,padding:"12px 16px",marginBottom:16,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <span style={{fontSize:13,fontWeight:600,color:"var(--accent-blue)"}}>Sub-Partners ({subPartners.length})</span>
          <select value={actingAsSubId||""} onChange={e=>setActingAsSubId(e.target.value||null)} style={{padding:"6px 10px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:6,fontSize:13,color:"var(--text-primary)",fontFamily:"var(--font-body)",minWidth:200}}>
            <option value="">— View all / select sub-partner —</option>
            {subPartners.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {actingAsSubId && <span style={{fontSize:12,color:"var(--accent-blue)",fontWeight:600}}>Viewing: {subPartners.find(a=>a.id===actingAsSubId)?.name}</span>}
        </div>
      )}
      {actingAsSubId ? (
        <AgencyPortalUser data={data} setData={setData} user={{...user, role:"agency", agencyId:actingAsSubId, name:subPartners.find(a=>a.id===actingAsSubId)?.name||""}} />
      ) : (
      <>
      <div className="toolbar" style={{marginBottom:20}}>
        {["students","payments","submissions"].map(t=>(
          <button key={t} className={`btn btn-sm ${tab===t?"btn-primary":"btn-ghost"}`} onClick={()=>setTab(t)} style={{textTransform:"capitalize"}}>
            {t==="submissions"?"My Submissions":t==="payments"?"Payment Status":"My Students"}
          </button>
        ))}
      </div>

      {tab === "students" && (
        <div>
          <div className="toolbar"><div style={{flex:1}}/><button className="btn btn-primary" onClick={openAddStudent}><Icon name="plus" size={16}/>Add Student</button></div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>ID</th><th>Name</th><th>Program</th><th>Intake</th><th>Status</th></tr></thead>
            <tbody>
              {myStudents.length === 0 ? <tr><td colSpan={5} className="empty-state">No students yet. Add your first student above.</td></tr> :
              myStudents.map(s => (<tr key={s.id}>
                <td style={{fontWeight:600,color:"var(--text-primary)"}}>{s.id}</td>
                <td style={{color:"var(--text-primary)"}}>{s.firstName} {s.lastName}</td>
                <td>{data.programs?.find(p=>p.id===s.programId)?.name||"—"}</td>
                <td>{s.intake}</td>
                <td><Badge type={s.status.toLowerCase()}>{s.status}</Badge></td>
              </tr>))}
            </tbody>
          </table></div></div>
        </div>
      )}

      {tab === "payments" && (
        <div>
          <div className="toolbar"><div style={{flex:1}}/><button className="btn btn-primary" onClick={openEvidence}><Icon name="upload" size={16}/>Submit Evidence</button></div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>Student</th><th>Description</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th>Due Date</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {myStudents.flatMap(s => (data.fees||[]).filter(f=>f.studentId===s.id).map(f=>({...f,studentName:`${s.firstName} ${s.lastName}`}))).length === 0
                ? <tr><td colSpan={7} className="empty-state">No fee records for your students</td></tr>
                : myStudents.flatMap(s => (data.fees||[]).filter(f=>f.studentId===s.id).map(f=>({...f,studentName:`${s.firstName} ${s.lastName}`}))).map(f => (
                  <tr key={f.id}>
                    <td style={{color:"var(--text-primary)",fontWeight:500}}>{f.studentName}</td>
                    <td>{f.description}</td>
                    <td className="text-right" style={{fontWeight:600}}>{fmtCur(f.amount)}</td>
                    <td className="text-right">{fmtCur(f.paid)}</td>
                    <td style={{color:f.status==="Overdue"?"var(--accent-rose)":"var(--text-secondary)"}}>{f.dueDate}</td>
                    <td><Badge type={f.status.toLowerCase()}>{f.status}</Badge></td>
                    <td>{f.status !== "Paid" && <button className="btn btn-sm btn-ghost" onClick={openEvidence}><Icon name="upload" size={12}/>Evidence</button>}</td>
                  </tr>
                ))
              }
            </tbody>
          </table></div></div>
        </div>
      )}

      {tab === "submissions" && (
        <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>Type</th><th>Student / Details</th><th>Submitted</th><th>Status</th><th>Review Notes</th></tr></thead>
          <tbody>
            {myQueue.length === 0 ? <tr><td colSpan={5} className="empty-state">No submissions yet</td></tr> :
            [...myQueue].reverse().map(q => (<tr key={q.id}>
              <td><Badge type={q.type==="student"?"info":"partial"}>{q.type==="student"?"New Student":"Payment Evidence"}</Badge></td>
              <td style={{color:"var(--text-primary)"}}>{q.type==="student"?`${q.studentData.firstName} ${q.studentData.lastName}`:`${q.studentName} — ฿${Number(q.paymentData.amount).toLocaleString()}`}</td>
              <td style={{color:"var(--text-secondary)"}}>{q.submittedAt}</td>
              <td><Badge type={q.status==="approved"?"active":q.status==="rejected"?"danger":"pending"}>{q.status}</Badge></td>
              <td style={{color:"var(--text-muted)",fontSize:12}}>{q.reviewNotes||"—"}</td>
            </tr>))}
          </tbody>
        </table></div></div>
      )}

      </>
      )}
      </>)}

      {/* Add Student Modal */}
      {modal === "addStudent" && (
        <PagePanel title="Add New Student" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={submitStudent}>Submit for Approval</button></>}>
          <div style={{background:"var(--accent-amber-soft)",padding:"10px 14px",borderRadius:8,marginBottom:16,fontSize:13,color:"var(--accent-amber)"}}>
            This submission will be reviewed by school staff before the student is enrolled.
          </div>
          <div className="form-grid">
            <div className="form-group"><label>First Name *</label><input value={studentForm.firstName||""} onChange={e=>setStudentForm(f=>({...f,firstName:e.target.value}))}/></div>
            <div className="form-group"><label>Last Name *</label><input value={studentForm.lastName||""} onChange={e=>setStudentForm(f=>({...f,lastName:e.target.value}))}/></div>
            <div className="form-group"><label>Email</label><input value={studentForm.email||""} onChange={e=>setStudentForm(f=>({...f,email:e.target.value}))}/></div>
            <div className="form-group"><label>Phone</label><input value={studentForm.phone||""} onChange={e=>setStudentForm(f=>({...f,phone:e.target.value}))}/></div>
            <div className="form-group"><label>Date of Birth</label><input type="date" value={studentForm.dob||""} onChange={e=>setStudentForm(f=>({...f,dob:e.target.value}))}/></div>
            <div className="form-group"><label>Gender</label><select value={studentForm.gender||"Male"} onChange={e=>setStudentForm(f=>({...f,gender:e.target.value}))}><option>Male</option><option>Female</option><option>Other</option></select></div>
            <div className="form-group"><label>Nationality</label><input value={studentForm.nationality||""} onChange={e=>setStudentForm(f=>({...f,nationality:e.target.value}))}/></div>
            <div className="form-group"><label>Passport Number</label><input value={studentForm.passportNumber||""} onChange={e=>setStudentForm(f=>({...f,passportNumber:e.target.value}))}/></div>
            <div className="form-group"><label>Program *</label>
              <select value={studentForm.programId||""} onChange={e=>setStudentForm(f=>({...f,programId:e.target.value}))}>
                <option value="">Select program...</option>
                {(data.programs||[]).filter(p => { const ab = (data.awardBodies||[]).find(a=>a.id===p.awardBodyId); return !ab || ab.status !== "Inactive"; }).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Intake</label>
              <div style={{display:"flex",gap:6}}>
                {(()=>{
                  const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                  const curYear=new Date().getFullYear();
                  const years=Array.from({length:10},(_,i)=>(curYear-2+i));
                  const parts=(studentForm.intake||"").split("-");
                  const selYear=parts[0]||""; const selMonth=parts[1]||"";
                  const setIntake=(y,m)=>setStudentForm(f=>({...f,intake:(y&&m)?`${y}-${m}`:y||m||""}));
                  return (<>
                    <select value={selMonth} onChange={e=>setIntake(selYear,e.target.value)} style={{flex:1,padding:"9px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13}}>
                      <option value="">Month</option>
                      {months.map(m=><option key={m} value={m}>{m}</option>)}
                    </select>
                    <select value={selYear} onChange={e=>setIntake(e.target.value,selMonth)} style={{flex:1,padding:"9px 8px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",color:"var(--text-primary)",fontSize:13}}>
                      <option value="">Year</option>
                      {years.map(y=><option key={y} value={y}>{y}</option>)}
                    </select>
                  </>);
                })()}
              </div>
            </div>
            <div className="form-group full"><label>Notes</label><textarea value={studentForm.notes||""} onChange={e=>setStudentForm(f=>({...f,notes:e.target.value}))} placeholder="Any additional notes for the school..."/></div>
          </div>
          <hr className="divider"/>
          <FileUpload files={studentForm.documents||[]} onChange={docs=>setStudentForm(f=>({...f,documents:docs}))} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" label="Supporting Documents (Passport, Certificates, etc.)" hint="PDF, Word, Images — up to 5MB each"/>
        </PagePanel>
      )}

      {/* Payment Evidence Modal */}
      {modal === "evidence" && (
        <PagePanel title="Submit Payment Evidence" onClose={()=>setModal(null)} footer={<><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-primary" onClick={submitEvidence}>Submit Evidence</button></>}>
          <div style={{background:"var(--accent-blue-soft,var(--accent-amber-soft))",padding:"10px 14px",borderRadius:8,marginBottom:16,fontSize:13,color:"var(--accent-blue,var(--accent-amber))"}}>
            Evidence will be reviewed by school staff before payment status is updated.
          </div>
          <div className="form-grid">
            <div className="form-group full"><label>Student *</label>
              <select value={evidenceForm.studentId||""} onChange={e=>setEvidenceForm(f=>({...f,studentId:e.target.value}))}>
                <option value="">Select student...</option>
                {myStudents.map(s=><option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Amount (฿) *</label><input type="number" value={evidenceForm.amount||""} onChange={e=>setEvidenceForm(f=>({...f,amount:e.target.value}))}/></div>
            <div className="form-group"><label>Payment Date</label><input type="date" value={evidenceForm.payDate||""} onChange={e=>setEvidenceForm(f=>({...f,payDate:e.target.value}))}/></div>
            <div className="form-group full"><label>Payment Reference</label><input value={evidenceForm.ref||""} onChange={e=>setEvidenceForm(f=>({...f,ref:e.target.value}))} placeholder="e.g. TXN-20260328"/></div>
            <div className="form-group full"><label>Notes</label><textarea value={evidenceForm.notes||""} onChange={e=>setEvidenceForm(f=>({...f,notes:e.target.value}))} placeholder="e.g. Partial payment for semester 1"/></div>
          </div>
          <hr className="divider"/>
          <FileUpload files={evidenceForm.receipt?[evidenceForm.receipt]:[]} onChange={files=>setEvidenceForm(f=>({...f,receipt:files[0]||null}))} accept=".pdf,.jpg,.jpeg,.png" multiple={false} label="Payment Receipt / Slip" hint="Upload receipt — PDF or Image, max 5MB"/>
        </PagePanel>
      )}
    </div>
  );
}


export const AgencyPortalWithBehalf = ({ data, setData, user }) => {
  const [selectedAgencyId, setSelectedAgencyId] = useState("");
  // Filter agencies based on assignedAgencyIds — empty = all
  const agencies = (() => {
    const all = data.agencies || [];
    if ((user.assignedAgencyIds||[]).length > 0) {
      const assigned = new Set(user.assignedAgencyIds);
      return all.filter(a => assigned.has(a.id) || (a.parentId && assigned.has(a.parentId)));
    }
    return all;
  })();

  return (
    <div>
      <div className="page-header">
        <h1>Partner Portal</h1>
        <p>View portal as any partner — select a partner below to act on their behalf</p>
      </div>
      <div style={{background:"rgba(139,92,246,0.08)",border:"1px solid rgba(139,92,246,0.25)",borderRadius:10,padding:"14px 18px",marginBottom:24,display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent-violet)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        <span style={{fontSize:13,color:"var(--text-secondary)",fontWeight:500}}>Act on behalf of:</span>
        <select
          value={selectedAgencyId}
          onChange={e => setSelectedAgencyId(e.target.value)}
          style={{padding:"7px 12px",background:"var(--bg-input)",border:"1px solid var(--border)",borderRadius:7,fontSize:13,color:"var(--text-primary)",fontFamily:"var(--font-body)",minWidth:220}}
        >
          <option value="">— Select a partner —</option>
          {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        {selectedAgencyId && (
          <span style={{fontSize:12,color:"var(--accent-violet)",fontWeight:600,padding:"4px 10px",background:"rgba(139,92,246,0.1)",borderRadius:6}}>
            Viewing as: {agencies.find(a=>a.id===selectedAgencyId)?.name}
          </span>
        )}
      </div>
      {selectedAgencyId ? (
        <AgencyPortalUser
          data={data}
          setData={setData}
          user={{ ...user, role: "agency", agencyId: selectedAgencyId, name: agencies.find(a=>a.id===selectedAgencyId)?.name || "" }}
        />
      ) : (
        <div style={{textAlign:"center",padding:"48px",color:"var(--text-muted)",fontSize:14}}>
          <div style={{fontSize:32,marginBottom:12}}>🏢</div>
          Select a partner above to view their portal, students, and payment details.
        </div>
      )}
    </div>
  );
};
