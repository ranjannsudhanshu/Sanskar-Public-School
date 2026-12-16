import { useEffect, useState } from "react";
import { ShieldCheck, UserPlus, RefreshCw, Copy, CheckCircle2, AlertCircle, Trash2 } from "lucide-react";
import api from "../lib/api";
import "./AccountManagement.css";

const permissionGroups = [
  ["students.view", "View students"], ["students.manage", "Manage students"],
  ["teachers.view", "View teachers"], ["teachers.manage", "Manage teachers"],
  ["admissions.manage", "Manage admissions"], ["fees.view", "View fees"],
  ["fees.manage", "Manage fees"], ["attendance.view", "View attendance"],
  ["attendance.manage", "Manage attendance"], ["exams.manage", "Manage exams"],
  ["results.manage", "Manage results"], ["timetable.manage", "Manage timetable"],
  ["notices.manage", "Manage notices"], ["gallery.manage", "Manage gallery"],
  ["website.manage", "Manage website"], ["reports.view", "View reports"]
];

export default function AdminManagement() {
  const [admins, setAdmins] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", permissions: ["students.view"] });
  const [credentials, setCredentials] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try { const r = await api.get("/admins"); setAdmins(r.data.admins || []); }
    catch (e) { setError(e.response?.data?.message || "Could not load admin accounts."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const togglePermission = (key) => setForm(v => ({ ...v, permissions: v.permissions.includes(key) ? v.permissions.filter(x => x !== key) : [...v.permissions, key] }));

  const create = async (e) => {
    e.preventDefault(); setSaving(true); setError(""); setNotice(""); setCredentials(null);
    try {
      const r = await api.post("/admins", form);
      setCredentials(r.data.credentials);
      setNotice("Admin account created. Save these credentials now; the password will not be shown again.");
      setForm({ full_name: "", email: "", phone: "", permissions: ["students.view"] });
      setFormOpen(false); await load();
    } catch (e) { setError(e.response?.data?.message || "Could not create admin account."); }
    finally { setSaving(false); }
  };

  const changeStatus = async (admin, status) => {
    try { await api.patch(`/admins/${admin.id}/status`, { status }); setNotice(`${admin.full_name} account updated.`); await load(); }
    catch (e) { setError(e.response?.data?.message || "Could not update admin status."); }
  };

  const toggleAdminPermission = async (admin, permissionKey) => {
    const granted = !Boolean(admin.permissions?.[permissionKey]);
    try {
      await api.patch(`/admins/${admin.id}/permissions`, { permission_key: permissionKey, granted });
      setNotice(`${permissionKey} ${granted ? "enabled" : "disabled"} for ${admin.full_name}.`);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || "Could not update admin permission.");
    }
  };

  const removeAdmin = async (admin) => {
    if (!window.confirm(`Remove login access for ${admin.full_name}? Existing school records will be retained.`)) return;
    try { await api.delete(`/admins/${admin.id}`); setNotice(`${admin.full_name} login access removed. School history retained.`); await load(); }
    catch (e) { setError(e.response?.data?.message || "Could not remove admin access."); }
  };

  const copy = async (value) => { try { await navigator.clipboard.writeText(value); setNotice("Copied to clipboard."); } catch { setNotice("Please select and copy the credential manually."); } };

  return <section className="account-panel">
    <div className="account-heading"><div><span className="dash-eyebrow">SUPER ADMIN ONLY</span><h2><ShieldCheck size={23}/> Admin Management</h2><p>Create admin accounts, control permissions, deactivate access or permanently remove an admin account.</p></div><button className="account-primary" onClick={() => { setFormOpen(v => !v); setCredentials(null); }}><UserPlus size={17}/> {formOpen ? "Close Form" : "Add Admin"}</button></div>
    {error && <div className="account-alert error"><AlertCircle size={17}/>{error}</div>}
    {notice && <div className="account-alert success"><CheckCircle2 size={17}/>{notice}</div>}
    {credentials && <div className="credential-card"><h3>New Admin Login Credentials</h3><p>Share these securely with the new admin. They must change the temporary password after first login.</p><div><span>User ID</span><strong>{credentials.user_id}</strong><button onClick={() => copy(credentials.user_id)}><Copy size={15}/> Copy</button></div><div><span>Temporary Password</span><strong>{credentials.temporary_password}</strong><button onClick={() => copy(credentials.temporary_password)}><Copy size={15}/> Copy</button></div></div>}
    {formOpen && <form className="account-form" onSubmit={create}><h3>Create Admin Account</h3><div className="account-fields">
      <label>Full Name<input required minLength="2" maxLength="150" value={form.full_name} onChange={e => setForm({...form,full_name:e.target.value})}/></label>
      <label>Email Address<input required type="email" value={form.email} onChange={e => setForm({...form,email:e.target.value})}/></label>
      <label>Phone Number<input value={form.phone} maxLength="25" onChange={e => setForm({...form,phone:e.target.value})}/></label>
    </div><h4>Assign Permissions</h4><div className="permission-grid">{permissionGroups.map(([key,label])=><label key={key}><input type="checkbox" checked={form.permissions.includes(key)} onChange={()=>togglePermission(key)}/>{label}</label>)}</div><button className="account-primary" disabled={saving}>{saving ? "Creating..." : "Create Admin & Generate Login"}</button></form>}
    <div className="account-table-head"><h3>Existing Admin Accounts</h3><button className="account-secondary" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {loading ? <p className="account-muted">Loading admins...</p> : admins.length === 0 ? <p className="account-empty">No additional admin accounts have been created.</p> : <div className="account-table-wrap"><table className="account-table"><thead><tr><th>Name</th><th>Login ID</th><th>Email</th><th>Status</th><th>Account Action</th><th>Fee Management</th><th>Exam Results</th><th>Attendance</th><th>Timetable</th><th>Reports</th><th>Remove</th></tr></thead><tbody>{admins.map(a=><tr key={a.id}><td>{a.full_name}</td><td>{a.user_id}</td><td>{a.email}</td><td><span className={`account-status ${a.status}`}>{a.status}</span></td><td><select value={a.status} onChange={e=>changeStatus(a,e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option></select></td><td><button className="account-secondary" onClick={()=>toggleAdminPermission(a,"fees.manage")}>{a.permissions?.["fees.manage"]?"Enabled":"Grant Access"}</button></td><td><button className="account-secondary" onClick={()=>toggleAdminPermission(a,"results.manage")}>{a.permissions?.["results.manage"]?"Enabled":"Grant Access"}</button></td><td><button className="account-secondary" onClick={()=>toggleAdminPermission(a,"attendance.manage")}>{a.permissions?.["attendance.manage"]?"Enabled":"Grant Access"}</button></td><td><button className="account-secondary" onClick={()=>toggleAdminPermission(a,"timetable.manage")}>{a.permissions?.["timetable.manage"]?"Enabled":"Grant Access"}</button></td><td><button className="account-secondary" onClick={()=>toggleAdminPermission(a,"reports.view")}>{a.permissions?.["reports.view"]?"Enabled":"Grant Access"}</button></td><td><button className="account-secondary account-danger" onClick={()=>removeAdmin(a)}><Trash2 size={15}/> Remove Access</button></td></tr>)}</tbody></table></div>}
  </section>;
}
