import { useEffect, useState } from "react";
import { Images, Upload, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../lib/api";
import "./WebsitePhotos.css";

const photoGroups = [
  { title: "School Branding", items: [{ key: "school_logo", label: "School Logo", hint: "Logo shown in the website header and footer." }] },
  { title: "Homepage & About", items: [
    { key: "home_hero", label: "Homepage Banner", hint: "Large background image at the top of the homepage." },
    { key: "about", label: "About School Photo", hint: "Main photo in the About section." }
  ]},
  { title: "Gallery", items: [
    { key: "gallery_1", label: "Gallery Photo 1", hint: "Learning Together" },
    { key: "gallery_2", label: "Gallery Photo 2", hint: "Creative Minds" },
    { key: "gallery_3", label: "Gallery Photo 3", hint: "Celebrating Talent" }
  ]},
  { title: "Management & Staff", items: [
    { key: "director", label: "Director", hint: "Director profile photo." },
    { key: "principal", label: "Principal", hint: "Principal profile photo." },
    { key: "vice_principal", label: "Vice Principal", hint: "Vice Principal profile photo." },
    { key: "management_team", label: "Management Team", hint: "Management team photo." },
    { key: "teaching_staff", label: "Teaching Staff", hint: "Teaching staff photo." },
    { key: "administrative_staff", label: "Administrative Staff", hint: "Administrative team photo." },
    { key: "support_staff", label: "Support Staff", hint: "Support staff photo." }
  ]},
  { title: "School Facilities", items: [
    { key: "facility_classrooms", label: "Smart Classrooms", hint: "Classroom and smart learning facilities." },
    { key: "facility_science", label: "Science Learning", hint: "Science learning and lab photo." },
    { key: "facility_library", label: "Library", hint: "School library photo." },
    { key: "facility_creative", label: "Creative Activities", hint: "Art and creative activities photo." },
    { key: "facility_sports", label: "Sports & Games", hint: "Sports and playground photo." },
    { key: "facility_safety", label: "Safe Environment", hint: "School campus and safety photo." }
  ]}
];

function WebsitePhotos() {
  const [media, setMedia] = useState({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadMedia = async () => {
    setLoading(true);
    try {
      const response = await api.get("/website-media");
      setMedia(response.data.media || {});
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || "Could not load website photos." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadMedia(); }, []);

  const uploadPhoto = async (slot, file) => {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowed.includes(file.type)) {
      setFeedback({ type: "error", text: "Choose a JPG, PNG, WebP or AVIF image." });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setFeedback({ type: "error", text: "Image size must be 8 MB or less." });
      return;
    }

    setUploading(slot);
    setFeedback({ type: "", text: "" });
    try {
      await api.post(`/website-media/upload/${slot}`, file, {
        headers: { "Content-Type": file.type, "Accept": "application/json" },
        timeout: 60000
      });
      setFeedback({ type: "success", text: "Photo replaced successfully. The public website will now use this image." });
      await loadMedia();
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || "Photo upload failed. Check the server storage settings." });
    } finally {
      setUploading("");
    }
  };

  return (
    <section className="website-photos-page">
      <div className="website-photos-heading">
        <div className="website-photos-heading-icon"><Images size={25} /></div>
        <div>
          <span className="dash-eyebrow">WEBSITE CONTENT</span>
          <h2>Website Photos</h2>
          <p>Upload or replace school photos. Changes appear on the public website.</p>
        </div>
        <button className="dash-refresh" onClick={loadMedia} disabled={loading}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {feedback.text && (
        <div className={`website-photos-feedback ${feedback.type}`}>
          {feedback.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {feedback.text}
        </div>
      )}

      <div className="website-photos-help">
        Supported formats: JPG, PNG, WebP and AVIF. Maximum size: 8 MB per image.
        Uploading a new photo replaces the previous image for that section.
      </div>

      {loading ? (
        <div className="website-photos-loading"><RefreshCw className="dash-spin" /> Loading photos...</div>
      ) : photoGroups.map((group) => (
        <div className="website-photo-group" key={group.title}>
          <h3>{group.title}</h3>
          <div className="website-photo-grid">
            {group.items.map((item) => (
              <article className="website-photo-card" key={item.key}>
                <div className="website-photo-preview">
                  {media[item.key]?.image_url ? (
                    <img src={media[item.key].image_url} alt={item.label} />
                  ) : (
                    <div className="website-photo-empty"><Images size={28} /><span>Default website photo</span></div>
                  )}
                </div>
                <div className="website-photo-info">
                  <strong>{item.label}</strong>
                  <p>{item.hint}</p>
                  <label className="website-photo-upload">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={uploading === item.key}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        uploadPhoto(item.key, file);
                        event.target.value = "";
                      }}
                    />
                    {uploading === item.key ? <RefreshCw className="dash-spin" size={16} /> : <Upload size={16} />}
                    {uploading === item.key ? "Uploading..." : media[item.key] ? "Replace Photo" : "Upload Photo"}
                  </label>
                </div>
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export default WebsitePhotos;
