import { useEffect, useMemo, useState } from "react";
import {
  GraduationCap, UserPlus, RefreshCw, Copy, CheckCircle2, AlertCircle,
  Eye, Search, X, CalendarCheck, Wallet, Award, UserRound, FileText, Camera, Upload
} from "lucide-react";
import api from "../lib/api";
import PrivatePhoto from "../components/PrivatePhoto";
import "./AccountManagement.css";

const emptyForm = {
  full_name:"", email:"", phone:"", admission_number:"", roll_number:"",
  date_of_birth:"", gender:"", address:"", guardian_name:"", guardian_phone:"",
  class_id:"", section_id:"", admission_date:""
};
const date = value => value ? new Date(value).toLocaleDateString("en-IN") : "Not provided";
const money = value => new Intl.NumberFormat("en-IN", { style:"currency", currency:"INR", maximumFractionDigits:0 }).format(Number(value || 0));

export default function StudentManagement({ canCreate = false, canManage = canCreate }) {
  const [students,setStudents]=useState([]);
  const [classes,setClasses]=useState([]);
  const [classesError,setClassesError]=useState("");
  const [form,setForm]=useState(emptyForm);
  const [open,setOpen]=useState(false);
  const [credentials,setCredentials]=useState(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState(null);
  const [profileLoading,setProfileLoading]=useState(false);
  const [editingId,setEditingId]=useState(null);
  const [recordView,setRecordView]=useState("active");
  const [photoVersion,setPhotoVersion]=useState(0);

  const load=async()=>{
    setLoading(true);setError("");
    try{const r=await api.get("/students");setStudents(r.data.students||[]);}
    catch(e){setError(e.response?.data?.message||"Could not load student records.");}
    finally{setLoading(false);}
  };
  useEffect(()=>{
    load();
    api.get("/students/meta/classes").then(r=>{setClasses(r.data.classes||[]);setClassesError("");}).catch(e=>{setClasses([]);setClassesError(e.response?.data?.message||"Class and section list could not be loaded. Check students.view permission and class setup.");});
  },[]);

  const visibleStudents=useMemo(()=>{
    const q=search.trim().toLowerCase();
    if(!q)return students;
    return students.filter(s=>[s.full_name,s.admission_number,s.login_id,s.email,s.class_name,s.guardian_name].some(v=>String(v||"").toLowerCase().includes(q)));
  },[students,search]);

  const filteredStudents=useMemo(()=>visibleStudents.filter(s=>recordView==="active"?s.status==="active":s.status===recordView),[visibleStudents,recordView]);
  const groupedStudents=useMemo(()=>{
    const groups=[];
    for(const schoolClass of classes){
      const sections=schoolClass.sections?.length?schoolClass.sections:[{id:"",name:"No Section"}];
      for(const section of sections){
        const groupStudents=filteredStudents.filter(student=>student.class_id===schoolClass.id&&(section.id?student.section_id===section.id:!student.section_id));
        groups.push({key:`${schoolClass.id}-${section.id||"none"}`,label:`${schoolClass.name} / ${section.name}`,classId:schoolClass.id,sectionId:section.id||"",students:groupStudents});
      }
    }
    const unassigned=filteredStudents.filter(student=>!student.class_id);
    if(unassigned.length)groups.push({key:"unassigned",label:"Class Not Assigned",classId:"",sectionId:"",students:unassigned});
    return groups;
  },[classes,filteredStudents]);
  const uploadStudentPhoto=async(student,file)=>{
    if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){setError("Choose a JPG, PNG or WebP photo up to 5 MB.");return;}
    setError("");setNotice("");
    try{await api.post(`/profile-photos/students/${student.id}`,file,{headers:{"Content-Type":file.type}});setNotice(`Photo updated for ${student.full_name}.`);setPhotoVersion(v=>v+1);await load();}
    catch(e){setError(e.response?.data?.message||"Could not upload student photo.");}
  };
  const removeStudentPhoto=async(student)=>{
    if(!window.confirm(`Remove ${student.full_name}'s photo?`))return;
    try{await api.delete(`/profile-photos/students/${student.id}`);setNotice("Student photo removed.");await load();}
    catch(e){setError(e.response?.data?.message||"Could not remove student photo.");}
  };
  const create=async(e)=>{
    e.preventDefault();setSaving(true);setError("");setNotice("");setCredentials(null);
    try{
      const payload={...form,class_id:form.class_id||null,section_id:form.section_id||null};
      const r=editingId?await api.put(`/students/${editingId}`,payload):await api.post("/students",payload);
      setCredentials(r.data.credentials||null);
      setNotice(editingId?"Student details updated successfully.":"Student account created. Save the credentials securely; the temporary password is shown only once.");
      setForm(emptyForm);setEditingId(null);setOpen(false);await load();
    }catch(e){setError(e.response?.data?.message||"Could not create student account.");}
    finally{setSaving(false);}
  };
  const copy=async(value)=>{
    try{await navigator.clipboard.writeText(value);setNotice("Copied to clipboard.");}
    catch{setNotice("Please select and copy the credential manually.");}
  };
  const viewProfile=async(student)=>{
    setSelected({loading:true,student});
    setProfileLoading(true);
    try{const r=await api.get(`/students/${student.id}/profile`);setSelected(r.data);}
    catch(e){setSelected(null);setError(e.response?.data?.message||"Could not load the complete student profile.");}
    finally{setProfileLoading(false);}
  };

  return <section className="account-panel student-management">
    <div className="account-heading">
      <div><span className="dash-eyebrow">{canManage?"ADMIN & SUPER ADMIN CONTROL":"STUDENT RECORDS"}</span>
        <h2><GraduationCap size={23}/> Student Management</h2>
        <p>Manage student admission details and view academic, attendance and fee records.</p>
      </div>
      {canManage&&<button className="account-primary" onClick={()=>{setOpen(v=>!v);setEditingId(null);setForm(emptyForm);setCredentials(null);}}>
        <UserPlus size={17}/>{open?"Close Form":"Add Student"}
      </button>}
    </div>

    {error&&<div className="account-alert error"><AlertCircle size={17}/>{error}</div>}
    {notice&&<div className="account-alert success"><CheckCircle2 size={17}/>{notice}</div>}

    {credentials&&<div className="credential-card">
      <h3>New Student Login Credentials</h3>
      <p>Give these credentials to the student or parent. Student must change the temporary password after first login.</p>
      <div><span>User ID</span><strong>{credentials.user_id}</strong><button onClick={()=>copy(credentials.user_id)}><Copy size={15}/> Copy</button></div>
      <div><span>Temporary Password</span><strong>{credentials.temporary_password}</strong><button onClick={()=>copy(credentials.temporary_password)}><Copy size={15}/> Copy</button></div>
    </div>}

    {open&&canManage&&<form className="account-form" onSubmit={create}>
      <h3>{editingId?"Update Student Details":"Create Student Account"}</h3>
      <h4>Personal & Admission Details</h4>
      {classesError&&<div className="account-alert error">{classesError}</div>}
      <div className="account-fields">
        <label>Student Full Name<input required minLength="2" maxLength="150" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
        <label>Student Email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label>Phone Number<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>Admission Number<input required value={form.admission_number} onChange={e=>setForm({...form,admission_number:e.target.value})}/></label>
        <label>Roll Number<input value={form.roll_number} onChange={e=>setForm({...form,roll_number:e.target.value})}/></label>
        <label>Class<select required value={form.class_id} onChange={e=>setForm({...form,class_id:e.target.value,section_id:""})}><option value="">Select class</option>{classes.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Section<select required={Boolean(classes.find(item=>item.id===form.class_id)?.sections?.length)} value={form.section_id} disabled={!form.class_id} onChange={e=>setForm({...form,section_id:e.target.value})}><option value="">Select section</option>{(classes.find(item=>item.id===form.class_id)?.sections||[]).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Admission Date<input type="date" value={form.admission_date||""} onChange={e=>setForm({...form,admission_date:e.target.value})}/></label>
        <label>Date of Birth<input type="date" value={form.date_of_birth} onChange={e=>setForm({...form,date_of_birth:e.target.value})}/></label>
        <label>Gender<select value={form.gender} onChange={e=>setForm({...form,gender:e.target.value})}><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option></select></label>
      </div>
      <h4>Parent / Guardian Details</h4>
      <div className="account-fields">
        <label>Guardian Name<input value={form.guardian_name} onChange={e=>setForm({...form,guardian_name:e.target.value})}/></label>
        <label>Guardian Phone<input value={form.guardian_phone} onChange={e=>setForm({...form,guardian_phone:e.target.value})}/></label>
        <label className="account-wide">Full Address<textarea rows="3" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
      </div>
      <p className="account-help">Select the class and section during admission. Login ID and temporary password are generated automatically. Login ID and temporary password are generated automatically.</p>
      <button className="account-primary" disabled={saving}>{saving?(editingId?"Updating...":"Creating..."):(editingId?"Save Student Changes":"Create Student & Generate Login")}</button>
    </form>}

    <div className="account-table-head">
      <div><h3>Student Records ({visibleStudents.length})</h3><p className="account-help">Open a student profile to see attendance, fees and examination results.</p></div>
      <button className="account-secondary" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button>
    </div>
    <div className="student-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name, admission no., login ID, email or class..."/></div>
    <div className="student-record-switch">
      <button className={recordView==="active"?"selected":""} onClick={()=>setRecordView("active")}>Active Students ({students.filter(s=>s.status==="active").length})</button>
      <button className={recordView==="inactive"?"selected":""} onClick={()=>setRecordView("inactive")}>Inactive Students ({students.filter(s=>s.status==="inactive").length})</button>
      <button className={recordView==="transferred"?"selected":""} onClick={()=>setRecordView("transferred")}>Transferred ({students.filter(s=>s.status==="transferred").length})</button>
    </div>
    {loading?<p className="account-muted">Loading students...</p>:filteredStudents.length===0?<p className="account-empty">{recordView==="active"?"No active students found.":recordView==="inactive"?"No inactive students found.":"No transferred students found."}</p>:
      <div className="student-class-groups">{groupedStudents.map(group=><section className="student-class-group" key={group.key}>
        <header><div><h3>{group.label}</h3><span>{group.students.length} student{group.students.length===1?"":"s"}</span></div>{canManage&&<button type="button" className="student-add-class" onClick={()=>{setForm({...emptyForm,class_id:group.classId,section_id:group.sectionId});setEditingId(null);setOpen(true);setCredentials(null);window.scrollTo({top:0,behavior:"smooth"});}}>+ Add to this class</button>}</header>
        {group.students.length===0?<p className="account-empty">No {recordView} students in this section yet. Use “Add to this class” to admit a student.</p>:<div className="account-table-wrap"><table className="account-table"><thead><tr>
          <th>Photo</th><th>Admission No.</th><th>Student Name</th><th>Login ID</th><th>Guardian Phone</th><th>Admission Date</th><th>Status</th><th>Actions</th>
        </tr></thead><tbody>{group.students.map(s=><tr key={s.id}>
          <td><PrivatePhoto endpoint={s.has_photo?`/profile-photos/students/${s.id}`:null} name={s.full_name} refreshKey={photoVersion}/></td>
          <td>{s.admission_number}</td><td><strong>{s.full_name}</strong></td><td>{s.login_id}</td>
          <td>{s.guardian_phone||"—"}</td><td>{date(s.admission_date)}</td>
          <td><span className={`account-status ${s.status}`}>{s.status}</span></td>
          <td><div className="student-row-actions">
            <label className="account-secondary student-view-button student-photo-upload"><Camera size={15}/>{s.has_photo?"Change Photo":"Add Photo"}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>uploadStudentPhoto(s,e.target.files?.[0])}/></label>
            {s.has_photo&&<button className="account-secondary student-view-button" onClick={()=>removeStudentPhoto(s)}>Remove Photo</button>}
            {canManage&&<><button className="account-secondary student-view-button" onClick={()=>{setForm({full_name:s.full_name||"",email:s.email||"",phone:s.phone||"",admission_number:s.admission_number||"",roll_number:s.roll_number||"",date_of_birth:s.date_of_birth?.slice(0,10)||"",gender:s.gender||"",address:s.address||"",guardian_name:s.guardian_name||"",guardian_phone:s.guardian_phone||"",class_id:s.class_id||"",section_id:s.section_id||"",admission_date:s.admission_date?.slice(0,10)||""});setEditingId(s.id);setOpen(true);setCredentials(null);window.scrollTo({top:0,behavior:"smooth"});}}><UserRound size={15}/> Edit</button>
            <button className="account-secondary student-view-button" onClick={async()=>{if(window.confirm(s.status==="active"?"Deactivate this student account? The record and fee history will be retained.":"Reactivate this student account?")){try{await api.patch(`/students/${s.id}/status`,{status:s.status==="active"?"inactive":"active"});setNotice(s.status==="active"?"Student account deactivated.":"Student account reactivated.");await load();}catch(e){setError(e.response?.data?.message||"Could not update student status.");}}}}><X size={15}/> {s.status==="active"?"Deactivate":"Reactivate"}</button></>}
            <button className="account-secondary student-view-button" onClick={()=>viewProfile(s)}><Eye size={15}/> View</button>
          </div></td>
        </tr>)}</tbody></table></div>}
      </section>)}</div>
    }

    {selected&&<div className="student-profile-backdrop" onClick={()=>setSelected(null)}>
      <section className="student-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div className="student-profile-heading"><PrivatePhoto endpoint={selected.student?.has_photo?`/profile-photos/students/${selected.student.id}`:null} name={selected.student?.full_name||"Student"}/><div><span className="dash-eyebrow">STUDENT COMPLETE RECORD</span><h2>{selected.student?.full_name||"Student Profile"}</h2><p>Admission No. {selected.student?.admission_number||"—"}</p></div></div><button className="student-close" onClick={()=>setSelected(null)} aria-label="Close profile"><X/></button></header>
        {profileLoading||selected.loading?<p className="account-muted">Loading complete student profile...</p>:selected.student&&<>
          <div className="student-profile-grid">
            <article><UserRound/><span>Personal & Contact</span><strong>{selected.student.full_name}</strong><small>Email: {selected.student.email||"—"}</small><small>Phone: {selected.student.phone||"—"}</small><small>Date of birth: {date(selected.student.date_of_birth)}</small><small>Gender: {selected.student.gender||"—"}</small><small>Address: {selected.student.address||"Not provided"}</small></article>
            <article><GraduationCap/><span>Admission & Class</span><strong>{selected.student.admission_number}</strong><small>Roll number: {selected.student.roll_number||"—"}</small><small>Class: {selected.student.class_name||"Not assigned"}</small><small>Section: {selected.student.section_name||"Not assigned"}</small><small>Admission date: {date(selected.student.admission_date)}</small><small>Login ID: {selected.student.login_id}</small><small>Account: {selected.student.account_status||selected.student.status}</small></article>
            <article><UserRound/><span>Parent / Guardian</span><strong>{selected.student.guardian_name||"Not provided"}</strong><small>Guardian phone: {selected.student.guardian_phone||"—"}</small><small>Student address: {selected.student.address||"—"}</small></article>
          </div>

          <div className="student-summary-grid">
            <article><CalendarCheck/><span>Attendance</span><strong>{selected.access?.attendance?`${selected.attendance?.summary?.attendance_percentage||0}%`:"Restricted"}</strong><small>{selected.access?.attendance?`${selected.attendance?.summary?.present_days||0} present / ${selected.attendance?.summary?.total_days||0} marked days`:"Attendance permission required"}</small></article>
            <article><Wallet/><span>Fee Balance</span><strong>{selected.access?.fees?money(selected.fees?.summary?.balance_fees):"Restricted"}</strong><small>{selected.access?.fees?`Paid: ${money(selected.fees?.summary?.paid_fees)} · Total: ${money(selected.fees?.summary?.total_fees)}`:"Fee permission required"}</small></article>
            <article><Award/><span>Exam Records</span><strong>{selected.access?.results?(selected.results?.length||0):"Restricted"}</strong><small>{selected.access?.results?"Subject result entries available":"Results permission required"}</small></article>
          </div>

          <div className="student-detail-section"><h3><CalendarCheck size={18}/> Recent Attendance</h3>
            {!selected.access?.attendance?<p className="account-muted">Attendance details require the attendance.view permission.</p>:selected.attendance?.recent?.length?<div className="student-detail-table"><table><thead><tr><th>Date</th><th>Status</th><th>Remarks</th></tr></thead><tbody>{selected.attendance.recent.map((a,i)=><tr key={i}><td>{date(a.attendance_date)}</td><td><span className={`account-status ${a.status}`}>{a.status}</span></td><td>{a.remarks||"—"}</td></tr>)}</tbody></table></div>:<p className="account-muted">No attendance records available yet.</p>}
          </div>

          <div className="student-detail-section"><h3><Wallet size={18}/> Fee Invoices</h3>
            {!selected.access?.fees?<p className="account-muted">Fee details require the fees.view permission.</p>:selected.fees?.invoices?.length?<div className="student-detail-table"><table><thead><tr><th>Invoice</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th></tr></thead><tbody>{selected.fees.invoices.map(inv=><tr key={inv.id}><td>{inv.invoice_number}</td><td>{money(inv.total_amount)}</td><td>{money(inv.paid_amount)}</td><td>{money(inv.balance_amount)}</td><td>{date(inv.due_date)}</td><td>{inv.status}</td></tr>)}</tbody></table></div>:<p className="account-muted">No fee invoices available yet.</p>}
          </div>

          <div className="student-detail-section"><h3><Award size={18}/> Examination Results</h3>
            {!selected.access?.results?<p className="account-muted">Examination results require the results.manage permission.</p>:selected.results?.length?<div className="student-detail-table"><table><thead><tr><th>Examination</th><th>Academic Year</th><th>Subject</th><th>Marks</th><th>Percentage</th><th>Remarks</th></tr></thead><tbody>{selected.results.map((r,i)=><tr key={i}><td>{r.examination_name}</td><td>{r.academic_year}</td><td>{r.subject}</td><td>{r.obtained_marks} / {r.maximum_marks}</td><td>{r.percentage}%</td><td>{r.remarks||"—"}</td></tr>)}</tbody></table></div>:<p className="account-muted">No examination results available yet.</p>}
          </div>
        </>}
      </section>
    </div>}
  </section>;
}
