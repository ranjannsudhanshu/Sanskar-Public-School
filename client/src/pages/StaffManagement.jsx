import { useEffect, useState } from "react";
import { Plus, Save, Trash2, Pencil, RefreshCw, Upload, Users } from "lucide-react";
import api from "../lib/api";
import "./StaffManagement.css";

const empty={full_name:"",designation:"",category:"teaching",qualification:"",subject:"",experience_years:"",bio:"",email:"",phone:"",photo_url:"",display_order:0,is_active:true};
const categories=[["leadership","School Leadership"],["teaching","Teaching Staff"],["management","Management Team"],["administrative","Administrative Staff"],["support","Support Staff"]];

export default function StaffManagement(){
 const [staff,setStaff]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[photo,setPhoto]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState("");
 const load=async()=>{setLoading(true);try{const r=await api.get("/staff");setStaff(r.data.staff||[]);}catch(e){setMessage(e.response?.data?.message||"Staff records could not be loaded.");}finally{setLoading(false);}};
 useEffect(()=>{load();},[]);
 const change=(key,value)=>setForm(old=>({...old,[key]:value}));
 const reset=()=>{setForm(empty);setEditing(null);setPhoto(null);};
 const edit=(person)=>{setEditing(person.id);setForm({...empty,...person,experience_years:person.experience_years??""});setPhoto(null);window.scrollTo({top:0,behavior:"smooth"});};
 const save=async(e)=>{e.preventDefault();setBusy(true);setMessage("");try{
   let photo_url=form.photo_url;
   if(photo){const uploaded=await api.post("/staff/photo",photo,{headers:{"Content-Type":photo.type,"Accept":"application/json"},timeout:60000});photo_url=uploaded.data.photo_url;}
   const payload={...form,photo_url,experience_years:Number(form.experience_years)||0,display_order:Number(form.display_order)||0};
   if(editing) await api.patch(`/staff/${editing}`,payload); else await api.post("/staff",payload);
   setMessage(editing?"Staff profile updated.":"Staff member added.");reset();await load();
 }catch(err){setMessage(err.response?.data?.message||"Could not save staff profile.");}finally{setBusy(false);}};
 const remove=async(person)=>{if(!window.confirm(`Delete ${person.full_name}'s profile?`))return;try{await api.delete(`/staff/${person.id}`);setMessage("Staff profile deleted.");await load();}catch(e){setMessage(e.response?.data?.message||"Could not delete profile.");}};
 return <section className="staff-admin-page">
  <div className="staff-admin-heading"><div><span className="dash-eyebrow">SCHOOL PEOPLE</span><h2>Staff Management</h2><p>Add multiple teachers and staff members with complete profiles.</p></div><button className="dash-refresh" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button></div>
  {message&&<div className="staff-admin-message">{message}</div>}
  <form className="staff-admin-form" onSubmit={save}>
   <h3>{editing?"Edit Staff Profile":"Add New Staff Member"}</h3>
   <div className="staff-admin-fields">
    <label>Full Name *<input required value={form.full_name} onChange={e=>change("full_name",e.target.value)} placeholder="Enter full name"/></label>
    <label>Designation *<input required value={form.designation} onChange={e=>change("designation",e.target.value)} placeholder="e.g. Mathematics Teacher"/></label>
    <label>Staff Category *<select value={form.category} onChange={e=>change("category",e.target.value)}>{categories.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
    <label>Qualification<input value={form.qualification||""} onChange={e=>change("qualification",e.target.value)} placeholder="e.g. M.Sc., B.Ed."/></label>
    <label>Subject / Department<input value={form.subject||""} onChange={e=>change("subject",e.target.value)} placeholder="e.g. Mathematics"/></label>
    <label>Experience (years)<input type="number" min="0" step="0.5" value={form.experience_years} onChange={e=>change("experience_years",e.target.value)} placeholder="e.g. 5"/></label>
    <label>Email<input type="email" value={form.email||""} onChange={e=>change("email",e.target.value)} placeholder="Optional email"/></label>
    <label>Phone<input value={form.phone||""} onChange={e=>change("phone",e.target.value)} placeholder="Optional phone"/></label>
    <label>Display Order<input type="number" value={form.display_order??0} onChange={e=>change("display_order",e.target.value)}/></label>
    <label className="staff-admin-wide">Profile Photo<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><small>JPG, PNG, WebP or AVIF · Maximum 8 MB</small>{form.photo_url&&!photo&&<small>Current photo is saved. Select a new file to replace it.</small>}</label>
    <label className="staff-admin-wide">About / Profile Description<textarea rows="4" value={form.bio||""} onChange={e=>change("bio",e.target.value)} placeholder="Write a short professional introduction..."/></label>
    <label className="staff-admin-check"><input type="checkbox" checked={Boolean(form.is_active)} onChange={e=>change("is_active",e.target.checked)}/> Show this profile on public website</label>
   </div>
   <div className="staff-admin-actions"><button type="submit" disabled={busy}><Save size={16}/>{busy?"Saving...":editing?"Update Profile":"Add Staff Member"}</button>{editing&&<button type="button" className="staff-cancel" onClick={reset}>Cancel Edit</button>}</div>
  </form>
  <div className="staff-admin-list-heading"><h3>Staff Directory</h3><span>{staff.length} total profiles</span></div>
  {loading?<p>Loading staff...</p>:categories.map(([key,label])=>{const rows=staff.filter(p=>p.category===key);return <div className="staff-admin-group" key={key}><h4>{label} <span>{rows.length}</span></h4>{rows.length===0?<p className="staff-admin-empty">No profiles added yet.</p>:rows.map(person=><article className="staff-admin-row" key={person.id}>{person.photo_url?<img src={person.photo_url} alt=""/>:<span className="staff-admin-placeholder"><Users/></span>}<div className="staff-admin-person"><strong>{person.full_name}</strong><small>{person.designation} · {person.qualification||"Qualification not added"}{person.subject? ` · ${person.subject}`:""}</small><em>{person.is_active?"Visible on website":"Hidden from website"}</em></div><button type="button" onClick={()=>edit(person)} aria-label="Edit profile"><Pencil size={16}/></button><button type="button" className="staff-delete" onClick={()=>remove(person)} aria-label="Delete profile"><Trash2 size={16}/></button></article>)}</div>;})}
 </section>;
}
