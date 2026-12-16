import {useEffect,useState} from "react";
import {Award,Save,RefreshCw,Pencil,Trash2,X,Plus,Minus,Printer} from "lucide-react";
import api from "../lib/api";
import { printSchoolReport } from "../lib/printSchoolReport";
import "./AccountManagement.css";
import "./ExamResultsManagement.css";

const blankSubject=()=>({subject:"",maximum_marks:"100",obtained_marks:"",remarks:""});
const blank={student_id:"",examination_name:"",academic_year:"2026-27",exam_date:"",subjects:[blankSubject()]};

export default function ExamResultsManagement(){
 const [students,setStudents]=useState([]),[results,setResults]=useState([]),[form,setForm]=useState(blank),[editingId,setEditingId]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const load=async()=>{setError("");try{const r=await api.get("/school-management/results");setStudents(r.data.students||[]);setResults(r.data.results||[]);}catch(e){setError(e.response?.data?.message||"Could not load examination results. Check results.manage permission.");}};
 useEffect(()=>{load();},[]);
 const updateSubject=(index,key,value)=>setForm(current=>({...current,subjects:current.subjects.map((s,i)=>i===index?{...s,[key]:value}:s)}));
 const save=async e=>{
  e.preventDefault();setBusy(true);setError("");setMessage("");
  try{
   if(editingId){
    const s=form.subjects[0];
    await api.put("/school-management/results/"+editingId,{...form,subject:s.subject,maximum_marks:Number(s.maximum_marks),obtained_marks:Number(s.obtained_marks),remarks:s.remarks});
    setMessage("Result updated successfully.");
   }else{
    const payload={student_id:form.student_id,examination_name:form.examination_name,academic_year:form.academic_year,exam_date:form.exam_date||null,subjects:form.subjects.map(s=>({...s,maximum_marks:Number(s.maximum_marks),obtained_marks:Number(s.obtained_marks)}))};
    await api.post("/school-management/results/bulk",payload);
    setMessage("All subject results saved successfully.");
   }
   setForm(blank);setEditingId(null);await load();
  }catch(e){setError(e.response?.data?.message||"Could not save examination results.");}
  finally{setBusy(false);}
 };
 const edit=r=>{setForm({student_id:r.student_id,examination_name:r.examination_name,academic_year:r.academic_year,exam_date:r.exam_date?.slice(0,10)||"",subjects:[{subject:r.subject,maximum_marks:String(r.maximum_marks),obtained_marks:String(r.obtained_marks),remarks:r.remarks||""}]});setEditingId(r.id);window.scrollTo({top:0,behavior:"smooth"});};
 const remove=async id=>{if(!window.confirm("Delete this examination result?"))return;try{await api.delete("/school-management/results/"+id);setMessage("Result deleted.");await load();}catch(e){setError(e.response?.data?.message||"Could not delete result.");}};
 const cancelEdit=()=>{setForm(blank);setEditingId(null);};
 const printReportCard = selected => {
  const rows=results.filter(item=>item.student_id===selected.student_id&&item.examination_id===selected.examination_id);
  const total=rows.reduce((sum,item)=>sum+Number(item.obtained_marks||0),0);
  const maximum=rows.reduce((sum,item)=>sum+Number(item.maximum_marks||0),0);
  const percentage=maximum?((total*100)/maximum).toFixed(1):"0.0";
  const esc=value=>String(value??"—").replace(/[&<>"\']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","\'":"&#39;"}[ch]));
  const details='<table class="student-details"><tbody><tr><td><b>Student:</b> '+esc(selected.full_name)+'</td><td><b>Father / Guardian:</b> '+esc(selected.guardian_name)+'</td></tr><tr><td><b>Admission No.:</b> '+esc(selected.admission_number)+'</td><td><b>Roll No.:</b> '+esc(selected.roll_number)+'</td></tr><tr><td><b>Class:</b> '+esc([selected.class_name,selected.section_name].filter(Boolean).join(" / ")) +'</td><td><b>Academic Session:</b> '+esc(selected.academic_year)+'</td></tr><tr><td colspan="2"><b>Examination:</b> '+esc(selected.examination_name)+' &nbsp; <b>Date:</b> '+esc(selected.exam_date?new Date(selected.exam_date).toLocaleDateString("en-IN"):"—")+'</td></tr></tbody></table>';
  const table='<table class="report-table"><thead><tr><th>Sr. No.</th><th>Subject</th><th>Teacher</th><th>Maximum Marks</th><th>Marks Obtained</th><th>Percentage</th><th>Remarks</th></tr></thead><tbody>'+rows.map((item,index)=>'<tr><td>'+(index+1)+'</td><td>'+esc(item.subject)+'</td><td>'+esc(item.teacher_name||'—')+'</td><td>'+esc(item.maximum_marks)+'</td><td>'+esc(item.obtained_marks)+'</td><td>'+esc(item.percentage)+'%</td><td>'+esc(item.remarks)+'</td></tr>').join("")+'<tr><th colspan="2">TOTAL</th><th>'+maximum+'</th><th>'+total+'</th><th>'+percentage+'%</th><th></th></tr></tbody></table>';
  const summary='<div class="summary"><div><span>Total Marks</span><strong>'+total+' / '+maximum+'</strong></div><div><span>Percentage</span><strong>'+percentage+'%</strong></div><div><span>Subjects</span><strong>'+rows.length+'</strong></div></div>';
  printSchoolReport("STUDENT PROGRESS REPORT",details+summary+table+'<p class="report-notes">Result is prepared from marks entered in the school ERP.</p>');
 };
 return <section className="account-panel exam-results-management">
  <div className="account-heading"><div><span className="dash-eyebrow">ACADEMIC MANAGEMENT</span><h2><Award size={23}/> Examination Results</h2><p>Enter every subject for one student and save the complete exam result together.</p></div><button className="account-secondary" onClick={load}><RefreshCw size={15}/> Refresh</button></div>
  {error&&<div className="account-alert error">{error}</div>}{message&&<div className="account-alert success">{message}</div>}
  <form className="account-form" onSubmit={save}>
   <h3>{editingId?"Edit Subject Result":"Add Complete Student Result"}</h3>
   <div className="account-fields">
    <label>Student<select required disabled={Boolean(editingId)} value={form.student_id} onChange={e=>setForm({...form,student_id:e.target.value})}><option value="">Select student</option>{students.map(s=><option key={s.id} value={s.id}>{s.full_name} · {s.admission_number}{s.class_name?" · "+s.class_name:""}</option>)}</select></label>
    <label>Examination Name<input required value={form.examination_name} onChange={e=>setForm({...form,examination_name:e.target.value})} placeholder="Annual Examination"/></label>
    <label>Academic Year<input required value={form.academic_year} onChange={e=>setForm({...form,academic_year:e.target.value})}/></label>
    <label>Exam Date<input type="date" value={form.exam_date} onChange={e=>setForm({...form,exam_date:e.target.value})}/></label>
   </div>
   <div className="exam-subject-heading"><div><h3>Subject-wise Marks</h3><p>Add all subjects below, then save once.</p></div>{!editingId&&<button type="button" className="account-secondary" onClick={()=>setForm({...form,subjects:[...form.subjects,blankSubject()]})}><Plus size={15}/> Add Subject</button>}</div>
   <div className="exam-subject-list">{form.subjects.map((s,i)=><div className="exam-subject-row" key={i}>
    <label>Subject<input required value={s.subject} placeholder="Mathematics" onChange={e=>updateSubject(i,"subject",e.target.value)}/></label>
    <label>Maximum Marks<input required type="number" min="1" max="10000" value={s.maximum_marks} onChange={e=>updateSubject(i,"maximum_marks",e.target.value)}/></label>
    <label>Obtained Marks<input required type="number" min="0" max={s.maximum_marks} value={s.obtained_marks} onChange={e=>updateSubject(i,"obtained_marks",e.target.value)}/></label>
    <label>Remarks<input value={s.remarks} onChange={e=>updateSubject(i,"remarks",e.target.value)} placeholder="Optional"/></label>
    {!editingId&&<button type="button" className="exam-remove-subject" title="Remove subject" disabled={form.subjects.length===1} onClick={()=>setForm({...form,subjects:form.subjects.filter((_,index)=>index!==i)})}><Minus size={17}/></button>}
   </div>)}</div>
   <div className="exam-form-actions"><button className="account-primary" disabled={busy}><Save size={16}/>{busy?"Saving...":editingId?"Update Subject Result":"Save All Subject Results"}</button>{editingId&&<button type="button" className="account-secondary" onClick={cancelEdit}><X size={15}/> Cancel</button>}</div>
  </form>
  <div className="exam-results-table"><h3>Saved Results ({results.length})</h3>{results.length?<div className="account-table-wrap"><table className="account-table"><thead><tr><th>Student</th><th>Admission No.</th><th>Exam</th><th>Subject</th><th>Teacher</th><th>Marks</th><th>Percentage</th><th>Actions</th></tr></thead><tbody>{results.map(r=><tr key={r.id}><td>{r.full_name}</td><td>{r.admission_number}</td><td>{r.examination_name}<small>{r.academic_year}</small></td><td>{r.subject}</td><td>{r.teacher_name||"—"}</td><td>{r.obtained_marks} / {r.maximum_marks}</td><td>{r.percentage}%</td><td><button className="account-secondary" onClick={()=>printReportCard(r)}><Printer size={14}/> Print</button> <button className="account-secondary" onClick={()=>edit(r)}><Pencil size={14}/> Edit</button> <button className="account-secondary exam-delete" onClick={()=>remove(r.id)}><Trash2 size={14}/> Delete</button></td></tr>)}</tbody></table></div>:<p className="account-empty">No examination results have been added yet.</p>}</div>
 </section>;
}
