import { useState } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import api from "../lib/api";
import "./AdmissionEnquiry.css";

const initialForm = {
  applicant_name: "",
  date_of_birth: "",
  applying_for_class: "",
  guardian_name: "",
  email: "",
  phone: "",
  address: "",
};

function AdmissionEnquiry({ content = {} }) {
  const wc = (key, fallback) => content[key] ?? fallback;
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const updateField = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const submitEnquiry = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await api.post("/admissions", form);
      setMessage(response.data.message || wc("admission.success", "Enquiry submitted successfully."));
      setForm(initialForm);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        wc("admission.error", "We could not submit your enquiry. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admission-enquiry" id="admission-enquiry">
      <div className="admission-enquiry-heading">
        <span className="section-eyebrow">{wc("admission.formEyebrow", "ADMISSIONS 2026–27")}</span>
        <h3>{wc("admission.formHeading", "Start Your Child's")} <span>{wc("admission.formAccent", "Journey With Us")}</span></h3>
        <p>{wc("admission.formIntro", "Share a few details and our school office will get in touch with you.")}</p>
      </div>

      {message && (
        <div className="admission-form-message success" role="status">
          <CheckCircle2 size={19} />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="admission-form-message error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <form className="admission-form" onSubmit={submitEnquiry}>
        <label>
          {wc("admission.studentName", "Student Name *")}
          <input name="applicant_name" value={form.applicant_name} onChange={updateField} required minLength={2} maxLength={150} placeholder={wc("admission.studentPlaceholder", "Enter student's full name")} />
        </label>
        <label>
          {wc("admission.dob", "Date of Birth")}
          <input name="date_of_birth" type="date" value={form.date_of_birth} onChange={updateField} />
        </label>
        <label>
          {wc("admission.class", "Applying for Class *")}
          <select name="applying_for_class" value={form.applying_for_class} onChange={updateField} required>
            <option value="">{wc("admission.selectClass", "Select class")}</option>
            {["Nursery", "LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8"].map((name) => (
              <option value={name} key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          {wc("admission.guardian", "Parent / Guardian Name *")}
          <input name="guardian_name" value={form.guardian_name} onChange={updateField} required minLength={2} maxLength={150} placeholder={wc("admission.guardianPlaceholder", "Enter parent or guardian name")} />
        </label>
        <label>
          {wc("admission.mobile", "Mobile Number *")}
          <input name="phone" type="tel" value={form.phone} onChange={updateField} required minLength={7} maxLength={20} placeholder={wc("admission.phonePlaceholder", "Enter contact number")} />
        </label>
        <label>
          {wc("admission.email", "Email Address")}
          <input name="email" type="email" value={form.email} onChange={updateField} maxLength={255} placeholder={wc("admission.emailPlaceholder", "name@example.com")} />
        </label>
        <label className="admission-form-wide">
          {wc("admission.address", "Address")}
          <textarea name="address" value={form.address} onChange={updateField} rows={3} maxLength={1000} placeholder={wc("admission.addressPlaceholder", "Enter your address (optional)")} />
        </label>
        <div className="admission-form-actions admission-form-wide">
          <p>{wc("admission.required", "Fields marked * are required.")}</p>
          <button type="submit" disabled={loading}>
            {loading ? <><LoaderCircle className="admission-spin" size={18} /> {wc("admission.submitting", "Submitting...")}</> : <>{wc("admission.submit", "Submit Enquiry")} <ArrowRight size={17} /></>}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdmissionEnquiry;
