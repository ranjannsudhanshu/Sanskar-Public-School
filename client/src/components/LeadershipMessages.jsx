import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import api from "../lib/api";
import "./StaffDirectory.css";

export default function LeadershipMessages({ content = {} }) {
  const wc = (key, fallback) => content[key] ?? fallback;
  const [staff, setStaff] = useState([]);
  useEffect(() => {
    api.get("/staff/public")
      .then((response) => setStaff(response.data.staff || []))
      .catch((error) => console.error("Leadership profiles unavailable:", error));
  }, []);
  const messages = [
    { key: "director", title: wc("director.heading", "A Vision for Every Child"), eyebrow: wc("director.eyebrow", "MESSAGE FROM THE DIRECTOR"), message: wc("director.message", "At Sanskar Public School, our vision is to provide meaningful education that builds knowledge, character and confidence."), person: staff.find((person) => /director/i.test(person.designation || "")) },
    { key: "principal", title: wc("principal.heading", "Learning with Purpose"), eyebrow: wc("principal.eyebrow", "MESSAGE FROM THE PRINCIPAL"), message: wc("principal.message", "We believe every child deserves a supportive environment where curiosity is encouraged and learning is enjoyable."), person: staff.find((person) => /principal/i.test(person.designation || "")) }
  ].filter((item) => item.person);
  if (!messages.length) return null;
  return (
    <section className="leadership-section section-padding" aria-label="Messages from school leadership">
      <div className="container"><div className="leadership-messages">
        {messages.map(({ key, title, eyebrow, message, person }) => (
          <article className="leadership-message-card" key={key}>
            <div className="leadership-message-person">
              {person.photo_url ? <img src={person.photo_url} alt={person.full_name} /> : <span className="leadership-message-avatar"><UserRound size={28} /></span>}
              <div><span className="section-eyebrow">{eyebrow}</span><h3>{title}</h3><strong>{person.full_name}</strong><small>{person.designation}</small>{person.qualification && <small>{person.qualification}</small>}</div>
            </div>
            <p>{message}</p>
          </article>
        ))}
      </div></div>
    </section>
  );
}
