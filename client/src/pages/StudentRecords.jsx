import { Wallet, Receipt, CreditCard, Award, BookOpen, CalendarCheck, Bell, Clock3, CalendarDays } from "lucide-react";
import "./StudentRecords.css";

const money = (v) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(v || 0));
const date = (v) => v ? new Date(v).toLocaleDateString("en-IN") : "—";

const safe = (value) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const printDocument = (title, content) => {
  const page = window.open("", "_blank", "width=900,height=700");
  if (!page) { window.alert("Please allow pop-ups to print or save this document as PDF."); return; }
  page.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safe(title)}</title><style>
    *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#203047;margin:32px}header{border-bottom:3px solid #c79d52;padding-bottom:16px;margin-bottom:22px}h1{margin:0 0 5px;font-size:24px;color:#142b45}header p{margin:4px 0;color:#66758a;font-size:12px}.doc-title{margin:22px 0 12px;font-size:19px}table{width:100%;border-collapse:collapse;margin:14px 0 22px}th,td{border:1px solid #dce2ea;padding:10px;text-align:left;font-size:12px}th{background:#f2f5f9;color:#334763}.summary{display:flex;gap:24px;flex-wrap:wrap;margin:18px 0}.summary div{padding:12px 16px;background:#f6f8fb;border:1px solid #e2e7ef;border-radius:8px}.summary strong{display:block;margin-top:5px;font-size:16px}.note{margin-top:30px;color:#778396;font-size:11px}.signature{display:flex;justify-content:space-between;margin-top:65px;font-size:12px}.signature span{border-top:1px solid #718096;padding-top:8px;width:190px;text-align:center}@media print{body{margin:18mm}button{display:none}}
    </style></head><body><header><h1>SANSKAR PUBLIC SCHOOL</h1><p>Jigna Dubey, Bhore, Gopalganj, Bihar 841426</p><p>Official Student Record</p></header>${content}<p class="note">This document is generated from the school ERP. For verification, contact the school office.</p><div class="signature"><span>Class Teacher</span><span>Principal / Authorised Signatory</span></div><script>window.onload=()=>window.print();</script></body></html>`);
  page.document.close();
  page.focus();
};

export default function StudentRecords({ section = "fees", records = {}, attendance = {}, notices = [], timetable = [] }) {
  const fees = records.fees || {};
  const summary = fees.summary || {};
  const invoices = fees.invoices || [];
  const payments = fees.payments || [];
  const results = records.results || [];

  if (section === "attendance") {
    const stats = attendance.summary || {};
    const entries = attendance.records || [];
    return (
      <section className="student-records">
        <header className="student-records-heading">
          <div><span className="dash-eyebrow">STUDENT ATTENDANCE</span><h2><CalendarCheck size={23} /> My Attendance</h2><p>Only your own attendance records are shown here.</p></div>
        </header>
        <div className="student-records-stats">
          <article><span>Attendance</span><strong>{Number(stats.attendance_percentage || 0)}%</strong></article>
          <article><span>Present Days</span><strong>{stats.present_days || 0}</strong></article>
          <article><span>Absent Days</span><strong>{stats.absent_days || 0}</strong></article>
          <article><span>Total Marked Days</span><strong>{stats.total_days || 0}</strong></article>
        </div>
        <div className="dash-panel student-record-panel">
          <h3><CalendarCheck size={19} /> Attendance History</h3>
          {entries.length ? <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Date</th><th>Status</th><th>Remarks</th></tr></thead><tbody>
            {entries.map((entry, index) => <tr key={entry.attendance_date + "-" + index}><td>{date(entry.attendance_date)}</td><td><span className={"dash-status " + String(entry.status || "").toLowerCase()}>{entry.status || "—"}</span></td><td>{entry.remarks || "—"}</td></tr>)}
          </tbody></table></div> : <p className="dash-muted">No attendance records have been entered for you yet.</p>}
          <p className="student-record-note">Attendance is updated by authorised school staff. Contact the school office if you notice an incorrect entry.</p>
        </div>
      </section>
    );
  }

  if (section === "timetable") {
    const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
    return (
      <section className="student-records">
        <header className="student-records-heading"><div><span className="dash-eyebrow">YOUR CLASS SCHEDULE</span><h2><CalendarDays size={23} /> My Timetable</h2><p>Your class and section-wise weekly timetable.</p></div></header>
        {timetable.length ? <div className="student-timetable-days">{days.filter(day => timetable.some(item => item.day_of_week === day)).map(day => (
          <article className="student-timetable-day" key={day}>
            <h3>{day}</h3>
            <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Period</th><th>Time</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead><tbody>
              {timetable.filter(item => item.day_of_week === day).map(item => <tr key={item.id}><td>{item.period_number}</td><td>{String(item.start_time).slice(0,5)}–{String(item.end_time).slice(0,5)}</td><td>{item.subject}</td><td>{item.teacher_name || "—"}</td><td>{item.room || "—"}</td></tr>)}
            </tbody></table></div>
          </article>
        ))}</div> : <div className="dash-panel student-record-panel"><p className="dash-muted">Your class timetable has not been published yet. Please contact the school office.</p></div>}
      </section>
    );
  }

  if (section === "notices") {
    return (
      <section className="student-records">
        <header className="student-records-heading">
          <div><span className="dash-eyebrow">SCHOOL UPDATES</span><h2><Bell size={23} /> School Notices</h2><p>Latest published announcements from Sanskar Public School.</p></div>
        </header>
        {notices.length ? <div className="student-notice-grid">{notices.map((notice) => (
          <article className="student-notice-card" key={notice.id}>
            <div className="student-notice-meta"><span>{notice.category || "General"}</span><span><Clock3 size={14} /> {date(notice.publish_date)}</span></div>
            <h3>{notice.title}</h3>
            <p>{notice.description || "Please contact the school office for more information."}</p>
          </article>
        ))}</div> : <div className="dash-panel student-record-panel"><p className="dash-muted">There are no published notices right now. Please check again later.</p></div>}
      </section>
    );
  }

  if (section === "fees") {
    return (
      <section className="student-records">
        <header className="student-records-heading"><div><span className="dash-eyebrow">STUDENT ACCOUNT</span><h2><Wallet size={23} /> My Fees</h2><p>View your fee balance, invoices and payment history.</p></div><button type="button" className="dash-refresh" onClick={() => printDocument("Student Fee Statement", `<h2 class="doc-title">Student Fee Statement</h2><div class="summary"><div>Total Fees<strong>${safe(money(summary.total_fees))}</strong></div><div>Paid<strong>${safe(money(summary.paid_fees))}</strong></div><div>Pending<strong>${safe(money(summary.pending_fees))}</strong></div></div><h3>Invoices</h3><table><thead><tr><th>Invoice</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th></tr></thead><tbody>${invoices.map(i => `<tr><td>${safe(i.invoice_number)}</td><td>${safe(money(i.total_amount))}</td><td>${safe(money(i.paid_amount))}</td><td>${safe(money(i.balance_amount))}</td><td>${safe(date(i.due_date))}</td><td>${safe(i.status)}</td></tr>`).join("")}</tbody></table>`)}><Receipt size={15}/> Print / Save PDF</button></header>
        <div className="student-records-stats">
          <article><span>Total Fees</span><strong>{money(summary.total_fees)}</strong></article>
          <article><span>Paid</span><strong>{money(summary.paid_fees)}</strong></article>
          <article><span>Pending Balance</span><strong>{money(summary.pending_fees)}</strong></article>
          <article><span>Pending Invoices</span><strong>{summary.pending_invoices || 0}</strong></article>
        </div>
        <div className="dash-panel student-record-panel">
          <h3><Receipt size={19} /> Fee Invoices</h3>
          {invoices.length ? <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Invoice</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th></tr></thead><tbody>
            {invoices.map((i) => <tr key={i.id}><td>{i.invoice_number}</td><td>{money(i.total_amount)}</td><td>{money(i.paid_amount)}</td><td>{money(i.balance_amount)}</td><td>{date(i.due_date)}</td><td><span className={"dash-status " + i.status}>{i.status}</span></td></tr>)}
          </tbody></table></div> : <p className="dash-muted">No fee invoices have been issued to your account yet.</p>}
        </div>
        <div className="dash-panel student-record-panel">
          <h3><CreditCard size={19} /> Payment History & Receipts</h3>
          {payments.length ? <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Receipt</th><th>Invoice</th><th>Payment Date</th><th>Amount</th><th>Method</th><th>Reference</th><th>Action</th></tr></thead><tbody>
            {payments.map((p) => <tr key={p.id}><td>{p.receipt_number || "—"}</td><td>{p.invoice_number}</td><td>{date(p.payment_date)}</td><td>{money(p.amount)}</td><td>{p.payment_method || "—"}</td><td>{p.transaction_reference || "—"}</td><td><button type="button" className="dash-refresh" onClick={() => printDocument("Fee Receipt " + p.receipt_number, `<h2 class="doc-title">Fee Payment Receipt</h2><div class="summary"><div>Receipt Number<strong>${safe(p.receipt_number)}</strong></div><div>Amount Received<strong>${safe(money(p.amount))}</strong></div></div><table><tbody><tr><th>Invoice Number</th><td>${safe(p.invoice_number)}</td></tr><tr><th>Payment Date</th><td>${safe(date(p.payment_date))}</td></tr><tr><th>Payment Method</th><td>${safe(p.payment_method)}</td></tr><tr><th>Transaction Reference</th><td>${safe(p.transaction_reference)}</td></tr><tr><th>Notes</th><td>${safe(p.notes)}</td></tr></tbody></table>`)}>Print Receipt</button></td></tr>)}
          </tbody></table></div> : <p className="dash-muted">No payments have been recorded yet.</p>}
        </div>
      </section>
    );
  }

  return (
    <section className="student-records">
      <header className="student-records-heading"><div><span className="dash-eyebrow">ACADEMIC PERFORMANCE</span><h2><Award size={23} /> My Examination Results</h2><p>Subject-wise marks published by your school.</p></div><button type="button" className="dash-refresh" onClick={() => printDocument("Student Report Card", `<h2 class="doc-title">Student Report Card</h2><table><thead><tr><th>Examination</th><th>Academic Year</th><th>Exam Date</th><th>Subject</th><th>Marks</th><th>Percentage</th><th>Remarks</th></tr></thead><tbody>${results.map(r => `<tr><td>${safe(r.examination_name)}</td><td>${safe(r.academic_year)}</td><td>${safe(date(r.exam_date))}</td><td>${safe(r.subject)}</td><td>${safe(r.obtained_marks)} / ${safe(r.maximum_marks)}</td><td>${safe(r.percentage)}%</td><td>${safe(r.remarks)}</td></tr>`).join("")}</tbody></table>`)}><Receipt size={15}/> Print / Save PDF</button></header>
      <div className="dash-panel student-record-panel">
        <h3><BookOpen size={19} /> Published Results</h3>
        {results.length ? <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Examination</th><th>Academic Year</th><th>Exam Date</th><th>Subject</th><th>Marks</th><th>Percentage</th><th>Remarks</th></tr></thead><tbody>
          {results.map((r) => <tr key={r.id}><td>{r.examination_name}</td><td>{r.academic_year}</td><td>{date(r.exam_date)}</td><td>{r.subject}</td><td>{r.obtained_marks} / {r.maximum_marks}</td><td>{r.percentage}%</td><td>{r.remarks || "—"}</td></tr>)}
        </tbody></table></div> : <p className="dash-muted">Your examination results have not been published yet.</p>}
      </div>
    </section>
  );
}
