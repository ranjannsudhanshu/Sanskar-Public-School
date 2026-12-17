import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, BriefcaseBusiness, ChevronRight, GraduationCap, Users, X, UserRound } from "lucide-react";
import api from "../lib/api";
import "./StaffDirectory.css";

const groups = [
  { key:"leadership", title:"School Leadership", description:"Director, Principal and academic leadership", icon:GraduationCap },
  { key:"teaching", title:"Teaching Staff", description:"Teachers, subject educators and class teachers", icon:BookOpen },
  { key:"management", title:"Management Team", description:"Planning and institutional management", icon:Users },
  { key:"administrative", title:"Administrative Staff", description:"Office and school administration", icon:BriefcaseBusiness },
  { key:"support", title:"Support Staff", description:"Campus and school support team", icon:UserRound }
];

export default function StaffDirectory({ content = {} }) {
  const wc = (key, fallback) => content[key] ?? fallback;
  const displayGroups = groups.map((group) => ({...group, title: wc(`staff.${group.key}.title`, group.title), description: wc(`staff.${group.key}.description`, group.description)}));
  const [staff,setStaff]=useState([]);
  const [selected,setSelected]=useState(null);
  const [profile,setProfile]=useState(null);
  useEffect(()=>{ api.get("/staff/public").then(r=>setStaff(r.data.staff||[])).catch(e=>console.error("Staff directory unavailable",e)); },[]);
  const grouped=useMemo(()=>Object.fromEntries(groups.map(g=>[g.key,staff.filter(s=>s.category===g.key)])),[staff]);
  const activeGroup=displayGroups.find(g=>g.key===selected);
  return (
    <div className="staff-directory staff-explorer">
      {(() => {
        const leadershipMessages = [
          {
            key: "director",
            title: wc("director.heading", "A Vision for Every Child"),
            eyebrow: wc("director.eyebrow", "MESSAGE FROM THE DIRECTOR"),
            message: wc("director.message", "At Sanskar Public School, our vision is to provide meaningful education that builds knowledge, character and confidence."),
            person: staff.find((person) => /director/i.test(person.designation || ""))
          },
          {
            key: "principal",
            title: wc("principal.heading", "Learning with Purpose"),
            eyebrow: wc("principal.eyebrow", "MESSAGE FROM THE PRINCIPAL"),
            message: wc("principal.message", "We believe every child deserves a supportive environment where curiosity is encouraged and learning is enjoyable."),
            person: staff.find((person) => /principal/i.test(person.designation || ""))
          }
        ].filter((item) => item.person);

        return leadershipMessages.length > 0 ? (
          <section className="leadership-messages" aria-label="Messages from school leadership">
            {leadershipMessages.map(({ key, title, eyebrow, message, person }) => (
              <article className="leadership-message-card" key={key}>
                <div className="leadership-message-person">
                  {person.photo_url
                    ? <img src={person.photo_url} alt={person.full_name} />
                    : <span className="leadership-message-avatar"><UserRound size={28} /></span>}
                  <div><span className="section-eyebrow">{eyebrow}</span><h3>{title}</h3>
                    <strong>{person.full_name}</strong><small>{person.designation}</small>
                    {person.qualification && <small>{person.qualification}</small>}
                  </div>
                </div>
                <p>{message}</p>
              </article>
            ))}
          </section>
        ) : null;
      })()}
      <div className="staff-category-list" role="tablist" aria-label={wc("staff.aria", "Management and staff categories")}>
        {displayGroups.map(({key,title,description,icon:Icon})=>(
          <button type="button" role="tab" aria-selected={selected===key} aria-controls="staff-detail-content"
            className={`staff-category-row ${selected===key?"is-active":""}`} key={key} onClick={()=>setSelected(key)}>
            <span className="staff-category-icon"><Icon size={23}/></span>
            <span className="staff-category-copy"><strong>{title}</strong><small>{description}</small><em>{grouped[key].length} {grouped[key].length===1?"profile":"profiles"}</em></span>
            <ChevronRight size={19}/>
          </button>
        ))}
      </div>
      <section className="staff-detail-area" id="staff-detail-content" role="tabpanel">
        {selected === null ? (
          <div className="staff-welcome-state">
            <div className="staff-welcome-icon"><Users size={34}/></div>
            <span className="section-eyebrow">{wc("staff.welcomeEyebrow", "THE PEOPLE BEHIND OUR SUCCESS")}</span>
            <h3>{wc("staff.welcomeHeading", "Meet the People Who Make a Difference.")}</h3>
            <p>{wc("staff.welcomeText", "Our school is strengthened by committed leaders, caring teachers and a dedicated support team. Together, they guide, encourage and inspire every child to learn with confidence and grow with strong values.")}</p>
            <div className="staff-welcome-hint"><ChevronRight size={16}/> {wc("staff.selectHint", "Select a team from the list to meet our staff")}</div>
          </div>
        ) : (
          <>
            <div className="staff-group-heading"><div><span className="section-eyebrow">{wc("staff.meetTeam", "MEET OUR TEAM")}</span><h3>{activeGroup?.title}</h3><p>{activeGroup?.description}</p></div><span>{grouped[selected].length} {wc("staff.profiles", "profiles")}</span></div>
            {grouped[selected].length ? (
              <div className="staff-profile-grid">
                {grouped[selected].map(person=>(
                  <button className="staff-profile-card" key={person.id} onClick={()=>setProfile(person)}>
                    {person.photo_url ? <img src={person.photo_url} alt={person.full_name}/> : <span className="staff-avatar-fallback"><Users size={32}/></span>}
                    <strong>{person.full_name}</strong><small>{person.designation}</small>
                    {person.subject && <em>{person.subject}</em>}
                    <span className="staff-view-profile">View Profile →</span>
                  </button>
                ))}
              </div>
            ) : <div className="staff-empty-state">{wc("staff.empty", "Staff profiles for this category are being updated. Please check back soon.")}</div>}
          </>
        )}
      </section>
      {profile && <div className="staff-profile-overlay" role="presentation" onClick={()=>setProfile(null)}>
        <article className="staff-profile-modal" role="dialog" aria-modal="true" aria-label={profile.full_name} onClick={e=>e.stopPropagation()}>
          <button className="staff-modal-close" onClick={()=>setProfile(null)} aria-label={wc("staff.close", "Close profile")}><X/></button>
          {profile.photo_url ? <img className="staff-modal-photo" src={profile.photo_url} alt={profile.full_name}/> : <div className="staff-modal-photo staff-avatar-fallback"><Users size={42}/></div>}
          <span className="section-eyebrow">SANSKAR PUBLIC SCHOOL</span><h3>{profile.full_name}</h3><strong className="staff-modal-designation">{profile.designation}</strong>
          <div className="staff-detail-list">
            {profile.qualification && <p><b>{wc("staff.qualification", "Qualification")}</b><span>{profile.qualification}</span></p>}
            {profile.subject && <p><b>{wc("staff.subject", "Subject / Department")}</b><span>{profile.subject}</span></p>}
            {Number(profile.experience_years)>0 && <p><b>{wc("staff.experience", "Experience")}</b><span>{profile.experience_years} years</span></p>}
            {profile.email && <p><b>{wc("staff.email", "Email")}</b><span>{profile.email}</span></p>}
            {profile.phone && <p><b>{wc("staff.phone", "Phone")}</b><span>{profile.phone}</span></p>}
          </div>
          {profile.bio && <p className="staff-modal-bio">{profile.bio}</p>}
        </article>
      </div>}
    </div>
  );
}
