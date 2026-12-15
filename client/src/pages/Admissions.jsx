import { useEffect, useState } from "react";
import { ClipboardList, RefreshCw, Save, AlertCircle, CheckCircle2 } from "lucide-react";
import api from "../lib/api";
import "./Admissions.css";

function Admissions() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");
  const [notice, setNotice] = useState("");
  const [changes, setChanges] = useState({});

  const loadAdmissions = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admissions");
      setItems(response.data.admissions || []);
      setChanges({});
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load admission enquiries.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmissions();
  }, []);

  const updateChange = (id, field, value) => {
    setChanges((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }));
  };

  const saveStatus = async (item) => {
    const change = changes[item.id] || {};
    setSavingId(item.id);
    setError("");
    setNotice("");
    try {
      await api.patch(`/admissions/${item.id}/status`, {
        status: change.status || item.status,
        remarks: change.remarks ?? item.remarks ?? "",
      });
      setNotice("Admission enquiry updated.");
      await loadAdmissions();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update this enquiry.");
    } finally {
      setSavingId("");
    }
  };

  return (
    <section className="admissions-panel">
      <div className="admissions-panel-heading">
        <div>
          <span className="dash-eyebrow">ADMISSION MANAGEMENT</span>
          <h2><ClipboardList size={22} /> Admission Enquiries</h2>
          <p>Review enquiries submitted through the school website.</p>
        </div>
        <button className="dash-refresh" onClick={loadAdmissions} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {notice && <div className="admissions-notice"><CheckCircle2 size={17} /> {notice}</div>}
      {error && <div className="admissions-error"><AlertCircle size={17} /> {error}</div>}

      {loading ? (
        <div className="admissions-empty"><RefreshCw className="admissions-spin" /> Loading enquiries...</div>
      ) : items.length === 0 ? (
        <div className="admissions-empty">
          <ClipboardList size={34} />
          <h3>No admission enquiries yet</h3>
          <p>New submissions from the public website will appear here.</p>
        </div>
      ) : (
        <div className="admissions-list">
          {items.map((item) => {
            const change = changes[item.id] || {};
            return (
              <article className="admission-record" key={item.id}>
                <div className="admission-record-top">
                  <div>
                    <span className="admission-record-class">{item.applying_for_class || "Class not selected"}</span>
                    <h3>{item.applicant_name}</h3>
                    <p>Submitted {new Date(item.submitted_at).toLocaleString()}</p>
                  </div>
                  <span className={`admission-status ${change.status || item.status}`}>{change.status || item.status}</span>
                </div>
                <div className="admission-record-details">
                  <span><strong>Parent:</strong> {item.guardian_name}</span>
                  <span><strong>Phone:</strong> {item.phone}</span>
                  <span><strong>Email:</strong> {item.email || "Not provided"}</span>
                  <span><strong>DOB:</strong> {item.date_of_birth ? new Date(item.date_of_birth).toLocaleDateString() : "Not provided"}</span>
                  <span className="admission-record-address"><strong>Address:</strong> {item.address || "Not provided"}</span>
                </div>
                <div className="admission-record-actions">
                  <label>
                    Enquiry Status
                    <select value={change.status || item.status} onChange={(event) => updateChange(item.id, "status", event.target.value)}>
                      <option value="pending">Pending</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </label>
                  <label className="admission-record-remarks">
                    Internal Remarks
                    <input value={change.remarks ?? item.remarks ?? ""} onChange={(event) => updateChange(item.id, "remarks", event.target.value)} maxLength={1000} placeholder="Add internal notes (optional)" />
                  </label>
                  <button onClick={() => saveStatus(item)} disabled={savingId === item.id}>
                    <Save size={16} /> {savingId === item.id ? "Saving..." : "Save"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default Admissions;
