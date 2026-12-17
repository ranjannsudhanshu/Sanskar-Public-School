import Dashboard from "./pages/Dashboard";
import api from "./lib/api";
import { useEffect, useState } from "react";
import {
  Menu,
  Bus,
  X,
  ArrowRight,
  BookOpen,
  GraduationCap,
  Users,
  Trophy,
  Microscope,
  Monitor,
  ShieldCheck,
  Palette,
  Mail,
  Bell,
  MapPin,
  Clock,
  Star,
  Home,
  Info,
  Building2,
  Image,
  Phone,
  PhoneCall,
  LogIn,
  LogOut,
  ChevronRight,
  CheckCircle2,
  Heart
} from "lucide-react";
import Login from "./pages/Login";
import AdmissionEnquiry from "./components/AdmissionEnquiry";
import StaffDirectory from "./components/StaffDirectory";
import LeadershipMessages from "./components/LeadershipMessages";
import "./App.css";
import "./mobile-hero.css";

const facilities = [
  { icon: <Monitor />, imageKey: "facility_classrooms", title: "Classroom Learning", text: "A structured and supportive classroom environment for everyday learning.", detail: "Students build strong foundations through guided lessons, classroom interaction, practice and regular encouragement. The focus is on understanding concepts, asking questions and learning with confidence.", points: ["Teacher-guided lessons and explanations", "Clear understanding of basic concepts", "Reading, writing and communication practice", "Mathematical thinking and everyday problem-solving", "Classroom discussions and asking questions", "Regular revision and learning reinforcement", "Concentration, listening and participation", "Confidence, discipline and independent study habits"] },
  { icon: <Monitor />, imageKey: "facility_computers", title: "Computer Education", text: "Age-appropriate computer awareness and digital learning.", detail: "Students can develop familiarity with computers and responsible use of technology through guided, age-appropriate learning. Practical access and activities depend on the school's available timetable and resources.", points: ["Familiarity with computer parts and their uses", "Basic keyboard and mouse skills", "Introduction to typing and text entry", "Understanding common computer applications", "Basic digital literacy and vocabulary", "Safe and responsible technology habits", "Following step-by-step instructions", "Confidence in using digital tools for learning"] },
  { icon: <BookOpen />, imageKey: "facility_reading", title: "Reading & Language Development", text: "Encouraging children to read, communicate and express ideas.", detail: "Reading, vocabulary, listening and speaking activities help students become confident communicators. A reading habit also supports imagination, comprehension and learning across subjects.", points: ["Regular reading practice", "Vocabulary building and word recognition", "Clear speaking and listening skills", "Reading comprehension and understanding", "Sentence formation and written expression", "Storytelling and creative expression", "Pronunciation and communication confidence", "Developing curiosity and a reading habit"] },
  { icon: <Microscope />, imageKey: "facility_activity", title: "Activity-Based Learning", text: "Learning through observation, questions and hands-on activities.", detail: "Age-appropriate activities connect classroom concepts with everyday life. Students are encouraged to observe, explore, discuss and explain what they learn.", points: ["Learning by doing and careful observation", "Asking questions and exploring ideas", "Simple classroom projects and activities", "Connecting lessons with everyday experiences", "Creative thinking and imagination", "Reasoning and age-appropriate problem-solving", "Sharing ideas and explaining observations", "Cooperation and learning with classmates"] },
  { icon: <Trophy />, imageKey: "facility_sports", title: "Sports & Physical Development", text: "Promoting fitness, teamwork and a positive sporting spirit.", detail: "Games and physical activities can help children develop coordination, confidence, discipline and respect for others. Activities should be organised according to available space and school schedule.", points: ["Regular movement and physical activity", "Balance, coordination and motor-skill development", "Fitness awareness and healthy habits", "Teamwork and cooperation", "Respect for rules and fair play", "Discipline and positive sporting behaviour", "Confidence to participate and try new activities", "Learning to handle wins and losses positively"] },
  { icon: <Palette />, imageKey: "facility_culture", title: "Art, Culture & Values", text: "Making space for creativity, respect and good character.", detail: "Creative expression and school activities help children discover interests, appreciate culture and practise values such as kindness, honesty, responsibility and respect.", points: ["Drawing, colouring and creative expression", "Craft and age-appropriate making activities", "Imagination and original thinking", "Appreciation of art and cultural traditions", "Participation in school celebrations and activities", "Respect for different ideas and backgrounds", "Kindness, honesty and helpful behaviour", "Responsibility, discipline and care for others"] },
  { icon: <Bus />, imageKey: "facility_transport", title: "Bus & Transportation", text: "School transport support for students' daily commute.", detail: "The school transportation facility helps students travel between home and school. Parents can contact the school office for route, timing, pickup and drop-off information.", points: ["School commute support", "Route and stop information from the school office", "Pickup and drop-off coordination", "Travel routine and punctuality", "Safe and orderly boarding habits", "Following transport instructions", "Respectful behaviour during the journey", "Parent-school coordination for transport"] },
  { icon: <ShieldCheck />, imageKey: "facility_cctv", title: "CCTV & Campus Security", text: "A focus on a secure and supervised school environment.", detail: "Campus security measures and CCTV support help the school monitor common areas and maintain an orderly environment. Parents may contact the school for specific safety procedures.", points: ["CCTV monitoring in designated areas", "Campus supervision and visitor awareness", "Following school safety instructions", "Responsible behaviour around campus", "Awareness of school entry and exit routines", "Promptly reporting concerns to staff", "Respect for school rules", "A safer, more reassuring school environment"] },
  { icon: <Heart />, imageKey: "facility_firstaid", title: "First Aid & Health Support", text: "Basic first-aid support and attention to student wellbeing.", detail: "The school provides first-aid support for basic needs and coordinates with parents when a student needs further attention. For medical emergencies, parents should be contacted and appropriate medical assistance arranged.", points: ["Basic first-aid assistance", "Prompt attention to minor injuries", "Informing parents when support is needed", "Encouraging hygiene and cleanliness", "Health and personal-safety awareness", "Recognising when an adult's help is needed", "Careful handling of student concerns", "Coordination with parents when required"] },
  { icon: <Building2 />, imageKey: "facility_hygiene", title: "Clean Drinking Water & Washrooms", text: "Essential hygiene facilities for students throughout the school day.", detail: "Access to drinking water and washroom facilities supports students' comfort, hygiene and daily wellbeing. Students are encouraged to use these facilities responsibly and keep them clean.", points: ["Access to drinking water", "Cleanliness and personal hygiene habits", "Responsible use of washroom facilities", "Handwashing and hygiene awareness", "Keeping shared spaces tidy", "Water conservation habits", "Respect for shared school facilities", "Comfort and wellbeing during the school day"] },
  { icon: <Trophy />, imageKey: "facility_playground", title: "Playground & Outdoor Sports", text: "Space and opportunities for outdoor play and physical activity.", detail: "Outdoor play and sports encourage students to stay active, practise teamwork and develop coordination. Activities are organised according to age groups and the school timetable.", points: ["Outdoor play and physical activity", "Fitness and healthy habits", "Balance and coordination", "Teamwork and cooperation", "Following rules and fair play", "Confidence through participation", "Positive use of leisure time", "Respect for teammates and opponents"] },
  { icon: <BookOpen />, imageKey: "facility_reading_corner", title: "Library & Reading Corner", text: "Reading resources that encourage curiosity and independent learning.", detail: "The school library and reading resources help students explore books, strengthen language skills and develop a regular reading habit.", points: ["Access to age-appropriate reading resources", "Reading fluency and comprehension", "Vocabulary development", "Curiosity and exploration of new topics", "Quiet reading and concentration", "Independent learning habits", "Careful handling of books", "Sharing and discussing what they read"] },
  { icon: <Users />, imageKey: "facility_events", title: "Cultural Events & Activities", text: "School activities that build confidence, creativity and community.", detail: "Cultural programmes, celebrations and group activities give students opportunities to participate, express themselves and appreciate shared traditions.", points: ["Participation in school celebrations", "Stage confidence and self-expression", "Art, music and cultural appreciation", "Teamwork in group activities", "Respect for traditions and diversity", "Creativity and imagination", "Communication and presentation skills", "Positive memories of school life"] }
];

const classes = [
  { name: "Nursery", level: "Early Years", number: "01", imageKey: "academic_nursery", detail: "A warm first step into school life. Children become comfortable with school routines while developing language, early number awareness, social interaction and confidence through stories, rhymes, movement and guided play.", subjects: ["Listening and speaking skills", "Early vocabulary and picture reading", "Number recognition and counting readiness", "Colours, shapes and everyday awareness", "Rhymes, stories, music and creative expression", "Fine-motor skills, movement and coordination", "Sharing, taking turns and classroom routines"] },
  { name: "LKG & UKG", level: "Kindergarten", number: "02", imageKey: "academic_kindergarten", detail: "The kindergarten stage builds readiness for primary school. Guided activities and regular practice help children strengthen early literacy and numeracy, communicate ideas, observe their surroundings and become more independent.", subjects: ["Letters, sounds and early reading", "Pre-writing and handwriting readiness", "Counting, number recognition and basic operations", "Shapes, patterns and comparison", "Environmental awareness and observation", "Stories, conversation and vocabulary building", "Art, music, movement and creative activities", "Good habits, cooperation and self-confidence"] },
  { name: "Classes I – V", level: "Primary School", number: "03", imageKey: "academic_primary", detail: "The primary years focus on clear foundations in core learning areas. Students practise reading, writing, mathematical reasoning and understanding their environment while developing curiosity, communication and responsible learning habits.", subjects: ["English and language development", "Hindi and communication skills", "Mathematics and logical thinking", "Environmental studies and general awareness", "Reading comprehension and written expression", "Computer awareness and responsible technology use", "Art, creative expression and activity-based learning", "Teamwork, good habits and classroom participation"] },
  { name: "Classes VI – VIII", level: "Middle School", number: "04", imageKey: "academic_middle", detail: "The middle-school years help students deepen subject understanding and prepare for more independent learning. Discussion, regular practice, projects and age-appropriate problem-solving support analytical thinking, communication and effective study habits.", subjects: ["Languages, grammar and communication", "Mathematics and applied problem-solving", "Science concepts and observation", "Social studies, history and geography", "Computer awareness and digital responsibility", "Reading, writing and presentation skills", "Projects, revision and independent study habits", "Critical thinking, teamwork and personal responsibility"] }
];

function App() {
  const [loginOpen, setLoginOpen] = useState(false);
const [currentUser, setCurrentUser] = useState(null);
const [websiteMedia, setWebsiteMedia] = useState({});
const [websiteContent, setWebsiteContent] = useState({});
const wc = (key, fallback) => websiteContent[key] ?? fallback;
const editableFacilities = facilities.map((item, index) => {
  const n = index + 1;
  return {
    ...item,
    title: wc(`facility.${n}.title`, item.title),
    text: wc(`facility.${n}.text`, item.text),
    detail: wc(`facility.${n}.detail`, item.detail),
    points: wc(`facility.${n}.points`, item.points.join("\n")).split("\n").map((point) => point.trim()).filter(Boolean)
  };
});
const editableClasses = classes.map((item, index) => {
  const n = index + 1;
  return {
    ...item,
    name: wc(`program.${n}.name`, item.name),
    level: wc(`program.${n}.level`, item.level),
    detail: wc(`program.${n}.detail`, item.detail),
    subjects: wc(`program.${n}.subjects`, item.subjects.join("\n")).split("\n").map((subject) => subject.trim()).filter(Boolean)
  };
});
const [publicNotices, setPublicNotices] = useState([]);
const [schoolTiming, setSchoolTiming] = useState(null);

useEffect(() => {
  let active = true;
  api.get("/website-media/public")
    .then((response) => { if (active) setWebsiteMedia(response.data.media || {}); })
    .catch((error) => console.error("Website photos could not be loaded:", error));
  api.get("/website-content/public")
    .then((response) => { if (active) setWebsiteContent(response.data.content || {}); })
    .catch((error) => console.error("Website text could not be loaded:", error));
  api.get("/school-management/public/notices")
    .then((response) => { if (active) setPublicNotices(response.data.notices || []); })
    .catch((error) => console.error("School notices could not be loaded:", error));
  api.get("/school-management/public/timing")
    .then((response) => { if (active) setSchoolTiming(response.data.timing || null); })
    .catch((error) => console.error("School timing could not be loaded:", error));
  return () => { active = false; };
}, []);

useEffect(() => {
  const token = localStorage.getItem("sanskar_token");

  if (!token) return;

  let active = true;

  api.get("/auth/me")
    .then((response) => {
      if (active) setCurrentUser(response.data.user);
    })
    .catch(() => {
      localStorage.removeItem("sanskar_token");
      if (active) setCurrentUser(null);
    });

  return () => {
    active = false;
  };
}, []);

const handleLogin = (user) => {
  setCurrentUser(user);
  setLoginOpen(false);
};

const handleLogout = async () => {
  try {
    await api.post("/auth/logout");
  } catch (error) {
    console.error("Logout request failed:", error);
  } finally {
    localStorage.removeItem("sanskar_token");
    setCurrentUser(null);
  }
};
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeAcademic, setActiveAcademic] = useState(null);
  const [activeFacility, setActiveFacility] = useState(null);

  const navLinks = [
  { label: wc("nav.home", "Home"), href: "#home", icon: Home },
  { label: wc("nav.about", "About"), href: "#about", icon: Info },
  { label: wc("nav.academics", "Academics"), href: "#academics", icon: BookOpen },
  { label: wc("nav.facilities", "Facilities"), href: "#facilities", icon: Building2 },
  { label: wc("nav.management", "Management"), href: "#management", icon: Users },
  { label: wc("nav.gallery", "Gallery"), href: "#gallery", icon: Image },
  { label: wc("nav.reviews", "Reviews"), href: "#reviews", icon: Star },
  ...(publicNotices.length ? [{ label: wc("nav.notices", "Notices"), href: "#notices", icon: Bell }] : []),
  { label: wc("nav.contact", "Contact"), href: "#contact", icon: PhoneCall }
];

  const closeMenu = () => setMenuOpen(false);
 
if (loginOpen) {
  return (
    <Login
      onBack={() => setLoginOpen(false)}
      onLogin={handleLogin}
    />
  );
}

if (currentUser) {
  return (
    <Dashboard
      user={currentUser}
      onLogout={handleLogout}
    />
  );
}

return (
    <main>
      <div className="topbar">
        <div className="container topbar-inner">
          <span className="topbar-right">
            <Clock size={14} /> {wc("header.days", "Monday – Saturday")}
            <span className="topbar-divider">|</span>
            <Mail size={14} /> <a href="mailto:sanskarpubschool2017@gmail.com">{wc("header.email", "sanskarpubschool2017@gmail.com")}</a>
          </span>
        </div>
      </div>

      <header className="navbar">
        <div className="container nav-inner">
          <a href="#home" className="brand" onClick={closeMenu}>
      <div className="brand-logo">
        {websiteMedia.school_logo?.image_url ? <img src={websiteMedia.school_logo.image_url} alt="Sanskar Public School logo" /> : <GraduationCap size={32} />}
      </div>

      <div className="brand-text">
        <strong>{wc("brand.name", "SANSKAR")}</strong>
        <span>{wc("brand.type", "PUBLIC SCHOOL")}</span>
      </div>
    </a>

    <button
      className="menu-toggle"
      onClick={() => setMenuOpen(!menuOpen)}
      aria-label="Toggle navigation"
      aria-expanded={menuOpen}
    >
      {menuOpen ? <X /> : <Menu />}
    </button>

    <nav className={menuOpen ? "nav-links open" : "nav-links"}>

      {navLinks.map(({ label, href, icon: Icon }) => (
        <a
          key={label}
          href={href}
          onClick={closeMenu}
        >
          <Icon size={16} />
          <span>{label}</span>
        </a>
      ))}

      {currentUser ? (
        <button
          type="button"
          className="nav-login"
          onClick={() => {
            closeMenu();
            handleLogout();
          }}
        >
          <LogOut size={16} />
          {wc("nav.logout", "Logout")}
        </button>
      ) : (
        <button
          type="button"
          className="nav-login"
          onClick={() => {
            closeMenu();
            setLoginOpen(true);
          }}
        >
          <LogIn size={16} />
          {wc("nav.login", "Login Portal")}
        </button>
      )}

      <a
        href="#admission-enquiry"
        className="nav-admission"
        onClick={closeMenu}
      >
        {wc("nav.admission", "Admission Enquiry")}
        <ArrowRight size={16} />
      </a>

    </nav>
  </div>
</header>


      <section className="hero-section" id="home" style={{ ...(websiteMedia.home_hero?.image_url ? { backgroundImage: `url("${websiteMedia.home_hero.image_url}")` } : {}), "--mobile-hero-image": `url("${websiteMedia.home_hero_mobile?.image_url || websiteMedia.home_hero?.image_url || ""}")` }}>
        <div className="hero-overlay"></div>
        <div className="container hero-content">
          <h1>Sanskar Public School</h1>
          <p>
            {wc("home.welcome", "Welcome to Sanskar Public School, Jigna Dubey, where learning is a journey of discovery. From Nursery to Class VIII, we focus on strong foundations, good values, curiosity and the confidence children need to take their next steps.")}
          </p>

          <div className="hero-buttons">
            <a href="#admission-enquiry" className="btn btn-gold">
              {wc("home.admissionButton", "Admission Enquiry")} <ArrowRight size={18} />
            </a>
            <a href="#about" className="btn btn-outline">
              {wc("home.discoverButton", "Discover Our School")}
            </a>
          </div>

          <div className="hero-bottom">
            <span>{wc("home.established", "ESTABLISHED 2017")}</span>
            <span className="hero-bottom-line"></span>
            <span>{wc("home.classes", "NURSERY TO CLASS VIII")}</span>
          </div>
        </div>
        <div className="hero-side-text">{wc("home.sideTagline", "EDUCATION FOR A BETTER TOMORROW")}</div>
      </section>

      <section className="highlights">
        <div className="container highlights-grid">
          <div className="highlight-item">
            <div className="highlight-icon"><GraduationCap /></div>
            <div className="highlight-copy">
              <strong>{wc("highlight.1.title", "Holistic Education")}</strong>
              <span className="highlight-tagline">{wc("highlight.1.tagline", "Learning Beyond Textbooks")}</span>
              <p>{wc("highlight.1.text", "At Sanskar Public School, learning goes beyond lessons and textbooks. We encourage creativity, communication, curiosity, teamwork and practical life skills so every child can grow with confidence, kindness and a well-rounded outlook.")}</p>
            </div>
          </div>
          <div className="highlight-item">
            <div className="highlight-icon"><Users /></div>
            <div className="highlight-copy">
              <strong>{wc("highlight.2.title", "Individual Attention")}</strong>
              <span className="highlight-tagline">{wc("highlight.2.tagline", "Every Child Matters")}</span>
              <p>{wc("highlight.2.text", "Every child has their own strengths, interests and pace of learning. With patient guidance, caring teachers and regular encouragement, we help each learner feel valued, ask questions freely and make steady progress.")}</p>
            </div>
          </div>
          <div className="highlight-item">
            <div className="highlight-icon"><BookOpen /></div>
            <div className="highlight-copy">
              <strong>{wc("highlight.3.title", "Strong Foundation")}</strong>
              <span className="highlight-tagline">{wc("highlight.3.tagline", "Knowledge for Life")}</span>
              <p>{wc("highlight.3.text", "Strong basics in languages, mathematics and core subjects help children learn with confidence. We also nurture discipline, curiosity, problem-solving and independent thinking to prepare them for future classes and life's opportunities.")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="about-section section-padding" id="about">
        <div className="container about-grid">
          <div className="about-visual">
            <div className="about-image" style={{ ...(websiteMedia.about?.image_url ? { backgroundImage: `url("${websiteMedia.about.image_url}")` } : {}), "--mobile-about-image": `url("${websiteMedia.about_mobile?.image_url || websiteMedia.about?.image_url || ""}")` }}></div>
            <div className="experience-card">
              <strong>{wc("identity.year", "2017")}</strong>
              <span>{wc("about.experience", "Our journey\nof education began").split("\\n").map((line, index) => <span key={index}>{index > 0 && <br/>}{line}</span>)}</span>
            </div>
            <div className="about-image-decoration"></div>
          </div>

          <div className="about-content">
            <span className="section-eyebrow">{wc("about.eyebrow", "WELCOME TO SANSKAR")}</span>
            <h2>{wc("about.heading1", "Education That")}<br /><span>{wc("about.heading2", "Inspires Excellence.")}</span></h2>
            <p>
              {wc("about.paragraph1", "At Sanskar Public School, education is about helping every child grow in knowledge, character and confidence. We want students to develop strong academic foundations while learning to communicate clearly, think independently, respect others and take responsibility for their actions.")}
            </p>
            <p>
              {wc("about.paragraph2", "Established in 2017, Sanskar Public School serves learners from Nursery to Class VIII. Our approach brings together classroom learning, regular practice, creative expression, physical activity and values-based guidance. We believe that children learn best when they feel encouraged to participate, ask questions and keep improving. We work to build a positive partnership with parents so that each child's learning journey receives attention at school and support at home.")}
            </p>

            <div className="about-points">
              <div><ShieldCheck /> {wc("about.point1", "Caring learning environment")}</div>
              <div><Star /> {wc("about.point2", "Focus on values and discipline")}</div>
              <div><Trophy /> {wc("about.point3", "Encouragement for every talent")}</div>
            </div>

            <div className="school-identity-card" aria-label="Official school details">
              <div><span>{wc("identity.registrationLabel", "School Registration No.")}</span><strong>{wc("identity.registrationValue", "SSA/GPJ324")}</strong></div>
              <div><span>{wc("identity.udiseLabel", "UDISE Code")}</span><strong>{wc("identity.udiseValue", "10150300703")}</strong></div>
              <div><span>{wc("identity.boardLabel", "Board")}</span><strong>{wc("identity.boardValue", "CBSE")}</strong></div>
              <div><span>{wc("identity.mediumLabel", "Medium of Instruction")}</span><strong>{wc("identity.mediumValue", "English Medium")}</strong></div>
            </div>

            <a href="#academics" className="text-link">
              {wc("about.explore", "Explore Our School")} <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>

      <LeadershipMessages content={websiteContent} />

      <section className="school-approach-section section-padding">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("approach.eyebrow", "THE SANSKAR APPROACH")}</span>
            <h2>{wc("approach.heading", "More Than Lessons. A Foundation for Life.")}</h2>
            <p>{wc("approach.description", "Education is strongest when academic learning is supported by confidence, curiosity, good habits and a caring partnership between school and family.")}</p>
          </div>
          <div className="approach-grid">
            <article><div><BookOpen/></div><h3>{wc("approach.1.title", "Strong Learning Foundations")}</h3><p>{wc("approach.1.text", "We emphasise clear concepts, reading, communication, number skills and regular practice so children can progress with confidence.")}</p></article>
            <article><div><Users/></div><h3>{wc("approach.2.title", "Confidence & Participation")}</h3><p>{wc("approach.2.text", "Students should feel encouraged to ask questions, share ideas, take part in classroom activities and learn from one another.")}</p></article>
            <article><div><ShieldCheck/></div><h3>{wc("approach.3.title", "Values & Responsibility")}</h3><p>{wc("approach.3.text", "Respect, honesty, discipline, kindness and responsibility are important habits that help children grow into thoughtful individuals.")}</p></article>
            <article><div><Heart/></div><h3>{wc("approach.4.title", "School–Family Partnership")}</h3><p>{wc("approach.4.text", "Parents and teachers share an important role in a child's progress. Open communication helps support learning, attendance and positive habits.")}</p></article>
          </div>
        </div>
      </section>

      <section className="academics-section section-padding" id="academics">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("academics.eyebrow", "LEARNING JOURNEY")}</span>
            <h2>{wc("academics.heading", "Our Academic Programmes")}</h2>
            <p>{wc("academics.description", "Our school welcomes children from Nursery to Class VIII. Each stage is planned around age-appropriate learning goals—from early language and number readiness to stronger subject knowledge, study habits and independent thinking. Select a programme to explore its learning focus.")}</p>
          </div>

          <div className="academic-explorer">
            <div className="academic-list" role="tablist" aria-label={wc("academics.aria", "Academic programmes")}>
              {editableClasses.map(item => (
                <button type="button" role="tab" aria-selected={activeAcademic === item.number}
                  aria-controls="academic-detail-content"
                  className={`academic-list-item ${activeAcademic === item.number ? "is-active" : ""}`}
                  key={item.number} onClick={() => setActiveAcademic(item.number)}>
                  <span className="academic-list-number">{item.number}</span>
                  <span className="academic-list-copy"><strong>{item.name}</strong><small>{item.level}</small></span>
                  <ChevronRight size={19}/>
                </button>
              ))}
            </div>
            <div className="academic-detail-area" id="academic-detail-content" role="tabpanel">
              {activeAcademic ? (() => {
                const item = editableClasses.find(programme => programme.number === activeAcademic);
                return <article className="academic-detail-content">
                  {websiteMedia[item.imageKey]?.image_url && <img className="academic-programme-photo" src={websiteMedia[item.imageKey].image_url} alt={`${item.name} academic programme`} />}
                  <span className="section-eyebrow">{item.level} · {wc("academics.focusSuffix", "LEARNING FOCUS")}</span>
                  <h3>{item.name}</h3>
                  <p>{item.detail}</p>
                  <h4>{wc("academics.learningAreas", "Learning areas")}</h4>
                  <div className="detail-topic-grid">{item.subjects.map(topic => <span key={topic}><CheckCircle2 size={16}/>{topic}</span>)}</div>
                </article>;
              })() : <div className="academic-detail-placeholder">
                <div className="facility-placeholder-icon"><BookOpen size={32}/></div>
                <span className="section-eyebrow">{wc("academics.placeholderEyebrow", "OUR LEARNING JOURNEY")}</span>
                <h3>{wc("academics.placeholder", "Choose a programme to explore.")}</h3>
                <p>{wc("academics.selectHint", "Select Nursery, Kindergarten, Primary or Middle School from the list to see its learning focus and subjects.")}</p>
              </div>}
            </div>
          </div>
        </div>
      </section>

      <section className="facilities-section section-padding" id="facilities">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("facilities.eyebrow", "A PLACE TO THRIVE")}</span>
            <h2>{wc("facilities.heading", "Explore Our Facilities")}</h2>
            <p>{wc("facilities.description", "Facilities and learning opportunities are meaningful when they help children learn, stay active and discover their interests. Explore the areas we focus on at Sanskar Public School.")}</p>
          </div>

          <div className="facility-explorer">
            <div className="facility-list" role="tablist" aria-label={wc("facilities.aria", "School facilities")}>
              {editableFacilities.map((item, index) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFacility === index}
                  aria-controls="facility-detail-content"
                  className={`facility-list-item ${activeFacility === index ? "is-active" : ""}`}
                  key={item.title}
                  onClick={() => setActiveFacility(index)}
                >
                  <span className="facility-list-icon">{item.icon}</span>
                  <span className="facility-list-copy"><strong>{item.title}</strong><small>{item.text}</small></span>
                  <ChevronRight className="facility-list-arrow" size={19} />
                </button>
              ))}
            </div>
            <div className="facility-detail-area" id="facility-detail-content" role="tabpanel">
              {activeFacility === null ? (
                <div className="facility-detail-placeholder">
                  <div className="facility-placeholder-icon"><Building2 size={34}/></div>
                  <span className="section-eyebrow">{wc("facilities.discoverEyebrow", "DISCOVER SANSKAR")}</span>
                  <h3>{wc("facilities.placeholder", "Everything You Need for a Brighter Learning Journey.")}</h3>
                  <p>{wc("facilities.placeholderText", "From engaging classrooms and digital learning to sports, creativity and student wellbeing, discover how our school environment supports children at every step. Choose a facility from the list to explore its features and benefits.")}</p>
                  <div className="facility-placeholder-hint"><ArrowRight size={16}/> {wc("facilities.selectHint", "Select a facility to discover more")}</div>
                </div>
              ) : (() => {
                const item = editableFacilities[activeFacility];
                const photo = websiteMedia[item.imageKey]?.image_url;
                return <article className="facility-detail-content">
                  {photo && <div className="facility-detail-photo" style={{ backgroundImage: `url("${photo}")` }} />}
                  <div className="facility-detail-heading">
                    <div className="facility-icon">{item.icon}</div>
                    <div><span className="section-eyebrow">{wc("facilities.detailEyebrow", "LEARNING & STUDENT DEVELOPMENT")}</span><h3>{item.title}</h3></div>
                  </div>
                  <p className="facility-detail-description">{item.detail}</p>
                  <h4>{wc("facilities.gainHeading", "What students can gain")}</h4>
                  <div className="detail-topic-grid">{item.points.map(point => <span key={point}><CheckCircle2 size={16}/>{point}</span>)}</div>
                  <p className="detail-note">{wc("facilities.detailNote", "Specific equipment, available resources and activity schedules may vary. Please contact the school office for the latest details.")}</p>
                </article>;
              })()}
            </div>
          </div>
        </div>
      </section>

      {publicNotices.length > 0 && <section className="public-notices-section section-padding" id="notices">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("notices.eyebrow", "SCHOOL UPDATES")}</span>
            <h2>{wc("notices.heading", "Latest Notices & Announcements")}</h2>
            <p>{wc("notices.description", "Important updates and announcements from Sanskar Public School.")}</p>
          </div>
          <div className="public-notices-grid">
            {publicNotices.map((notice) => <article className="public-notice-card" key={notice.id}>
              <span>{notice.category || wc("notices.general", "General")}{notice.publish_date ? " · " + new Date(notice.publish_date).toLocaleDateString("en-IN") : ""}</span>
              <h3>{notice.title}</h3>
              {notice.description && <p>{notice.description}</p>}
            </article>)}
          </div>
        </div>
      </section>}

      <section className="message-section section-padding">
        <div className="container message-grid">
          <div className="message-mark">“</div>
          <div>
            <span className="section-eyebrow">{wc("message.eyebrow", "A MESSAGE FOR OUR COMMUNITY")}</span>
            <h2>{wc("message.heading", "Growing Together, Learning Together.")}</h2>
            <p>
              {wc("message.text", "Our commitment is to create an environment where students feel valued, teachers feel inspired and families feel connected. Together, we aim to give every child the encouragement to learn, the discipline to keep trying and the confidence to use their abilities in a positive way. We value the trust of parents and the dedication of our teachers in shaping a supportive school community.")}
            </p>
            <span className="message-signature">{wc("message.signature", "The Sanskar Public School Team")}</span>
          </div>
        </div>
      </section>

<section className="management-section section-padding" id="management">
  <div className="container">
    <div className="section-heading">
      <span className="section-eyebrow">{wc("management.eyebrow", "THE PEOPLE BEHIND SANSKAR")}</span>
      <h2>{wc("management.heading", "Our Management & Staff")}</h2>
      <p>{wc("management.description", "Meet the leadership, educators and dedicated team working together to create a better learning environment.")}</p>
    </div>

    <StaffDirectory content={websiteContent} />

    <div className="management-footer">
      <p>{wc("management.footer", "Dedicated people. Shared vision. Brighter futures.")}</p>
    </div>
  </div>
</section>


      <section className="gallery-section section-padding" id="gallery">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("gallery.eyebrow", "LIFE AT SANSKAR")}</span>
            <h2>{wc("gallery.heading", "Moments That Matter")}</h2>
            <p>{wc("gallery.description", "School life is made up of everyday achievements—new ideas understood, friendships formed, creative work shared and confidence gained. Our gallery is a window into the learning experiences and activities of the Sanskar community.")}</p>
          </div>

          <div className="gallery-grid">
            <div className="gallery-tile gallery-one" style={websiteMedia.gallery_1?.image_url ? { backgroundImage: `url("${websiteMedia.gallery_1.image_url}")` } : undefined}><span>{wc("gallery.caption1", "Learning Together")}</span></div>
            <div className="gallery-tile gallery-two" style={websiteMedia.gallery_2?.image_url ? { backgroundImage: `url("${websiteMedia.gallery_2.image_url}")` } : undefined}><span>{wc("gallery.caption2", "Creative Minds")}</span></div>
            <div className="gallery-tile gallery-three" style={websiteMedia.gallery_3?.image_url ? { backgroundImage: `url("${websiteMedia.gallery_3.image_url}")` } : undefined}><span>{wc("gallery.caption3", "Celebrating Talent")}</span></div>
          </div>
          <p className="gallery-note">
            {wc("gallery.note", "Explore moments from classroom learning, creative activities and school celebrations. The school team updates this gallery with photographs as they are made available.")}
          </p>
        </div>
      </section>

      <section className="reviews-section section-padding" id="reviews">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("reviews.eyebrow", "PARENT & COMMUNITY FEEDBACK")}</span>
            <h2>{wc("reviews.heading", "Your Experience Matters")}</h2>
            <p>{wc("reviews.description", "Choosing a school is an important decision for every family. Read feedback shared by parents and guardians on Google, or share your own genuine experience with Sanskar Public School.")}</p>
          </div>

          <div className="reviews-panel">
            <div className="reviews-stars" aria-label="Google reviews">
              {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={25} fill="currentColor" />)}
            </div>
            <h3>{wc("reviews.calloutHeading", "Have you been part of the Sanskar community?")}</h3>
            <p>{wc("reviews.calloutText", "Parents and guardians are welcome to share honest feedback about their experience. Your review can help other families make an informed decision.")}</p>
            <a
              className="btn btn-gold reviews-google-button"
              href="https://www.google.com/maps/place/Sanskar+public+school+jigna+Dube/@26.4809451,84.0798037,19.28z/data=!4m6!3m5!1s0x3993b117d2af69df:0x297e122538239bbe!8m2!3d26.4806187!4d84.0802289!16s%2Fg%2F11h5653pr7?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D"
              target="_blank"
              rel="noopener noreferrer"
            >
              {wc("reviews.googleButton", "Read & Write Google Reviews")} <ArrowRight size={17} />
            </a>
            <span className="reviews-note">{wc("reviews.note", "Reviews open on Google. Please share only your genuine experience; no sample or fabricated testimonials are displayed here.")}</span>
          </div>
        </div>
      </section>

      <section className="admission-section">
        <div className="container admission-inner">
          <div>
            <span className="section-eyebrow">{wc("admission.eyebrow", "TAKE THE FIRST STEP")}</span>
            <h2>{wc("admission.heading", "Your Child's Journey Starts Here.")}</h2>
            <p>{wc("admission.description", "Looking for a supportive start to your child's education? Speak with our school team about classes from Nursery to VIII, the admission process, learning approach and the information you need before applying.")}</p>
          </div>
          <a href="#admission-enquiry" className="btn btn-gold">
            {wc("admission.button", "Enquire About Admission")} <ArrowRight size={18} />
          </a>
        </div>
      </section>

      <section className="contact-section section-padding" id="contact">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">{wc("contact.eyebrow", "GET IN TOUCH")}</span>
            <h2>{wc("contact.heading", "We'd Love to Hear From You")}</h2>
            <p>{wc("contact.description", "We welcome parents and families who would like to know more about Sanskar Public School. Contact us for admission enquiries, class information, school facilities, visiting arrangements and general questions. Our team will be happy to guide you.")}</p>
          </div>

          <div className="contact-grid">
            <div className="contact-card">
              <div className="contact-icon"><MapPin /></div>
              <h3>{wc("contact.addressTitle", "Visit Our School")}</h3>
              <p>{wc("contact.address", "Sanskar Public School, Jigna Dubey, Bhore, Gopalganj, Bihar 841426")}</p>
              <a className="contact-detail-link" href="https://www.google.com/maps/place/Sanskar+public+school+jigna+Dube/@26.4809451,84.0798037,19.28z/data=!4m6!3m5!1s0x3993b117d2af69df:0x297e122538239bbe!8m2!3d26.4806187!4d84.0802289!16s%2Fg%2F11h5653pr7?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D" target="_blank" rel="noopener noreferrer">{wc("contact.directions", "Get Directions")} <ArrowRight size={14} /></a>
            </div>
            <div className="contact-card">
              <div className="contact-icon"><Phone /></div>
              <h3>{wc("contact.phoneTitle", "Call Us")}</h3>
              <p>{wc("contact.phoneText", "Contact the school office for enquiries.")}</p>
            </div>
            <div className="contact-card">
              <div className="contact-icon"><Mail /></div>
              <h3>{wc("contact.emailTitle", "Email Us")}</h3>
              <p><a className="contact-detail-link" href={`mailto:${wc("contact.email", "sanskarpubschool2017@gmail.com")}`}>{wc("contact.email", "sanskarpubschool2017@gmail.com")}</a></p>
            </div>
          </div>
          <AdmissionEnquiry content={websiteContent} />
          <ContactMessageForm content={websiteContent} />
        </div>
      </section>

      <footer className="footer">
        <div className="container footer-main">
          <div className="footer-brand">
            <a href="#home" className="brand">
              <div className="brand-logo">{websiteMedia.school_logo?.image_url ? <img src={websiteMedia.school_logo.image_url} alt="Sanskar Public School logo" /> : <GraduationCap size={30} />}</div>
              <div className="brand-text">
                <strong>SANSKAR</strong>
                <span>PUBLIC SCHOOL</span>
              </div>
            </a>
            <p>
              {wc("footer.tagline", "Inspiring young minds through knowledge, values and opportunities for a brighter tomorrow.")}
            </p>
            <div className="social-links" aria-label={wc("footer.followLabel", "Follow Sanskar Public School")}>
              <a href="https://www.facebook.com/share/1FuinbWy4h/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V21h3.4Z"/></svg>
              </a>
              <a href="https://www.instagram.com/sanskarpublicschool2017?hvrq=amw1MzBudXYyZmJr" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
              </a>
              <a href="https://whatsapp.com/channel/0029VbCD3Pr60eBZ1o4wq12c" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Channel" title="WhatsApp Channel">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L4 20l1.1-4A8.2 8.2 0 1 1 20.2 11.7Z"/><path d="M9 8.2c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.5.6c-.2.2-.2.4-.1.6.5.9 1.2 1.6 2.1 2.1.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.3.6-.1.7-.5 1.3-1.1 1.6-.6.3-1.4.3-2.2 0-1.1-.4-2.4-1.2-3.5-2.3-1-1-1.8-2.3-2.1-3.3-.3-.8-.2-1.5.2-2Z"/></svg>
              </a>
            </div>
          </div>

          <div className="footer-links">
            <h3>{wc("footer.quickLinks", "Quick Links")}</h3>
            <a href="#about">{wc("footer.aboutLink", "About Us")}</a>
            <a href="#academics">{wc("footer.academicsLink", "Academics")}</a>
            <a href="#facilities">{wc("footer.facilitiesLink", "Facilities")}</a>
            <a href="#gallery">{wc("footer.galleryLink", "Gallery")}</a>
            {publicNotices.length > 0 && <a href="#notices">{wc("footer.noticesLink", "Notices")}</a>}
            <a href="#contact">{wc("footer.contactLink", "Contact")}</a>
          </div>

          <div className="footer-links">
            <h3>{wc("footer.school", "School")}</h3>
            <a href="#academics">{wc("footer.classesLink", "Nursery – Class VIII")}</a>
            <a href="#admission-enquiry">{wc("footer.admissionsLink", "Admissions")}</a>
            <a href="#contact">{wc("footer.enquiryLink", "School Enquiry")}</a>
          </div>

          <div className="footer-links footer-school-details">
            <h3>{wc("footer.details", "School Details")}</h3>
            <p>{wc("footer.registration", "Registration: SSA/GPJ324")}</p>
            <p>{wc("footer.udise", "UDISE: 10150300703")}</p>
            <p>{wc("footer.boardMedium", "CBSE · English Medium")}</p>
          </div>

          <div className="footer-links">
            <h3>{wc("footer.hours", "School Hours")}</h3>
            <p>{schoolTiming?.enabled && schoolTiming.working_days?.length ? schoolTiming.working_days.join(" – ")  : wc("footer.schoolDays", "School days")}</p>
            <p>{schoolTiming?.enabled ? `${schoolTiming.start_time} – ${schoolTiming.end_time}` : wc("footer.schoolHoursFallback", "Contact the school office for timings.")}</p>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="container footer-bottom-inner">
            <span>© {new Date().getFullYear()} {wc("footer.copyright", "Sanskar Public School. All rights reserved.")}</span>
            <span className="footer-credit">Made with <Heart size={13} fill="currentColor" aria-label="love" /> by <a href="https://github.com/srcyberlabs" target="_blank" rel="noopener noreferrer">{wc("footer.creditName", "SR CyberLabs")}</a></span>
          </div>
        </div>
      </footer>
    </main>
  );
}


function ContactMessageForm({ content = {} }) {
  const wc = (key, fallback) => content[key] ?? fallback;
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setFeedback({ type: "", text: "" });
    try {
      const response = await api.post("/contact-messages", form);
      setFeedback({ type: "success", text: response.data.message || wc("contactForm.success", "Your message has been sent successfully.") });
      setForm({ name: "", email: "", phone: "", message: "" });
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || wc("contactForm.error", "Unable to send your message. Please try again.") });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="contact-message-card">
      <div className="contact-message-heading">
        <span className="section-eyebrow">{wc("contactForm.eyebrow", "SEND AN ENQUIRY")}</span>
        <h3>{wc("contactForm.heading", "Send Us a Message")}</h3>
        <p>{wc("contactForm.intro", "Share your question with our school team. We will get back to you.")}</p>
      </div>
      <form className="contact-message-form" onSubmit={submit}>
        <label>
          {wc("contactForm.name", "Your Name")}
          <input name="name" value={form.name} onChange={update} placeholder={wc("contactForm.namePlaceholder", "Enter your full name")} minLength={2} maxLength={150} required />
        </label>
        <label>
          {wc("contactForm.email", "Email Address")}
          <input type="email" name="email" value={form.email} onChange={update} placeholder={wc("contactForm.emailPlaceholder", "you@example.com")} maxLength={255} required />
        </label>
        <label>
          {wc("contactForm.phone", "Phone Number")}
          <input type="tel" name="phone" value={form.phone} onChange={update} placeholder={wc("contactForm.phonePlaceholder", "Enter your phone number")} minLength={7} maxLength={20} required />
        </label>
        <label className="contact-message-full">
          {wc("contactForm.message", "Brief Message")}
          <textarea name="message" value={form.message} onChange={update} placeholder={wc("contactForm.messagePlaceholder", "How can we help you?")} minLength={5} maxLength={2000} rows={5} required />
        </label>
        {feedback.text && <p className={`contact-message-feedback ${feedback.type}`} role="status">{feedback.text}</p>}
        <button className="btn btn-gold contact-message-submit" type="submit" disabled={sending}>
          {sending ? wc("contactForm.sending", "Sending...") : wc("contactForm.send", "Send Message")} <ArrowRight size={17} />
        </button>
      </form>
    </div>
  );
}

export default App;
