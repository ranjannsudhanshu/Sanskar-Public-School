import { useEffect, useState } from "react";
import { BarChart3, Users, Wallet, CalendarCheck, Award, RefreshCw, Download, Printer, ShieldCheck } from "lucide-react";
import api from "../lib/api";
import "./Reports.css";

const today = new Date();
const dateValue = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
const showDate = (value) => value ? new Date(value).toLocaleString("en-IN") : "—";

export default function Reports() {
  const [from, setFrom] = useState(dateValue(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(dateValue(today));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const response = await api.get("/school-management/reports/summary", { params: { from, to } });
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Reports could not be loaded. Check reports.view permission.");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["Sanskar Public School - ERP Report", ""],
      ["From", from], ["To", to], [],
      ["Section", "Metric", "Value"],
      ["Students", "Total", data.students.total], ["Students", "Active", data.students.active], ["Students", "Inactive / transferred", data.students.inactive],
      ["Fees", "Total billed", data.fees.total_fees], ["Fees", "Paid", data.fees.paid_fees], ["Fees", "Pending", data.fees.pending_fees],
      ["Payments", "Collected in selected period", data.payments.collected], ["Payments", "Transactions", data.payments.transactions],
      ["Attendance", "Marked records", data.attendance.marked_days], ["Attendance", "Present", data.attendance.present], ["Attendance", "Absent", data.attendance.absent], ["Attendance", "Late", data.attendance.late], ["Attendance", "Leave", data.attendance.leave],
      ["Results", "Subject entries", data.results.subject_entries], ["Results", "Average percentage", data.results.average_percentage]
    ];
    const csv = rows.map(row => row.map(value => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "sanskar-school-report-" + from + "-to-" + to + ".csv"; anchor.click(); URL.revokeObjectURL(url);
  };

  const Card = ({ title, value, detail, icon: Icon }) => <article className="school-report-card"><span>{title}</span><strong>{value}</strong><small>{detail}</small><i><Icon size={21}/></i></article>;

  return <section className="school-reports">
    <header className="school-reports-heading"><div><span className="dash-eyebrow">SCHOOL PERFORMANCE</span><h2><BarChart3 size={24}/> Reports & Audit Activity</h2><p>Review school-wide totals, collections, attendance, academic performance and recent system activity.</p></div><div className="school-reports-actions"><button className="dash-refresh" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button><button className="dash-refresh" onClick={exportCsv} disabled={!data}><Download size={16}/> Export CSV</button><button className="dash-refresh" onClick={() => window.print()}><Printer size={16}/> Print</button></div></header>
    <div className="school-report-filters"><label>From<input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} min={from} max={dateValue(today)} onChange={e=>setTo(e.target.value)}/></label><button className="account-primary" onClick={load} disabled={loading || !from || !to}>Apply Date Range</button></div>
    {error && <div className="dash-error">{error}</div>}
    {loading && !data ? <p className="dash-muted">Loading school reports...</p> : data && <>
      <div className="school-report-grid">
        <Card title="Total Students" value={data.students.total} detail={data.students.active + " active · " + data.students.inactive + " inactive / transferred"} icon={Users}/>
        <Card title="Total Fees" value={money(data.fees.total_fees)} detail={money(data.fees.pending_fees) + " pending"} icon={Wallet}/>
        <Card title="Collections in Period" value={money(data.payments.collected)} detail={data.payments.transactions + " payment transactions"} icon={Wallet}/>
        <Card title="Attendance Records" value={data.attendance.marked_days} detail={data.attendance.present + " present · " + data.attendance.absent + " absent"} icon={CalendarCheck}/>
        <Card title="Average Result" value={data.results.average_percentage + "%"} detail={data.results.subject_entries + " subject entries in period"} icon={Award}/>
      </div>
      <div className="school-report-columns">
        <article className="dash-panel"><h3><CalendarCheck size={19}/> Attendance Summary</h3><div className="school-report-lines">{[["Present",data.attendance.present],["Absent",data.attendance.absent],["Late",data.attendance.late],["Leave",data.attendance.leave]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></article>
        <article className="dash-panel"><h3><Wallet size={19}/> Fee Summary</h3><div className="school-report-lines">{[["Total billed",money(data.fees.total_fees)],["Paid to date",money(data.fees.paid_fees)],["Pending",money(data.fees.pending_fees)],["Period collection",money(data.payments.collected)]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></article>
      </div>
      <article className="dash-panel school-report-audit"><h3><ShieldCheck size={19}/> Recent Audit Activity</h3><p className="dash-muted">Latest recorded administrative actions within the selected date range.</p>{data.recent_activity.length ? <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Date & Time</th><th>Performed By</th><th>Action</th><th>Record Type</th></tr></thead><tbody>{data.recent_activity.map((item,index)=><tr key={index}><td>{showDate(item.created_at)}</td><td>{item.actor_name||"System"}</td><td>{item.action}</td><td>{item.entity_type||"—"}</td></tr>)}</tbody></table></div> : <p className="dash-muted">No audit activity was recorded in this date range.</p>}</article>
    </>}
  </section>;
}
