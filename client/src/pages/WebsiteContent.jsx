import { useEffect, useMemo, useState } from "react";
import { FileText, Save, RefreshCw, CheckCircle2, AlertCircle, RotateCcw, Eye } from "lucide-react";
import api from "../lib/api";
import { WEBSITE_CONTENT_DEFAULTS, WEBSITE_CONTENT_GROUPS } from "../data/websiteContent";
import "./WebsiteContent.css";

export default function WebsiteContent() {
  const [content, setContent] = useState(WEBSITE_CONTENT_DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [savedSnapshot, setSavedSnapshot] = useState(WEBSITE_CONTENT_DEFAULTS);

  const dirty = useMemo(() => JSON.stringify(content) !== JSON.stringify(savedSnapshot), [content, savedSnapshot]);

  const load = async () => {
    setLoading(true);
    setFeedback({ type: "", text: "" });
    try {
      const response = await api.get("/website-content");
      const merged = { ...WEBSITE_CONTENT_DEFAULTS, ...(response.data.content || {}) };
      setContent(merged);
      setSavedSnapshot(merged);
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || "Website content could not be loaded." });
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const update = (key, value) => setContent((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const response = await api.put("/website-content", { content });
      const merged = { ...WEBSITE_CONTENT_DEFAULTS, ...(response.data.content || content) };
      setContent(merged);
      setSavedSnapshot(merged);
      setFeedback({ type: "success", text: "Website content saved and published successfully." });
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || "Could not save website content." });
    } finally { setSaving(false); }
  };

  const restoreDefaults = () => {
    if (!window.confirm("Restore the original website text in this editor? Save & Publish will be required to apply it to the live website.")) return;
    setContent(WEBSITE_CONTENT_DEFAULTS);
  };

  return <section className="website-content-page">
    <div className="website-content-heading">
      <div className="website-content-icon"><FileText size={25}/></div>
      <div>
        <span className="dash-eyebrow">SUPER ADMIN ONLY</span>
        <h2>Website Content Manager</h2>
        <p>Edit the written content of the public school website. Changes go live only after you save and publish.</p>
      </div>
      <button className="dash-refresh" onClick={load} disabled={loading || saving}><RefreshCw size={16}/> Refresh</button>
    </div>

    <div className="website-content-toolbar">
      <div><strong>{dirty ? "Unsaved changes" : "All changes saved"}</strong><span>{dirty ? "Review your edits, then publish." : "The saved content is currently published."}</span></div>
      <div className="website-content-actions">
        <button className="website-content-reset" onClick={restoreDefaults} disabled={loading || saving}><RotateCcw size={16}/> Restore defaults</button>
        <button className="website-content-save" onClick={save} disabled={loading || saving || !dirty}><Save size={16}/> {saving ? "Publishing..." : "Save & Publish"}</button>
      </div>
    </div>

    {feedback.text && <div className={`website-content-feedback ${feedback.type}`}>{feedback.type === "success" ? <CheckCircle2 size={18}/> : <AlertCircle size={18}/>} {feedback.text}</div>}

    {loading ? <div className="website-content-loading"><RefreshCw className="dash-spin" size={24}/> Loading website content...</div> :
      <div className="website-content-groups">
        {WEBSITE_CONTENT_GROUPS.map((group) => <section className="website-content-group" key={group.title}>
          <h3>{group.title}</h3>
          <div className="website-content-fields">
            {group.fields.map(([key, label, type]) => <label className="website-content-field" key={key}>
              <span>{label}</span>
              {type === "long" ?
                <textarea rows={4} maxLength={6000} value={content[key] ?? ""} onChange={(event) => update(key, event.target.value)} /> :
                <input maxLength={6000} value={content[key] ?? ""} onChange={(event) => update(key, event.target.value)} />}
            </label>)}
          </div>
        </section>)}
      </div>
    }
    <p className="website-content-note"><Eye size={15}/> Public visitors can only view published content. Only a signed-in Super Admin can open this editor or save changes.</p>
  </section>;
}
