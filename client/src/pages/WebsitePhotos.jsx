import { useEffect, useState } from "react";
import { Images, Upload, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import api from "../lib/api";
import "./WebsitePhotos.css";

const photoGroups = [
  { title: "School Branding", items: [{ key: "school_logo", label: "School Logo", hint: "Logo shown in the website header and footer." }] },
  { title: "Homepage & About", items: [
    { key: "home_hero", label: "Homepage Banner (Desktop)", hint: "Large background image at the top of the homepage on desktop." },
    { key: "home_hero_mobile", label: "Homepage Banner (Mobile)", hint: "Portrait image shown only on phones. Upload a vertical version; replacing it here updates the mobile homepage without changing desktop." },
    { key: "about", label: "About School Photo", hint: "Main photo in the About section." },
    { key: "about_mobile", label: "About School Photo (Mobile)", hint: "Separate portrait photo for the About section on phones. Replacing this does not change the desktop About photo." }
  ]},
  { title: "Academic Programmes", items: [
    { key: "academic_nursery", label: "Nursery", hint: "Photo displayed with the Nursery programme." },
    { key: "academic_kindergarten", label: "LKG & UKG", hint: "Photo displayed with the Kindergarten programme." },
    { key: "academic_primary", label: "Classes I – V", hint: "Photo displayed with the Primary School programme." },
    { key: "academic_middle", label: "Classes VI – VIII", hint: "Photo displayed with the Middle School programme." }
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
    { key: "facility_classrooms", label: "Classroom Learning", hint: "Optional photo for this facility." },
    { key: "facility_computers", label: "Computer Education", hint: "Optional photo for this facility." },
    { key: "facility_reading", label: "Reading & Language Development", hint: "Optional photo for this facility." },
    { key: "facility_activity", label: "Activity-Based Learning", hint: "Optional photo for this facility." },
    { key: "facility_sports", label: "Sports & Physical Development", hint: "Optional photo for this facility." },
    { key: "facility_culture", label: "Art, Culture & Values", hint: "Optional photo for this facility." },
    { key: "facility_transport", label: "Bus & Transportation", hint: "Optional photo for this facility." },
    { key: "facility_cctv", label: "CCTV & Campus Security", hint: "Optional photo for this facility." },
    { key: "facility_firstaid", label: "First Aid & Health Support", hint: "Optional photo for this facility." },
    { key: "facility_hygiene", label: "Clean Drinking Water & Washrooms", hint: "Optional photo for this facility." },
    { key: "facility_playground", label: "Playground & Outdoor Sports", hint: "Optional photo for this facility." },
    { key: "facility_reading_corner", label: "Library & Reading Corner", hint: "Optional photo for this facility." },
    { key: "facility_events", label: "Cultural Events & Activities", hint: "Optional photo for this facility." }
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

  const removePhoto = async (slot) => {
    if (!window.confirm("Remove this photo and restore the normal website design for this section?")) return;
    setUploading(slot);
    setFeedback({ type: "", text: "" });
    try {
      await api.delete(`/website-media/${slot}`);
      setFeedback({ type: "success", text: "Photo removed. This section will use its normal website design." });
      await loadMedia();
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || "Could not remove this photo." });
    } finally { setUploading(""); }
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
                  {media[item.key]?.image_url && <button type="button" className="website-photo-reset" disabled={uploading === item.key} onClick={() => removePhoto(item.key)}>Remove Photo / Use Default</button>}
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
