import { useEffect, useState } from "react";
import { GraduationCap, UserPlus, RefreshCw, Copy, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../lib/api";
import "./AccountManagement.css";

const emptyForm = { full_name:"", email:"", phone:"", admission_number:"", roll_number:"", date_of_birth:"", gender:"", address:"", guardian_name:"", guardian_phone:"" };
export default function StudentManagement({ canCreate = false }) {
  const [students,setStudents]=useState([]), [form,setForm]=useState(emptyForm), [open,setOpen]=useState(false);
  const [credentials,setCredentials]=useState(null), [loading,setLoading]=useState(true), [saving,setSaving]=useState(false), [error,setError]=useState(""), [notice,setNotice]=useState("");
  const load=async()=>{setLoading(true);setError("");try{const r=await api.get("/students");setStudents(r.data.students||[]);}catch(e){setError(e.response?.data?.message||"Could not load student records.");}finally{setLoading(false);}};
  useEffect(()=>{load();},[]);
  const create=async(e)=>{e.preventDefault();setSaving(true);setError("");setNotice("");setCredentials(null);try{const r=await api.post("/students",form);setCredentials(r.data.credentials);setNotice("Student account created. Save the credentials securely; the temporary password is shown only once.");setForm(emptyForm);setOpen(false);await load();}catch(e){setError(e.response?.data?.message||"Could not create student account.");}finally{setSaving(false);}};
  const copy=async(value)=>{try{await navigator.clipboard.writeText(value);setNotice("Copied to clipboard.");}catch{setNotice("Please select and copy the credential manually.");}};
  return <section className="account-panel"><div className="account-heading"><div><span className="dash-eyebrow">{canCreate?"SUPER ADMIN CONTROL":"STUDENT RECORDS"}</span><h2><GraduationCap size={23}/> Student Management</h2><p>{canCreate?"Create student accounts with generated login IDs and temporary passwords.":"View student admission and account records."}</p></div>{canCreate&&<button className="account-primary" onClick={()=>{setOpen(v=>!v);setCredentials(null);}}><UserPlus size={17}/>{open?"Close Form":"Add Student"}</button>}</div>
  {error&&<div className="account-alert error"><AlertCircle size={17}/>{error}</div>}{notice&&<div className="account-alert success"><CheckCircle2 size={17}/>{notice}</div>}
  {credentials&&<div className="credential-card"><h3>New Student Login Credentials</h3><p>Give these credentials to the student or parent. Student must change the temporary password after first login.</p><div><span>User ID</span><strong>{credentials.user_id}</strong><button onClick={()=>copy(credentials.user_id)}><Copy size={15}/> Copy</button></div><div><span>Temporary Password</span><strong>{credentials.temporary_password}</strong><button onClick={()=>copy(credentials.temporary_password)}><Copy size={15}/> Copy</button></div></div>}
  {open&&canCreate&&<form className="account-form" onSubmit={create}><h3>Create Student Account</h3><div className="account-fields">
  <label>Student Full Name<input required minLength="2" maxLength="150" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
  <label>Student Email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
  <label>Phone Number<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
  <label>Admission Number<input required value={form.admission_number} onChange={e=>setForm({...form,admission_number:e.target.value})}/></label>
  <label>Roll Number<input value={form.roll_number} onChange={e=>setForm({...form,roll_number:e.target.value})}/></label>
  <label>Date of Birth<input type="date" value={form.date_of_birth} onChange={e=>setForm({...form,date_of_birth:e.target.value})}/></label>
  <label>Gender<select value={form.gender} onChange={e=>setForm({...form,gender:e.target.value})}><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option></select></label>
  <label>Guardian Name<input value={form.guardian_name} onChange={e=>setForm({...form,guardian_name:e.target.value})}/></label>
  <label>Guardian Phone<input value={form.guardian_phone} onChange={e=>setForm({...form,guardian_phone:e.target.value})}/></label>
  <label className="account-wide">Address<textarea rows="2" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
  </div><p className="account-help">Class and section can be assigned later. A unique student login ID and temporary password will be generated automatically.</p><button className="account-primary" disabled={saving}>{saving?"Creating...":"Create Student & Generate Login"}</button></form>}
  <div className="account-table-head"><h3>Student Accounts</h3><button className="account-secondary" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
  {loading?<p className="account-muted">Loading students...</p>:students.length===0?<p className="account-empty">No student records found.</p>:<div className="account-table-wrap"><table className="account-table"><thead><tr><th>Admission No.</th><th>Student Name</th><th>Login ID</th><th>Email</th><th>Class</th><th>Status</th></tr></thead><tbody>{students.map(s=><tr key={s.id}><td>{s.admission_number}</td><td>{s.full_name}</td><td>{s.login_id}</td><td>{s.email}</td><td>{s.class_name||"Not assigned"}</td><td><span className={`account-status ${s.status}`}>{s.status}</span></td></tr>)}</tbody></table></div>}</section>;
}
