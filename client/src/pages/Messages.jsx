import { useEffect, useState } from "react";
import { Mail, Phone, RefreshCw, CheckCircle2, Inbox } from "lucide-react";
import api from "../lib/api";
import "./Messages.css";

function Messages() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMessages = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/contact-messages");
      setMessages(response.data.messages || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load messages.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadMessages(); }, []);

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/contact-messages/${id}/status`, { status });
      setMessages((items) => items.map((item) => item.id === id ? { ...item, status } : item));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update message status.");
    }
  };

  return (
    <section className="messages-page">
      <div className="dash-panel-heading">
        <div><h3><Inbox size={20} /> Website Messages</h3><p>Enquiries submitted through the Get in Touch form.</p></div>
        <button className="dash-refresh" onClick={loadMessages}><RefreshCw size={15} /> Refresh</button>
      </div>
      {error && <div className="messages-error">{error}</div>}
      {loading ? <div className="dash-empty"><RefreshCw className="dash-spin" /><p>Loading messages...</p></div> :
        messages.length === 0 ? <div className="dash-empty"><Mail size={30} /><h4>No messages yet</h4><p>New website enquiries will appear here.</p></div> :
        <div className="messages-list">
          {messages.map((item) => (
            <article className="message-card" key={item.id}>
              <div className="message-card-top">
                <div><h4>{item.name}</h4><span>{new Date(item.created_at).toLocaleString()}</span></div>
                <span className={`message-status ${item.status}`}>{item.status}</span>
              </div>
              <div className="message-contact">
                <a href={`mailto:${item.email}`}><Mail size={15} /> {item.email}</a>
                <a href={`tel:${item.phone}`}><Phone size={15} /> {item.phone}</a>
              </div>
              <p className="message-body">{item.message}</p>
              <div className="message-actions">
                <button onClick={() => updateStatus(item.id, "unread")} className={item.status === "unread" ? "selected" : ""}>Mark unread</button>
                <button onClick={() => updateStatus(item.id, "read")} className={item.status === "read" ? "selected" : ""}>Mark read</button>
                <button onClick={() => updateStatus(item.id, "resolved")} className={item.status === "resolved" ? "selected" : ""}><CheckCircle2 size={14} /> Resolve</button>
              </div>
            </article>
          ))}
        </div>
      }
    </section>
  );
}

export default Messages;
