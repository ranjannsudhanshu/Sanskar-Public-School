import Dashboard from "./pages/Dashboard";
import api from "./lib/api";
import { useEffect, useState } from "react";
import {
  Menu,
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
  Heart,
  Facebook,
  Instagram,
  MessageCircle
} from "lucide-react";
import Login from "./pages/Login";
import AdmissionEnquiry from "./components/AdmissionEnquiry";
import "./App.css";

const facilities = [
  { icon: <Monitor />, imageKey: "facility_classrooms", title: "Smart Classrooms", text: "Technology-enabled learning spaces that make education engaging." },
  { icon: <Microscope />, imageKey: "facility_science", title: "Science Learning", text: "Practical learning that encourages curiosity and discovery." },
  { icon: <BookOpen />, imageKey: "facility_library", title: "Library", text: "A welcoming space to read, explore and develop knowledge." },
  { icon: <Palette />, imageKey: "facility_creative", title: "Creative Activities", text: "Art, culture and activities that nurture every child's talent." },
  { icon: <Trophy />, imageKey: "facility_sports", title: "Sports & Games", text: "Building teamwork, confidence and a healthy lifestyle." },
  { icon: <ShieldCheck />, imageKey: "facility_safety", title: "Safe Environment", text: "A caring atmosphere where students can learn with confidence." }
];

const classes = [
  { name: "Nursery", level: "Early Years", number: "01" },
  { name: "LKG & UKG", level: "Kindergarten", number: "02" },
  { name: "Classes I – V", level: "Primary School", number: "03" },
  { name: "Classes VI – VIII", level: "Middle School", number: "04" }
];

function App() {
  const [loginOpen, setLoginOpen] = useState(false);
const [currentUser, setCurrentUser] = useState(null);
const [websiteMedia, setWebsiteMedia] = useState({});

useEffect(() => {
  let active = true;
  api.get("/website-media/public")
    .then((response) => { if (active) setWebsiteMedia(response.data.media || {}); })
    .catch((error) => console.error("Website photos could not be loaded:", error));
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

  const navLinks = [
  { label: "Home", href: "#home", icon: Home },
  { label: "About", href: "#about", icon: Info },
  { label: "Academics", href: "#academics", icon: BookOpen },
  { label: "Facilities", href: "#facilities", icon: Building2 },
  { label: "Management", href: "#management", icon: Users },
  { label: "Gallery", href: "#gallery", icon: Image },
  { label: "Contact", href: "#contact", icon: PhoneCall }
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
          <span><MapPin size={14} /> Sanskar Public School</span>
          <span className="topbar-right">
            <Clock size={14} /> Monday – Saturday
            <span className="topbar-divider">|</span>
            <Mail size={14} /> <a href="mailto:sanskarpublicschool2017@gmail.com">sanskarpublicschool2017@gmail.com</a>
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
        <strong>SANSKAR</strong>
        <span>PUBLIC SCHOOL</span>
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
          Logout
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
          Login Portal
        </button>
      )}

      <a
        href="#contact"
        className="nav-admission"
        onClick={closeMenu}
      >
        Admission Enquiry
        <ArrowRight size={16} />
      </a>

    </nav>
  </div>
</header>


      <section className="hero-section" id="home" style={websiteMedia.home_hero?.image_url ? { backgroundImage: `url("${websiteMedia.home_hero.image_url}")` } : undefined}>
        <div className="hero-overlay"></div>
        <div className="container hero-content">
          <div className="hero-label">
            <Star size={15} fill="currentColor" />
            LEARN · GROW · SUCCEED
          </div>

          <h1>
            Building Bright<br />
            <span>Futures Together.</span>
          </h1>

          <p>
            Welcome to Sanskar Public School, where every child is encouraged
            to discover their potential, develop confidence and build a
            brighter future.
          </p>

          <div className="hero-buttons">
            <a href="#contact" className="btn btn-gold">
              Admission Enquiry <ArrowRight size={18} />
            </a>
            <a href="#about" className="btn btn-outline">
              Discover Our School
            </a>
          </div>

          <div className="hero-bottom">
            <span>ESTABLISHED 2017</span>
            <span className="hero-bottom-line"></span>
            <span>NURSERY TO CLASS VIII</span>
          </div>
        </div>
        <div className="hero-side-text">EDUCATION FOR A BETTER TOMORROW</div>
      </section>

      <section className="highlights">
        <div className="container highlights-grid">
          <div className="highlight-item">
            <div className="highlight-icon"><GraduationCap /></div>
            <div>
              <strong>Holistic Education</strong>
              <span>Learning beyond textbooks</span>
            </div>
          </div>
          <div className="highlight-item">
            <div className="highlight-icon"><Users /></div>
            <div>
              <strong>Individual Attention</strong>
              <span>Every child matters</span>
            </div>
          </div>
          <div className="highlight-item">
            <div className="highlight-icon"><BookOpen /></div>
            <div>
              <strong>Strong Foundation</strong>
              <span>Knowledge for life</span>
            </div>
          </div>
        </div>
      </section>

      <section className="about-section section-padding" id="about">
        <div className="container about-grid">
          <div className="about-visual">
            <div className="about-image" style={websiteMedia.about?.image_url ? { backgroundImage: `url("${websiteMedia.about.image_url}")` } : undefined}></div>
            <div className="experience-card">
              <strong>2017</strong>
              <span>Our journey<br />of education began</span>
            </div>
            <div className="about-image-decoration"></div>
          </div>

          <div className="about-content">
            <span className="section-eyebrow">WELCOME TO SANSKAR</span>
            <h2>Education That<br /><span>Inspires Excellence.</span></h2>
            <p>
              At Sanskar Public School, we believe education is more than
              academic achievement. It is about nurturing character,
              creativity, discipline and confidence in every student.
            </p>
            <p>
              Since 2017, our aim has been to provide a supportive learning
              environment where children are encouraged to ask questions,
              explore new ideas and grow into responsible individuals.
            </p>

            <div className="about-points">
              <div><ShieldCheck /> Caring learning environment</div>
              <div><Star /> Focus on values and discipline</div>
              <div><Trophy /> Encouragement for every talent</div>
            </div>

            <a href="#academics" className="text-link">
              Explore Our School <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>

      <section className="academics-section section-padding" id="academics">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">LEARNING JOURNEY</span>
            <h2>Our Academic <span>Programmes</span></h2>
            <p>A learning journey designed to support students at every stage of their development.</p>
          </div>

          <div className="class-grid">
            {classes.map((item) => (
              <div className="class-card" key={item.number}>
                <span className="class-number">{item.number}</span>
                <div className="class-icon"><BookOpen /></div>
                <span className="class-level">{item.level}</span>
                <h3>{item.name}</h3>
                <a href="#contact">
                  Learn More <ArrowRight size={16} />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="facilities-section section-padding" id="facilities">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">A PLACE TO THRIVE</span>
            <h2>Explore Our <span>Facilities</span></h2>
            <p>Creating opportunities for learning, creativity and personal growth.</p>
          </div>

          <div className="facility-grid">
            {facilities.map((item) => (
              <article className="facility-card" key={item.title}>
                {websiteMedia[item.imageKey]?.image_url && <div className="facility-photo" style={{ backgroundImage: `url("${websiteMedia[item.imageKey].image_url}")` }} />}
                <div className="facility-icon">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <a href="#contact" aria-label={`Enquire about ${item.title}`}>
                  <ChevronRight size={20} />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="message-section section-padding">
        <div className="container message-grid">
          <div className="message-mark">“</div>
          <div>
            <span className="section-eyebrow">A MESSAGE FOR OUR COMMUNITY</span>
            <h2>Growing Together, Learning Together.</h2>
            <p>
              Our commitment is to create an environment where students feel
              valued, teachers feel inspired and families feel connected.
              Together, we can help every child take confident steps towards
              a meaningful future.
            </p>
            <span className="message-signature">The Sanskar Public School Team</span>
          </div>
        </div>
      </section>

<section className="management-section section-padding" id="management">
  <div className="container">
    <div className="section-heading">
      <span className="section-eyebrow">THE PEOPLE BEHIND SANSKAR</span>
      <h2>Our Management <span>& Staff</span></h2>
      <p>
        Meet the leadership, educators and dedicated team working
        together to create a better learning environment.
      </p>
    </div>

    <div className="management-grid">
      <article className="management-card">
        <div className={websiteMedia.director?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.director?.image_url ? { backgroundImage: `url("${websiteMedia.director.image_url}")` } : undefined}>{!websiteMedia.director?.image_url && <GraduationCap size={34} />}</div>
        <span className="management-number">01</span>
        <h3>Director</h3>
        <p>School leadership, vision and overall development.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>

      <article className="management-card">
        <div className={websiteMedia.principal?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.principal?.image_url ? { backgroundImage: `url("${websiteMedia.principal.image_url}")` } : undefined}>{!websiteMedia.principal?.image_url && <BookOpen size={34} />}</div>
        <span className="management-number">02</span>
        <h3>Principal</h3>
        <p>Academic leadership and day-to-day school administration.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>

      <article className="management-card">
        <div className={websiteMedia.vice_principal?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.vice_principal?.image_url ? { backgroundImage: `url("${websiteMedia.vice_principal.image_url}")` } : undefined}>{!websiteMedia.vice_principal?.image_url && <Star size={34} />}</div>
        <span className="management-number">03</span>
        <h3>Vice Principal</h3>
        <p>Academic coordination and student development.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>

      <article className="management-card">
        <div className={websiteMedia.management_team?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.management_team?.image_url ? { backgroundImage: `url("${websiteMedia.management_team.image_url}")` } : undefined}>{!websiteMedia.management_team?.image_url && <Users size={34} />}</div>
        <span className="management-number">04</span>
        <h3>Management Team</h3>
        <p>Planning, leadership and institutional management.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>

      <article className="management-card">
        <div className={websiteMedia.teaching_staff?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.teaching_staff?.image_url ? { backgroundImage: `url("${websiteMedia.teaching_staff.image_url}")` } : undefined}>{!websiteMedia.teaching_staff?.image_url && <BookOpen size={34} />}</div>
        <span className="management-number">05</span>
        <h3>Teaching Staff</h3>
        <p>Our educators, subject teachers and class teachers.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>

      <article className="management-card">
        <div className={websiteMedia.administrative_staff?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.administrative_staff?.image_url ? { backgroundImage: `url("${websiteMedia.administrative_staff.image_url}")` } : undefined}>{!websiteMedia.administrative_staff?.image_url && <Monitor size={34} />}</div>
        <span className="management-number">06</span>
        <h3>Administrative Staff</h3>
        <p>Office, admissions and school administration team.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>

      <article className="management-card">
        <div className={websiteMedia.support_staff?.image_url ? "management-icon has-photo" : "management-icon"} style={websiteMedia.support_staff?.image_url ? { backgroundImage: `url("${websiteMedia.support_staff.image_url}")` } : undefined}>{!websiteMedia.support_staff?.image_url && <ShieldCheck size={34} />}</div>
        <span className="management-number">07</span>
        <h3>Support Staff</h3>
        <p>Our dedicated school support and operations team.</p>
        <span className="management-status">Profiles coming soon</span>
      </article>
    </div>

    <div className="management-footer">
      <p>Dedicated people. Shared vision. Brighter futures.</p>
    </div>
  </div>
</section>


      <section className="gallery-section section-padding" id="gallery">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">LIFE AT SANSKAR</span>
            <h2>Moments That <span>Matter</span></h2>
            <p>Every day brings new opportunities to learn, participate and make memories.</p>
          </div>

          <div className="gallery-grid">
            <div className="gallery-tile gallery-one" style={websiteMedia.gallery_1?.image_url ? { backgroundImage: `url("${websiteMedia.gallery_1.image_url}")` } : undefined}><span>Learning Together</span></div>
            <div className="gallery-tile gallery-two" style={websiteMedia.gallery_2?.image_url ? { backgroundImage: `url("${websiteMedia.gallery_2.image_url}")` } : undefined}><span>Creative Minds</span></div>
            <div className="gallery-tile gallery-three" style={websiteMedia.gallery_3?.image_url ? { backgroundImage: `url("${websiteMedia.gallery_3.image_url}")` } : undefined}><span>Celebrating Talent</span></div>
          </div>
          <p className="gallery-note">
            School photographs are updated by the school administration.
          </p>
        </div>
      </section>

      <section className="admission-section">
        <div className="container admission-inner">
          <div>
            <span className="section-eyebrow">TAKE THE FIRST STEP</span>
            <h2>Your Child's Journey<br />Starts Here.</h2>
            <p>Connect with us to learn more about admissions at Sanskar Public School.</p>
          </div>
          <a href="#contact" className="btn btn-gold">
            Enquire About Admission <ArrowRight size={18} />
          </a>
        </div>
      </section>

      <section className="contact-section section-padding" id="contact">
        <div className="container">
          <div className="section-heading">
            <span className="section-eyebrow">GET IN TOUCH</span>
            <h2>We'd Love to <span>Hear From You</span></h2>
            <p>Have a question about our school or admissions? Reach out to us.</p>
          </div>

          <div className="contact-grid">
            <div className="contact-card">
              <div className="contact-icon"><MapPin /></div>
              <h3>Visit Our School</h3>
              <p>Sanskar Public School, Jigna Dubey, Bhore, Gopalganj, Bihar 841426</p>
              <a className="contact-detail-link" href="https://www.google.com/maps/place/Sanskar+public+school+jigna+Dube/@26.4809451,84.0798037,19.28z/data=!4m6!3m5!1s0x3993b117d2af69df:0x297e122538239bbe!8m2!3d26.4806187!4d84.0802289!16s%2Fg%2F11h5653pr7?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D" target="_blank" rel="noopener noreferrer">Get Directions <ArrowRight size={14} /></a>
            </div>
            <div className="contact-card">
              <div className="contact-icon"><Phone /></div>
              <h3>Call Us</h3>
              <p>Contact the school office for enquiries.</p>
            </div>
            <div className="contact-card">
              <div className="contact-icon"><Mail /></div>
              <h3>Email Us</h3>
              <p><a className="contact-detail-link" href="mailto:sanskarpublicschool2017@gmail.com">sanskarpublicschool2017@gmail.com</a></p>
            </div>
          </div>
          <AdmissionEnquiry />
          <ContactMessageForm />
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
              Inspiring young minds through knowledge, values and opportunities
              for a brighter tomorrow.
            </p>
            <div className="social-links" aria-label="Follow Sanskar Public School">
              <a href="https://www.facebook.com/share/1FuinbWy4h/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">
                <Facebook size={17} />
              </a>
              <a href="https://www.instagram.com/sanskarpublicschool2017?hvrq=amw1MzBudXYyZmJr" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram">
                <Instagram size={17} />
              </a>
              <a href="https://whatsapp.com/channel/0029VbCD3Pr60eBZ1o4wq12c" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Channel" title="WhatsApp Channel">
                <MessageCircle size={17} />
              </a>
            </div>
          </div>

          <div className="footer-links">
            <h3>Quick Links</h3>
            <a href="#about">About Us</a>
            <a href="#academics">Academics</a>
            <a href="#facilities">Facilities</a>
            <a href="#gallery">Gallery</a>
            <a href="#contact">Contact</a>
          </div>

          <div className="footer-links">
            <h3>School</h3>
            <a href="#academics">Nursery – Class VIII</a>
            <a href="#contact">Admissions</a>
            <a href="#contact">School Enquiry</a>
          </div>

          <div className="footer-links">
            <h3>School Hours</h3>
            <p>Monday – Saturday</p>
            <p>Contact the school office for timings.</p>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="container footer-bottom-inner">
            <span>© {new Date().getFullYear()} Sanskar Public School. All rights reserved.</span>
            <span className="footer-credit">Made with <Heart size={13} fill="currentColor" aria-label="love" /> by <a href="https://github.com/srcyberlabs" target="_blank" rel="noopener noreferrer">SR CyberLab</a></span>
          </div>
        </div>
      </footer>
    </main>
  );
}


function ContactMessageForm() {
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
      setFeedback({ type: "success", text: response.data.message || "Your message has been sent successfully." });
      setForm({ name: "", email: "", phone: "", message: "" });
    } catch (error) {
      setFeedback({ type: "error", text: error.response?.data?.message || "Unable to send your message. Please try again." });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="contact-message-card">
      <div className="contact-message-heading">
        <span className="section-eyebrow">SEND AN ENQUIRY</span>
        <h3>Send Us a Message</h3>
        <p>Share your question with our school team. We will get back to you.</p>
      </div>
      <form className="contact-message-form" onSubmit={submit}>
        <label>
          Your Name
          <input name="name" value={form.name} onChange={update} placeholder="Enter your full name" minLength={2} maxLength={150} required />
        </label>
        <label>
          Email Address
          <input type="email" name="email" value={form.email} onChange={update} placeholder="you@example.com" maxLength={255} required />
        </label>
        <label>
          Phone Number
          <input type="tel" name="phone" value={form.phone} onChange={update} placeholder="Enter your phone number" minLength={7} maxLength={20} required />
        </label>
        <label className="contact-message-full">
          Brief Message
          <textarea name="message" value={form.message} onChange={update} placeholder="How can we help you?" minLength={5} maxLength={2000} rows={5} required />
        </label>
        {feedback.text && <p className={`contact-message-feedback ${feedback.type}`} role="status">{feedback.text}</p>}
        <button className="btn btn-gold contact-message-submit" type="submit" disabled={sending}>
          {sending ? "Sending..." : "Send Message"} <ArrowRight size={17} />
        </button>
      </form>
    </div>
  );
}

export default App;
