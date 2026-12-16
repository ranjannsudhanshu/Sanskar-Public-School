import { useEffect, useState } from "react";
import { Camera, RefreshCw, ShieldCheck, Trash2, Upload, UserRound } from "lucide-react";
import api from "../lib/api";
import PrivatePhoto from "../components/PrivatePhoto";
import "./ProfilePhotos.css";

export default function ProfilePhotos({ user }) {
 const [users,setUsers]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[photoVersion,setPhotoVersion]=useState(0);
 const load=async()=>{setLoading(true);setError("");try{const r=await api.get("/profile-photos/directory");setUsers(r.data.users||[]);}catch(e){setError(e.response?.data?.message||"Could not load staff accounts.");}finally{setLoading(false);}};
 useEffect(()=>{load();},[]);
 const upload=async(id,file,own=false)=>{if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){setError("Choose a JPG, PNG or WebP photo up to 5 MB.");return;}setError("");try{await api.post(own?"/profile-photos/me":`/profile-photos/users/${id}`,file,{headers:{"Content-Type":file.type}});setNotice("Photo updated successfully.");setPhotoVersion(v=>v+1);await load();}catch(e){setError(e.response?.data?.message||"Photo upload failed.");}};
 const remove=async(id,own=false)=>{if(!window.confirm("Remove this profile photo?"))return;try{await api.delete(own?"/profile-photos/me":`/profile-photos/users/${id}`);setNotice("Photo removed.");await load();}catch(e){setError(e.response?.data?.message||"Could not remove photo.");}};
 return <section className="profile-photos-page">
  <header><div><span className="dash-eyebrow">SUPER ADMIN CONTROL</span><h2><Camera size={23}/> Profile Photo Management</h2><p>Manage your own photo and Admin / Teacher profile photos. All images remain private.</p></div><button onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button></header>
  {error&&<div className="profile-photo-alert error">{error}</div>}{notice&&<div className="profile-photo-alert success">{notice}</div>}
  <article className="profile-photo-card own"><div className="profile-photo-person"><PrivatePhoto endpoint="/profile-photos/me" name="Your profile photo" refreshKey={photoVersion}/><div><strong>{user?.full_name||"Super Admin"}</strong><span>Super Admin · Your profile</span></div></div><div className="profile-photo-actions"><label><Upload size={16}/> Upload / Change<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(null,e.target.files?.[0],true)}/></label><button onClick={()=>remove(null,true)}><Trash2 size={16}/> Remove</button></div></article>
  <div className="profile-photo-section-title"><div><h3><ShieldCheck size={19}/> Admin & Teacher Photos</h3><p>Only Super Admin can change or remove these photos.</p></div></div>
  {loading?<p>Loading staff accounts...</p>:users.length===0?<p>No Admin or Teacher accounts found.</p>:<div className="profile-photo-grid">{users.map(item=><article className="profile-photo-card" key={item.id}><div className="profile-photo-person"><PrivatePhoto endpoint={`/profile-photos/users/${item.id}`} name={item.full_name} refreshKey={photoVersion}/><div><strong>{item.full_name}</strong><span>{item.role.replace("_"," ")} · {item.user_id||item.email}</span></div></div><div className="profile-photo-actions"><label><Upload size={16}/> Upload / Change<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(item.id,e.target.files?.[0])}/></label><button onClick={()=>remove(item.id)}><Trash2 size={16}/> Remove</button></div></article>)}</div>}
 </section>;
}
