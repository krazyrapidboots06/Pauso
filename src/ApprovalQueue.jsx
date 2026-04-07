import { useState } from "react";
import { genId, findStudentByEmail } from "./utils.js";
import { Icon, Badge, PagePanel } from "./components.jsx";

const ApprovalQueue = ({ data, setData, onLog, embedded }) => {
  const queue = data.approvalQueue || [];
  const pending = queue.filter(q => q.status === "pending");
  const reviewed = queue.filter(q => q.status !== "pending");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [rejectNote, setRejectNote] = useState("");

  const openReview = (item, action) => { setSelected({...item, action}); setRejectNote(""); setModal("review"); };

  const confirm = (action) => {
    // Email uniqueness check before approving student
    if (action === "approved" && selected.type === "student" && selected.studentData?.email) {
      const conflict = findStudentByEmail(data.students, selected.studentData.email);
      if (conflict) {
        alert(`Cannot approve: email ${selected.studentData.email} is already used by ${conflict.firstName} ${conflict.lastName} (${conflict.id}). Each student must have a unique email address.`);
        return;
      }
    }

    const now = new Date().toISOString().slice(0,10);
    setData(d => {
      let newQueue = (d.approvalQueue||[]).map(q => q.id === selected.id ? { ...q, status: action, reviewNotes: rejectNote, reviewedAt: now } : q);
      let newStudents = d.students;
      let newFees = d.fees;
      if (action === "approved") {
        if (selected.type === "student") {
          const sd = selected.studentData;
          const newStu = { id: genId("STU"), firstName: sd.firstName, lastName: sd.lastName, email: sd.email||"", phone: sd.phone||"", dob: sd.dob||"", gender: sd.gender||"Male", nationality: sd.nationality||"", passportNumber: sd.passportNumber||"", address: "", programId: sd.programId, intake: sd.intake||"", status: "Active", agencyId: selected.agencyId, enrollDate: now, photo: null, documents: sd.documents||[] };
          newStudents = [...d.students, newStu];
        } else if (selected.type === "payment") {
          const pd = selected.paymentData;
          newFees = (d.fees||[]).map(f => {
            if (f.studentId === selected.studentId && f.status !== "Paid") {
              const paidAmt = Math.min(Number(pd.amount), f.amount - f.paid);
              const newPaid = f.paid + paidAmt;
              return { ...f, paid: newPaid, status: newPaid >= f.amount ? "Paid" : "Partial", paidDate: pd.payDate||now, method: "Partner Evidence" };
            }
            return f;
          });
        }
      }
      return { ...d, approvalQueue: newQueue, students: newStudents, fees: newFees };
    });
    if (onLog) {
      const label = selected.type==="student"
        ? `${selected.studentData?.firstName} ${selected.studentData?.lastName} · email: ${selected.studentData?.email||"—"} · program: ${selected.studentData?.programId||"—"}`
        : `${selected.studentName} · payment ฿${Number(selected.paymentData?.amount||0).toLocaleString()} · method: ${selected.paymentData?.method||"—"}`;
      onLog(`Approval Queue: ${action}`, `${selected.type} from agency ${selected.agencyName} · ${label}${rejectNote?` · Reason: ${rejectNote}`:""}`);
    }
    setModal(null);
  };

  return (
    <div>
      {!modal && (<>
      {!embedded&&<div className="page-header"><h1>Approval Queue</h1><p>Review and approve partner submissions</p></div>}
      <div className="stat-grid">
        <div className="stat-card stat-amber"><div className="label">Pending Review</div><div className="value">{pending.length}</div></div>
        <div className="stat-card stat-blue"><div className="label">New Students</div><div className="value">{pending.filter(q=>q.type==="student").length}</div></div>
        <div className="stat-card stat-violet"><div className="label">Payment Evidence</div><div className="value">{pending.filter(q=>q.type==="payment").length}</div></div>
        <div className="stat-card stat-emerald"><div className="label">Approved Today</div><div className="value">{reviewed.filter(q=>q.status==="approved"&&q.reviewedAt===new Date().toISOString().slice(0,10)).length}</div></div>
      </div>

      {pending.length === 0 ? (
        <div className="card"><div className="empty-state" style={{padding:"3rem"}}><Icon name="check" size={32}/><p style={{marginTop:12,color:"var(--text-muted)"}}>All caught up — no pending submissions</p></div></div>
      ) : (
        <div style={{marginBottom:24}}>
          <div style={{fontSize:13,fontWeight:600,color:"var(--text-secondary)",marginBottom:12}}>Pending ({pending.length})</div>
          {pending.map(q => (
            <div key={q.id} className="card" style={{marginBottom:12}}>
              <div className="card-body" style={{padding:"1rem 1.25rem"}}>
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:16}}>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                      <Badge type={q.type==="student"?"info":"partial"}>{q.type==="student"?"New Student":"Payment Evidence"}</Badge>
                      <span style={{fontSize:12,color:"var(--text-muted)"}}>from {q.partnerName||q.agencyName}</span>
                    </div>
                    <div style={{fontSize:15,fontWeight:500,marginBottom:6}}>
                      {q.type==="student"?`${q.studentData.firstName} ${q.studentData.lastName}`:q.studentName}
                    </div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:16,fontSize:12,color:"var(--text-secondary)"}}>
                      {q.type==="student"?(
                        <>
                          <span>Program: <strong style={{color:"var(--text-primary)"}}>{data.programs?.find(p=>p.id===q.studentData.programId)?.name||q.studentData.programId}</strong></span>
                          {q.studentData.nationality && <span>Nationality: <strong style={{color:"var(--text-primary)"}}>{q.studentData.nationality}</strong></span>}
                          {q.studentData.email && <span>Email: <strong style={{color:"var(--text-primary)"}}>{q.studentData.email}</strong></span>}
                        </>
                      ):(
                        <>
                          <span>Amount: <strong style={{color:"var(--text-primary)"}}>฿{Number(q.paymentData.amount).toLocaleString()}</strong></span>
                          {q.paymentData.ref && <span>Ref: <strong style={{color:"var(--text-primary)"}}>{q.paymentData.ref}</strong></span>}
                          <span>Date: <strong style={{color:"var(--text-primary)"}}>{q.paymentData.payDate}</strong></span>
                        </>
                      )}
                      <span>Submitted: <strong style={{color:"var(--text-primary)"}}>{q.submittedAt}</strong></span>
                    </div>
                    {(q.type==="student"?q.studentData.notes:q.paymentData.notes) && (
                      <div style={{marginTop:8,fontSize:12,color:"var(--text-secondary)"}}>Notes: <span style={{color:"var(--text-primary)"}}>{q.type==="student"?q.studentData.notes:q.paymentData.notes}</span></div>
                    )}
                  </div>
                  <div style={{display:"flex",gap:8,flexShrink:0}}>
                    <button className="btn btn-sm" style={{color:"var(--accent-rose)",borderColor:"rgba(220,38,38,.25)"}} onClick={()=>openReview(q,"rejected")}>Reject</button>
                    <button className="btn btn-sm btn-primary" onClick={()=>openReview(q,"approved")}>Approve</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {reviewed.length > 0 && (
        <div>
          <div style={{fontSize:13,fontWeight:600,color:"var(--text-secondary)",marginBottom:12}}>Reviewed ({reviewed.length})</div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>Type</th><th>Student</th><th>Partner</th><th>Status</th><th>Reviewed</th><th>Notes</th></tr></thead>
            <tbody>{[...reviewed].reverse().map(q=>(
              <tr key={q.id}>
                <td><Badge type={q.type==="student"?"info":"partial"}>{q.type==="student"?"New Student":"Payment"}</Badge></td>
                <td style={{color:"var(--text-primary)",fontWeight:500}}>{q.type==="student"?`${q.studentData.firstName} ${q.studentData.lastName}`:q.studentName}</td>
                <td style={{color:"var(--text-secondary)"}}>{q.agencyName}</td>
                <td><Badge type={q.status==="approved"?"active":"danger"}>{q.status}</Badge></td>
                <td style={{color:"var(--text-muted)",fontSize:12}}>{q.reviewedAt||"—"}</td>
                <td style={{color:"var(--text-muted)",fontSize:12}}>{q.reviewNotes||"—"}</td>
              </tr>
            ))}</tbody>
          </table></div></div>
        </div>
      )}

      </>)}
      {modal === "review" && selected && (
        <PagePanel title={selected.action==="approved"?"Approve Submission":"Reject Submission"} onClose={()=>setModal(null)} footer={<>
          <button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancel</button>
          {selected.action==="approved"
            ? <button className="btn btn-primary" onClick={()=>confirm("approved")}>Confirm Approve</button>
            : <button className="btn" style={{background:"var(--accent-rose)",color:"#fff",border:"none"}} onClick={()=>confirm("rejected")}>Confirm Reject</button>}
        </>}>
          <div style={{background:"var(--bg-surface)",borderRadius:8,padding:"12px 14px",marginBottom:16}}>
            <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>{selected.type==="student"?"New student":"Payment evidence"} from {selected.agencyName}</div>
            <div style={{fontWeight:500}}>{selected.type==="student"?`${selected.studentData.firstName} ${selected.studentData.lastName}`:`${selected.studentName} — ฿${Number(selected.paymentData?.amount||0).toLocaleString()}`}</div>
          </div>
          {selected.action==="rejected" && (
            <div className="form-group"><label>Rejection Reason (optional)</label><textarea value={rejectNote} onChange={e=>setRejectNote(e.target.value)} placeholder="e.g. Missing passport copy, incorrect amount..."/></div>
          )}
          {selected.action==="approved" && selected.type==="student" && (
            <div style={{fontSize:13,color:"var(--text-secondary)"}}>Approving will create a new student record with Active status and auto-assign to {selected.agencyName}.</div>
          )}
          {selected.action==="approved" && selected.type==="payment" && (
            <div style={{fontSize:13,color:"var(--text-secondary)"}}>Approving will update the student's fee payment status to reflect ฿{Number(selected.paymentData?.amount||0).toLocaleString()} received.</div>
          )}
        </PagePanel>
      )}
    </div>
  );
};


export default ApprovalQueue;
