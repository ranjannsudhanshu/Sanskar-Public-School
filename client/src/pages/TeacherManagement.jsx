import { useEffect, useState } from "react";
import { Plus, Users, UserPlus, BookOpen, Trash2, Copy, RefreshCw, Camera, UserRound } from "lucide-react";
import api from "../lib/api";
import "./TeacherManagement.css";

const empty={full_name:"",email:"",phone:"",qualification:"",subject:"",joining_date:"",class_id:"",section_id:"",assignment_subject:""};

function TeacherPhoto({userId,hasPhoto,name}){
 const [src,setSrc]=useState("");
 useEffect(()=>{
  let active=true,objectUrl="";
  if(hasPhoto&&userId){api.get(`/profile-photos/users/${userId}`,{responseType:"blob"}).then(r=>{if(!active)return;objectUrl=URL.createObjectURL(r.data);setSrc(objectUrl);}).catch(()=>setSrc("")); }
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[userId,hasPhoto]);
 return <div className="teacher-photo">{src?<img src={src} alt={name||"Teacher profile"}/>:<UserRound size={27}/>}</div>;
}

export default function TeacherManagement(){
 const [teachers,setTeachers]=useState([]),[classes,setClasses]=useState([]),[sections,setSections]=useState([]);
 const [form,setForm]=useState(empty),[photo,setPhoto]=useState(null),[initialAssignments,setInitialAssignments]=useState([{class_id:"",section_id:"",subject:""}]),[assign,setAssign]=useState({}),[credentials,setCredentials]=useState(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const load=async()=>{setError("");try{const [t,c]=await Promise.all([api.get("/teachers"),api.get("/teachers/classes")]);setTeachers(t.data.teachers||[]);setClasses(c.data.classes||[]);setSections(c.data.sections||[]);}catch(e){setError(e.response?.data?.message||"Teacher information could not be loaded. Check teachers.view permission.");}};
 useEffect(()=>{load();},[]);
 const create=async e=>{e.preventDefault();setBusy(true);setError("");setMessage("");setCredentials(null);try{
  const assignments=initialAssignments.filter(a=>a.class_id||a.section_id||a.subject.trim());
  if(assignments.some(a=>!a.class_id||!a.subject.trim())){setError("For every assignment, select a class and enter its subject. Remove unused rows.");setBusy(false);return;}
  if(assignments.length>20){setError("A teacher can have at most 20 initial assignments.");setBusy(false);return;}
  const payload={full_name:form.full_name,email:form.email,phone:form.phone,qualification:form.qualification,subject:form.subject,joining_date:form.joining_date,assignments};
  const r=await api.post("/teachers",payload);setCredentials(r.data.credentials);
  if(photo){try{await api.post(`/profile-photos/users/${r.data.teacher.id}`,photo,{headers:{"Content-Type":photo.type},timeout:60000});setMessage("Teacher account, class assignment and profile photo saved.");}catch(photoError){setMessage("Teacher account created, but photo upload failed. Upload it from the teacher card below.");}}
  else setMessage("Teacher login created. Save the temporary password now.");
  setForm(empty);setPhoto(null);setInitialAssignments([{class_id:"",section_id:"",subject:""}]);await load();
 }catch(e){setError(e.response?.data?.message||"Teacher account could not be created.");}finally{setBusy(false);}};
 const uploadTeacherPhoto=async(t,file)=>{if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setError("Choose a JPG, PNG or WebP image.");return;}if(file.size>5*1024*1024){setError("Teacher photo must be 5 MB or smaller.");return;}setBusy(true);setError("");try{await api.post(`/profile-photos/users/${t.user_id}`,file,{headers:{"Content-Type":file.type},timeout:60000});setMessage("Teacher profile photo updated.");await load();}catch(e){setError(e.response?.data?.message||"Teacher photo could not be uploaded.");}finally{setBusy(false);}};
 const changeAssign=(id,key,value)=>setAssign(v=>({...v,[id]:{class_id:"",section_id:"",subject:"",...(v[id]||{}),[key]:value}}));
 const addAssignment=async id=>{const a=assign[id]||{};if(!a.class_id||!a.subject?.trim()){setError("Select a class and enter a subject.");return;}setBusy(true);setError("");setMessage("");try{await api.post(`/teachers/${id}/assignments`,{class_id:a.class_id,section_id:a.section_id||null,subject:a.subject});setMessage("Class assignment added.");setAssign(v=>({...v,[id]:{class_id:"",section_id:"",subject:""}}));await load();}catch(e){setError(e.response?.data?.message||"Could not assign class.");}finally{setBusy(false);}};
 const remove=async(t,a)=>{if(!window.confirm("Disable this teacher assignment?"))return;setBusy(true);try{await api.delete(`/teachers/${t.teacher_id}/assignments/${a.id}`);setMessage("Assignment disabled.");await load();}catch(e){setError(e.response?.data?.message||"Could not disable assignment.");}finally{setBusy(false);}};
 return <section className="teacher-management">
  <header className="teacher-management-heading"><div><span className="dash-eyebrow">STAFF ACCESS CONTROL</span><h2><Users size={23}/> Teacher Management</h2><p>Create teacher login accounts, upload profile photos and assign classes, sections and subjects.</p></div><button type="button" className="dash-refresh" onClick={load}><RefreshCw size={15}/> Refresh</button></header>
  {error&&<div className="teacher-alert error">{error}</div>}{message&&<div className="teacher-alert success">{message}</div>}
  {credentials&&<div className="teacher-credentials"><h3>New Teacher Login Credentials</h3><p>Share these securely. The teacher must change the temporary password after first login.</p><div><span>User ID</span><strong>{credentials.user_id}</strong><button type="button" onClick={()=>navigator.clipboard?.writeText(credentials.user_id)}><Copy size={14}/> Copy</button></div><div><span>Temporary Password</span><strong>{credentials.temporary_password}</strong><button type="button" onClick={()=>navigator.clipboard?.writeText(credentials.temporary_password)}><Copy size={14}/> Copy</button></div></div>}
  <form className="teacher-create-form" onSubmit={create}><h3><UserPlus size={18}/> Create Teacher Account</h3><div className="teacher-form-grid">
   <label>Full Name *<input required value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
   <label>Email *<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
   <label>Phone<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
   <label>Qualification<input value={form.qualification} onChange={e=>setForm({...form,qualification:e.target.value})}/></label>
   <label>Primary Subject<input value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})}/></label>
   <label>Joining Date<input type="date" value={form.joining_date} onChange={e=>setForm({...form,joining_date:e.target.value})}/></label>
   <div className="teacher-initial-assignments">
    <div className="teacher-assignment-title"><strong>Initial Class / Subject Assignments</strong><button type="button" className="teacher-secondary" onClick={()=>setInitialAssignments(v=>v.length<20?[...v,{class_id:"",section_id:"",subject:""}]:v)} disabled={initialAssignments.length>=20}><Plus size={14}/> Add another class</button></div>
    {initialAssignments.map((a,index)=><div className="teacher-initial-assignment-row" key={index}>
     <label>Class<select value={a.class_id} onChange={e=>setInitialAssignments(v=>v.map((item,i)=>i===index?{...item,class_id:e.target.value,section_id:""}:item))}><option value="">Select class</option>{classes.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
     <label>Section<select value={a.section_id} disabled={!a.class_id} onChange={e=>setInitialAssignments(v=>v.map((item,i)=>i===index?{...item,section_id:e.target.value}:item))}><option value="">All sections</option>{sections.filter(s=>s.class_id===a.class_id).map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
     <label>Subject<input value={a.subject} onChange={e=>setInitialAssignments(v=>v.map((item,i)=>i===index?{...item,subject:e.target.value}:item))} placeholder="e.g. Mathematics"/></label>
     {initialAssignments.length>1&&<button type="button" className="exam-remove-subject" onClick={()=>setInitialAssignments(v=>v.filter((_,i)=>i!==index))} aria-label="Remove assignment">×</button>}
    </div>)}
    <small>Assign one teacher to multiple classes, sections and subjects. You can add more assignments later.</small>
   </div>
   <label className="teacher-photo-input">Teacher Profile Photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><small>JPG, PNG or WebP · max 5 MB</small></label>
  </div>{photo&&<p className="teacher-photo-selected"><Camera size={15}/>{photo.name}</p>}<button className="teacher-primary" disabled={busy}><Plus size={16}/> {busy?"Please wait...":"Create Teacher Login"}</button></form>
  <div className="teacher-list-heading"><h3>Teacher Accounts</h3><span>{teachers.length} accounts</span></div>
  {teachers.length===0?<p className="teacher-empty">No teacher login accounts created yet.</p>:<div className="teacher-list">{teachers.map(t=><article className="teacher-card" key={t.teacher_id}>
   <div className="teacher-card-head"><div className="teacher-card-identity"><TeacherPhoto userId={t.user_id} hasPhoto={t.has_photo} name={t.full_name}/><div><h3>{t.full_name}</h3><p>{t.employee_number} · {t.email}</p><label className="teacher-photo-upload"><Camera size={13}/> {t.has_photo?"Change photo":"Add photo"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>uploadTeacherPhoto(t,e.target.files?.[0])}/></label></div></div><span className={t.account_status==="active"?"teacher-status active":"teacher-status"}>{t.account_status}</span></div>
   <p className="teacher-meta">{[t.qualification,t.subject].filter(Boolean).join(" · ")||"Teacher profile"}</p>
   <div className="teacher-assignment-list"><strong>Assigned Classes</strong>{(t.assignments||[]).filter(a=>a.is_active).length? t.assignments.filter(a=>a.is_active).map(a=><div className="teacher-assignment-row" key={a.id}><span>{a.class_name}{a.section_name?" · "+a.section_name:" · All sections"} — {a.subject}</span><button type="button" onClick={()=>remove(t,a)} disabled={busy} aria-label="Disable assignment"><Trash2 size={14}/></button></div>):<p>No classes assigned.</p>}</div>
   <div className="teacher-assign-form"><strong><BookOpen size={16}/> Assign Another Class / Subject</strong><div className="teacher-form-grid">
    <label>Class<select value={assign[t.teacher_id]?.class_id||""} onChange={e=>changeAssign(t.teacher_id,"class_id",e.target.value)}><option value="">Select class</option>{classes.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
    <label>Section<select value={assign[t.teacher_id]?.section_id||""} onChange={e=>changeAssign(t.teacher_id,"section_id",e.target.value)}><option value="">All sections</option>{sections.filter(s=>s.class_id===assign[t.teacher_id]?.class_id).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label>Subject<input value={assign[t.teacher_id]?.subject||""} onChange={e=>changeAssign(t.teacher_id,"subject",e.target.value)} placeholder="e.g. Mathematics"/></label>
   </div><button type="button" className="teacher-secondary" disabled={busy} onClick={()=>addAssignment(t.teacher_id)}><Plus size={15}/> Add Assignment</button></div>
  </article>)}</div>}
 </section>;
}
