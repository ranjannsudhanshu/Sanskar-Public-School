import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, RefreshCw, Save, Users, CheckCircle2, AlertCircle, Trash2, Printer } from "lucide-react";
import api from "../lib/api";
import { printSchoolReport } from "../lib/printSchoolReport";
import "./AttendanceManagement.css";

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
};
const statuses = [
  ["present","Present"],["absent","Absent"],["late","Late"],["leave","Leave"]
];

export default function AttendanceManagement() {
  const [classes,setClasses] = useState([]);
  const [students,setStudents] = useState([]);
  const [canManage,setCanManage] = useState(false);
  const [classId,setClassId] = useState("");
  const [attendanceDate,setAttendanceDate] = useState(today());
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");

  const load = async () => {
    setLoading(true); setError(""); setMessage("");
    try {
      const params = new URLSearchParams({attendance_date:attendanceDate});
      if(classId) params.set("class_id",classId);
      const response = await api.get("/school-management/attendance?"+params.toString());
      setClasses(response.data.classes||[]);
      setCanManage(response.data.can_manage===true);
      setStudents((response.data.students||[]).map(student=>({
        ...student,
        attendance_status:student.attendance_status||"",
        remarks:student.remarks||""
      })));
    } catch(e) {
      setError(e.response?.data?.message||"Attendance records could not be loaded. Check attendance.view permission.");
      setStudents([]);
    } finally { setLoading(false); }
  };

  useEffect(()=>{load();},[attendanceDate,classId]);

  const counts = useMemo(()=>({
    present:students.filter(s=>s.attendance_status==="present").length,
    absent:students.filter(s=>s.attendance_status==="absent").length,
    late:students.filter(s=>s.attendance_status==="late").length,
    leave:students.filter(s=>s.attendance_status==="leave").length,
    unmarked:students.filter(s=>!s.attendance_status).length
  }),[students]);

  const updateStudent=(id,patch)=>setStudents(rows=>rows.map(s=>s.id===id?{...s,...patch}:s));
  const markAllPresent=()=>setStudents(rows=>rows.map(s=>({...s,attendance_status:"present"})));

  const printAttendance = () => {
    const selectedClass = classes.find(item => item.id === classId);
    const label = selectedClass?.name || "All Classes";
    const esc = value => String(value ?? "—").replace(/[&<>"\']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","\'":"&#39;"}[ch]));
    const rows = students.map((student,index) => "<tr><td>"+(index+1)+"</td><td>"+esc(student.admission_number)+"</td><td>"+esc(student.full_name)+"</td><td>"+esc([student.class_name,student.section_name].filter(Boolean).join(" / ") || label)+"</td><td>"+esc(student.attendance_status ? student.attendance_status.toUpperCase() : "NOT MARKED")+"</td><td>"+esc(student.remarks || "—")+"</td></tr>").join("");
    const body = '<table class="student-details"><tbody><tr><td><b>Class:</b> '+esc(label)+'</td><td><b>Attendance Date:</b> '+esc(new Date(attendanceDate+"T00:00:00").toLocaleDateString("en-IN"))+'</td><td><b>Total Students:</b> '+students.length+'</td><td><b>Session:</b> 2026-27</td></tr></tbody></table>'+
      '<div class="summary"><div><span>Present</span><strong>'+counts.present+'</strong></div><div><span>Absent</span><strong>'+counts.absent+'</strong></div><div><span>Late</span><strong>'+counts.late+'</strong></div><div><span>Leave</span><strong>'+counts.leave+'</strong></div><div><span>Not Marked</span><strong>'+counts.unmarked+'</strong></div></div>'+
      '<table class="report-table"><thead><tr><th>Sr. No.</th><th>Admission No.</th><th>Student Name</th><th>Father / Guardian</th><th>Roll No.</th><th>Class / Section</th><th>Attendance</th><th>Remarks</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p class="report-notes">This attendance sheet is generated from the school ERP records for the selected date.</p>';
    printSchoolReport("ATTENDANCE SUMMARY REPORT", body);
  };



  const removeAttendance = async(student) => {
    if(!student.attendance_status) return;
    if(!window.confirm("Remove attendance for "+student.full_name+" on "+attendanceDate+"?")) return;
    try {
      await api.delete("/school-management/attendance/"+student.id,{params:{attendance_date:attendanceDate}});
      setMessage("Attendance mark removed for "+student.full_name+".");
      await load();
    } catch(e) {
      setError(e.response?.data?.message||"Attendance mark could not be removed. Check attendance.manage permission.");
    }
  };

  const save = async()=>{
    const records=students.filter(s=>s.attendance_status).map(s=>({
      student_id:s.id,status:s.attendance_status,remarks:s.remarks||null
    }));
    if(!records.length){setError("Please mark attendance for at least one student.");return;}
    setSaving(true);setError("");setMessage("");
    try {
      const response=await api.post("/school-management/attendance/bulk",{attendance_date:attendanceDate,records});
      await load();
      setMessage(response.data.message||"Attendance saved.");
    } catch(e) {setError(e.response?.data?.message||"Attendance could not be saved. Check attendance.manage permission.");}
    finally {setSaving(false);}
  };

  return <section className="account-panel attendance-management">
    <div className="account-heading"><div><span className="dash-eyebrow">SCHOOL ERP MANAGEMENT</span><h2><CalendarCheck size={23}/> Attendance Management</h2><p>Mark and review daily attendance by class. Changes are recorded against the selected date.</p></div><button className="account-secondary" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {error&&<div className="account-alert error"><AlertCircle size={17}/>{error}</div>}
    {message&&<div className="account-alert success"><CheckCircle2 size={17}/>{message}</div>}
    <div className="attendance-filters">
      <label>Attendance Date<input type="date" value={attendanceDate} onChange={e=>setAttendanceDate(e.target.value)}/></label>
      <label>Class<select value={classId} onChange={e=>setClassId(e.target.value)}><option value="">All Classes</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {canManage&&<button className="account-secondary" onClick={markAllPresent} disabled={loading||!students.length}>Mark All Present</button>}<button className="account-secondary" onClick={printAttendance} disabled={loading||!students.length}><Printer size={15}/> Print Attendance</button>
    </div>
    <div className="attendance-counts">
      <article><span>Present</span><strong>{counts.present}</strong></article>
      <article><span>Absent</span><strong>{counts.absent}</strong></article>
      <article><span>Late</span><strong>{counts.late}</strong></article>
      <article><span>Leave</span><strong>{counts.leave}</strong></article>
      <article><span>Not Marked</span><strong>{counts.unmarked}</strong></article>
    </div>
    <div className="attendance-roster">
      <div className="attendance-roster-heading"><div><h3><Users size={18}/> Student Attendance ({students.length})</h3>{!canManage&&<p className="account-help">Read-only access. Attendance editing permission is not enabled for this admin.</p>}</div>{canManage&&<button className="account-primary" onClick={save} disabled={saving||loading||!students.some(s=>s.attendance_status)}><Save size={16}/>{saving?"Saving...":"Add / Save Attendance"}</button>}</div>
      {loading?<p className="account-muted">Loading student list...</p>:students.length?<div className="account-table-wrap"><table className="account-table"><thead><tr><th>Admission No.</th><th>Student</th><th>Class / Section</th><th>Status</th><th>Remarks</th><th>Action</th></tr></thead><tbody>
        {students.map(s=><tr key={s.id}><td>{s.admission_number}</td><td>{s.full_name}</td><td>{[s.class_name,s.section_name].filter(Boolean).join(" / ")||"Not assigned"}</td><td><select className="attendance-status-select" aria-label={"Attendance status for "+s.full_name} value={s.attendance_status} onChange={e=>updateStudent(s.id,{attendance_status:e.target.value})}><option value="">Not marked</option>{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></td><td><input className="attendance-remarks-input" value={s.remarks} maxLength={1000} onChange={e=>updateStudent(s.id,{remarks:e.target.value})} placeholder="Optional remark"/></td><td>{canManage&&s.attendance_status?<button type="button" className="account-secondary attendance-remove-button" onClick={()=>removeAttendance(s)} disabled={saving}><Trash2 size={14}/> Remove</button>:<span className="account-muted">—</span>}</td></tr>)}
      </tbody></table></div>:<div className="account-empty">No active students found for this selection.</div>}
    </div>
  </section>;
}
