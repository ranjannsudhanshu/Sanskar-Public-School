import {useEffect,useState} from "react";
import {BookOpen,FileDown,FileUp,RefreshCw,CheckCircle2,Clock3} from "lucide-react";
import api from "../lib/api";
import "./StudentHomework.css";

const accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.txt";
async function download(url,name){const r=await api.get(url,{responseType:"blob"});const objectUrl=URL.createObjectURL(r.data);const a=document.createElement("a");a.href=objectUrl;a.download=name||"homework";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(objectUrl);}
export default function StudentHomework(){
 const [items,setItems]=useState([]),[files,setFiles]=useState({}),[busy,setBusy]=useState(""),[error,setError]=useState(""),[message,setMessage]=useState("");
 const load=async()=>{setError("");try{const r=await api.get("/homework/student");setItems(r.data.homework||[]);}catch(e){setError(e.response?.data?.message||"Homework could not be loaded.");}};
 useEffect(()=>{load();},[]);
 const submit=async h=>{const file=files[h.id];if(!file){setError("Select a file before submitting.");return;}setBusy(h.id);setError("");setMessage("");try{const r=await api.post(`/homework/student/${h.id}/submission`,file,{headers:{"Content-Type":file.type,"X-File-Name":encodeURIComponent(file.name)},timeout:60000});setMessage(r.data.message||"Homework submitted.");setFiles(v=>({...v,[h.id]:null}));await load();}catch(e){setError(e.response?.data?.message||"Homework submission failed. Please try again.");}finally{setBusy("");}};
 return <section className="student-homework">
  <header className="student-homework-heading"><div><span className="dash-eyebrow">YOUR CLASS WORK</span><h2><BookOpen size={23}/> Homework & Assignments</h2><p>View your teacher's homework, download files and submit your completed work.</p></div><button type="button" className="dash-refresh" onClick={load}><RefreshCw size={15}/> Refresh</button></header>
  {error&&<div className="student-homework-alert error">{error}</div>}{message&&<div className="student-homework-alert success">{message}</div>}
  {!items.length?<div className="student-homework-empty">No homework has been published for your class yet.</div>:<div className="student-homework-list">{items.map(h=><article className="student-homework-card" key={h.id}>
   <div className="student-homework-card-top"><div><span className="student-homework-subject">{h.subject}</span><h3>{h.title}</h3><p>By {h.teacher_name||"School Teacher"} · {h.class_name}{h.section_name?" / "+h.section_name:""}</p></div><span className="student-homework-due"><Clock3 size={14}/>{new Date(h.due_date).toLocaleString("en-IN")}</span></div>
   {h.instructions&&<p className="student-homework-instructions">{h.instructions}</p>}
   {h.attachment_name&&<button type="button" className="student-homework-download" onClick={()=>download(`/homework/${h.id}/attachment`,h.attachment_name)}><FileDown size={16}/> Download teacher file · {h.attachment_name}</button>}
   <div className="student-homework-submit"><div><strong>Your Submission</strong>{h.submission_id?<span className={"student-submission-status "+(h.submission_status==="late"?"late":h.submission_status==="reviewed"?"reviewed":"submitted")}>{h.submission_status==="reviewed"?"Reviewed":h.submission_status==="late"?"Submitted Late":"Submitted"}</span>:<span className="student-submission-status pending">Not submitted</span>}</div>
    {h.submission_id&&<p>Submitted: {new Date(h.submitted_at).toLocaleString("en-IN")}</p>}
    {h.submission_file_name&&<p>File: {h.submission_file_name}</p>}
    {h.feedback&&<div className="student-homework-feedback"><strong>Teacher Feedback</strong><p>{h.feedback}</p>{h.marks!==null&&h.marks!==undefined&&<b>Marks: {h.marks}</b>}</div>}
    <div className="student-homework-upload"><label className="student-homework-file"><FileUp size={16}/>{files[h.id]?.name||"Choose completed work"}<input type="file" accept={accept} onChange={e=>setFiles(v=>({...v,[h.id]:e.target.files?.[0]||null}))}/></label><button type="button" onClick={()=>submit(h)} disabled={busy===h.id||!files[h.id]}>{busy===h.id?"Uploading...":h.submission_id?"Resubmit Work":"Submit Homework"}</button></div>
    <small>PDF, DOC, DOCX, JPG, PNG, WebP or TXT · Maximum 15 MB. Resubmitting replaces your previous file.</small>
   </div>
  </article>)}</div>}
 </section>;
}
